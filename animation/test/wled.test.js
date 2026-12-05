import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createShow } from '../src/frame.js';
import { BUSES } from '../src/layout.js';
import { stream, wledClient } from '../src/wled.js';

const holds = JSON.parse(readFileSync(new URL('fixtures/presets.json', import.meta.url)));

// A minimal stand-in for WLED's JSON API, holding one preset's segments.
function fakeController(preset) {
  const load = id => holds[id].seg.filter(s => s.stop > s.start).map(s => ({ ...s, frz: false }));
  // Selecting a playlist runs its first entry, as WLED does.
  const select = id => {
    const first = holds[id].playlist?.ps[0];
    Object.assign(state, { pl: first ? id : -1, ps: first ?? id, seg: load(first ?? id) });
  };
  const state = { on: true };
  select(preset);
  const cfg = { hw: { led: { ins: BUSES.map(([pin, start, len, type]) => ({ pin: [pin], start, len, type })) } } };
  const frames = [];
  const fetch = async (url, { method, body }) => {
    const path = new URL(url).pathname;
    const payload = body && JSON.parse(body);
    if (method === 'POST' && payload.seg) {
      // Pixel data freezes a segment; anything else changes its settings.
      for (const { id, i, ...change } of payload.seg) Object.assign(state.seg.find(s => s.id === id), i ? { frz: true } : change);
      if (payload.seg.some(s => s.i)) frames.push(payload);
      state.ps = -1;
      state.pl = -1;
    }
    if (method === 'POST' && payload.ps) select(payload.ps);
    const reply = path === '/json/cfg' ? cfg : path === '/json/si' ? { state, info: { live: false } } : { success: true };
    return new Response(JSON.stringify(reply), { status: 200 });
  };
  return { api: wledClient('wled.local', { fetch }), state, frames };
}

test('refuses to stream unless one of the hold presets is selected', async () => {
  const wled = fakeController(11);
  wled.state.ps = 9;
  await assert.rejects(stream({ api: wled.api, show: createShow(), night: 1, seconds: 0.2, log: () => {} }), /hold/);
  assert.equal(wled.frames.length, 0);
});

test('streams over Classic from a Living hold, then restores Living', async () => {
  const wled = fakeController(41);
  const sent = await stream({ api: wled.api, show: createShow(), night: 1, seconds: 0.35, log: () => {} });
  assert.ok(sent >= 2);
  assert.equal(wled.frames.length, sent);
  const pixels = wled.frames[0].seg.reduce((n, s) => n + s.i.length, 0);
  assert.equal(pixels, 193);
  assert.equal(wled.state.pl, 41, 'the Living playlist is running again');
  assert.ok(wled.state.seg.every(s => !s.frz));
  assert.ok(wled.state.seg.some(s => s.mi && s.rev), 'Living, with its mirrored arches, is back');
});
