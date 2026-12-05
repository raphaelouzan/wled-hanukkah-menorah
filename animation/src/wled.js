// Streams the show to a WLED controller over its JSON API, one frame per request.
// It only takes over from one of this project's hold presets, gives control back as
// soon as anyone changes the controller, and restores the hold when it finishes.
import { setTimeout as delay } from 'node:timers/promises';
import { smooth } from './math.js';
import { BUSES, TOTAL } from './layout.js';
import { PRESET_IDS } from './presets.js';

const FRAME_MS = 50;
const OWNERSHIP_CHECK_MS = 450;
const HOLDS = Object.values(PRESET_IDS.classic);
// Living layers segments over the crown, but frames need one segment per address, so a
// stream started from Living (its playlist or its calm hold) plays over that night's Classic.
const CLASSIC_FOR = Object.fromEntries(Object.entries(PRESET_IDS.classic).flatMap(([night, classic]) =>
  [[PRESET_IDS.living[night], classic], [PRESET_IDS.calm[night], classic]]));
const selected = state => (state.pl >= 0 ? state.pl : state.ps);   // the playlist, if one is running

export function wledClient(host, { fetch = globalThis.fetch } = {}) {
  return async function api(path, payload) {
    const url = new URL('/json/' + path, 'http://' + host);
    for (let attempt = 0; ; attempt++) {
      let response;
      try {
        response = await fetch(url, {
          method: payload ? 'POST' : 'GET',
          headers: { 'Content-Type': 'application/json' },
          body: payload ? JSON.stringify(payload) : undefined,
          signal: AbortSignal.timeout(3500),
        });
      } catch (error) {
        // Wi-Fi drops the odd connection; retry a few times before giving up.
        if (attempt === 3) throw new Error(`Could not reach WLED at ${host}: ${error.cause?.code ?? error.message}`);
        await delay(150 * (attempt + 1));
        continue;
      }
      if (response.ok) return response.json();
      // 503 means WLED's JSON buffer is busy; back off briefly and retry.
      if (response.status !== 503 || attempt === 3) throw new Error(`WLED HTTP ${response.status}`);
      await response.body?.cancel();
      await delay(90 * (attempt + 1));
    }
  };
}

const activeSegments = state => state.seg.filter(s => s.stop > s.start);
const settingsOf = segments => JSON.stringify(segments.map(({ id, start, stop, on, col, fx, bri, grp, spc, of, rev, mi }) =>
  [id, start, stop, on, col, fx, bri, grp, spc, of, rev, mi]));

function checkController(cfg, { state, info }) {
  const buses = cfg.hw.led.ins.map(bus => [bus.pin[0], bus.start, bus.len, bus.type]);
  const addresses = activeSegments(state).flatMap(({ start, stop }) =>
    Array.from({ length: stop - start }, (_, i) => start + i)).sort((a, b) => a - b);
  // "Skip first LEDs" only hides physical LEDs ahead of address 0, so it is fine; reverse is not.
  if (JSON.stringify(buses) !== JSON.stringify(BUSES) || cfg.hw.led.ins.some(bus => bus.rev)) {
    throw new Error(`Expected WLED outputs ${JSON.stringify(BUSES)} as [pin, start, length, type], none reversed (see README, "Address map")`);
  }
  if (addresses.length !== TOTAL || addresses.some((address, i) => address !== i)) {
    throw new Error(`Expected the active segments to cover addresses 0-${TOTAL - 1} once each`);
  }
  if (!state.on || !HOLDS.includes(state.ps) || state.pl >= 0 || info.live ||
      activeSegments(state).some(s => !s.on || s.frz || s.grp !== 1 || s.spc || s.of || s.rev || s.mi)) {
    throw new Error('Select a Classic or Living Night hold in WLED before streaming');
  }
}

const toWire = (color, gain) => {
  const scaled = color.map(channel => Math.round(channel * gain));
  return scaled.length === 3 ? Buffer.from(scaled).toString('hex') : scaled;
};

// Plays `loops` performances (or one continuous run of `seconds`). Returns frames sent.
export async function stream({ api, show, night, loops = 1, seconds, log = console.log, signal }) {
  const [cfg, first] = await Promise.all([api('cfg'), api('si')]);
  let current = first;
  const hold = selected(current.state);
  if (CLASSIC_FOR[hold]) {
    await api('state', { ps: CLASSIC_FOR[hold] });
    await delay(400);
    current = await api('si');
  }
  checkController(cfg, current);
  const playing = current.state.ps;   // the hold the frames play over
  const segments = activeSegments(current.state);
  const settings = settingsOf(segments);
  // We still own the controller while it shows our frozen frames and nothing else changed.
  const owns = ({ state, info }) => state.on && !info.live && state.pl < 0 && [-1, playing].includes(state.ps) &&
    activeSegments(state).every(s => s.frz) && settingsOf(activeSegments(state)) === settings;

  let sent = 0, attempted = false, released = false;
  try {
    for (let loop = 0; loop < loops && !signal?.aborted && !released; loop++) {
      const duration = seconds ?? show.duration();
      const fade = seconds ? 0 : 2.4, gap = seconds ? 0 : 0.6;
      log(`Night ${night}, performance ${loop + 1}/${loops} (${Math.round(duration + fade + gap)} s)`);
      const start = performance.now();
      let checked = start;
      while (!signal?.aborted) {
        const now = performance.now();
        const elapsed = (now - start) / 1000;
        if (elapsed >= duration + fade + gap) break;
        if (sent && now - checked > OWNERSHIP_CHECK_MS) {
          if (!owns(await api('si'))) { released = true; log('WLED was changed by someone else; stopping.'); break; }
          checked = now;
        }
        const { body, crown } = show.frame(night, Math.min(elapsed, duration));
        const gain = 1 - smooth((elapsed - duration) / (fade || 1));
        const pixels = [...body, ...crown];
        const seg = segments.map(({ id, start: a, stop: b }) => ({ id, i: pixels.slice(a, b).map(c => toWire(c, gain)) }));
        attempted = true;
        if (!(await api('state', { tt: 0, seg })).success) throw new Error('WLED did not acknowledge a frame');
        sent++;
        await delay(Math.max(0, FRAME_MS - (performance.now() - now)));
      }
      show.vary();
    }
  } finally {
    if (attempted && !released && owns(await api('si'))) {
      await api('state', { ps: hold });
      await delay(400);
      const { state } = await api('si');
      if (selected(state) !== hold || activeSegments(state).some(s => s.frz)) {
        throw new Error(`Could not confirm hold ${hold}; select tonight's preset in WLED`);
      }
      log(`Restored hold preset ${hold}.`);
    }
  }
  return sent;
}
