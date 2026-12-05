// Native WLED "hold" presets: one look per night that runs on the controller alone.
// Segments follow the address map: pedestal, body (or trunk + arches), and for each
// bowl its pixels split around the inner-edge accent pixel, with dark dividers between.
import { ARCH_START, ARCHES, BODY_LENGTH, CROWN_LENGTH, CROWN_START, EMBER, HIDDEN, MAX_SEGMENTS, SHAMASH, VESSELS,
  darkAddresses, innerEdge, isLit } from './layout.js';

const BLACK = [0, 0, 0, 0];
const BODY_COLOR = [92, 46, 10];
const PEAK = [255, 170, 38, 225];
const BRIGHT_PEAK = [255, 190, 45, 255];
const TROUGH = [221, 92, 12, 101];
const SHAMASH_TROUGH = [244, 123, 17, 184];
const RANDOM_CYCLE = 1;    // WLED's shared random palette, so every segment changes together

// Per-bowl effect speeds, viewer's left to right, so neighbouring bowls never pulse together.
const BREATHE_SPEED = { body: [40, 32, 24, 16, 0, 40, 32, 24, 16], edge: [16, 48, 40, 32, 24, 16, 48, 40, 32] };

// Living: Running waves rise up the trunk and, in each mirrored and reversed arch, from
// its bottom up both arms. The shamash sits at the middle of the crown strip, so one
// mirrored, reversed wave across the whole crown swells out from the shamash to both
// ends, carrying the arches' palette at its crest and settling to warm candlelight.
const TRUNK_WAVE = { sx: 140, ix: 90 };
const ARCH_WAVE = { sx: 110, ix: 60 };
const CROWN_WAVE = { sx: 50, ix: 35 };
const WAVE_FLOOR = [30, 10, 0];
const CANDLELIGHT = [215, 95, 12, 90];

function segment(segments, start, stop, fields) {
  segments.push({ id: segments.length, start, stop, on: true, bri: 255, grp: 1, spc: 0, of: 0,
    rev: false, mi: false, frz: false, sel: false, fx: 0, sx: 0, ix: 0, pal: 0,
    col: [BLACK, BLACK, BLACK], ...fields });
}

// Adds the crown segments in address order: `gap` styles dividers and the reserved
// pixel, `look(vessel, accent)` styles each piece of a bowl.
function crown(segments, gap, look) {
  let previous = 0;
  const order = VESSELS.map((range, vessel) => ({ range, vessel })).sort((a, b) => a.range[0] - b.range[0]);
  for (const { range: [start, stop], vessel } of order) {
    if (previous < start) segment(segments, CROWN_START + previous, CROWN_START + start, gap);
    const edge = innerEdge(vessel);
    if (start < edge) segment(segments, CROWN_START + start, CROWN_START + edge, look(vessel, false));
    segment(segments, CROWN_START + edge, CROWN_START + edge + 1, look(vessel, true));
    if (edge + 1 < stop) segment(segments, CROWN_START + edge + 1, CROWN_START + stop, look(vessel, false));
    previous = stop;
  }
  segment(segments, CROWN_START + previous, CROWN_START + CROWN_LENGTH, gap);
}

function finish(name, segments, mainseg) {
  if (segments.length > MAX_SEGMENTS) throw new Error(`${name} needs ${segments.length} segments`);
  for (let id = segments.length; id < MAX_SEGMENTS; id++) segments.push({ id, stop: 0 });
  return { n: name, on: true, transition: 45, mainseg, seg: segments };
}

// Classic: Colorwaves across trunk and arches; every bowl breathes, the shamash slowest.
export function classicHold(night, fx) {
  const segments = [];
  segment(segments, 0, HIDDEN, { fx: fx.solid, sx: 16 });
  segment(segments, HIDDEN, BODY_LENGTH, { sel: true, fx: fx.colorwaves, sx: 6, ix: 56, pal: RANDOM_CYCLE,
    col: [BODY_COLOR, BLACK, BLACK] });
  crown(segments, { fx: fx.solid, sx: 16 }, (vessel, accent) => {
    const lit = isLit(night, vessel);
    const shamash = vessel === SHAMASH;
    return {
      bri: accent ? 190 : 255, sel: lit, fx: lit ? fx.breathe : fx.solid,
      sx: BREATHE_SPEED[accent ? 'edge' : 'body'][vessel], pal: lit && accent ? RANDOM_CYCLE : 0,
      col: [lit ? (shamash || accent ? BRIGHT_PEAK : PEAK) : BLACK, lit ? (shamash ? SHAMASH_TROUGH : TROUGH) : BLACK, BLACK],
    };
  });
  return finish(`Classic Night ${night} · ${night} + shamash`, segments, 1);
}

// Living, the default. WLED draws segments in order, each over the last, and redraws Solid
// segments after any moving one, so the crown wave is laid down first and Solid
// segments on top keep unlit bowls at their ember and the dividers dark.
export function livingHold(night, fx) {
  const segments = [];
  const wave = (speed, floor) => ({ sel: true, fx: fx.running, ...speed, pal: RANDOM_CYCLE, col: [BODY_COLOR, floor, BLACK] });
  segment(segments, 0, HIDDEN, { fx: fx.solid });
  segment(segments, HIDDEN, ARCH_START, wave(TRUNK_WAVE, WAVE_FLOOR));
  // Arches mirror around their bottoms; the stretches between arch tops just carry the wave.
  let start = ARCH_START;
  for (const [first, end] of [...ARCHES, [BODY_LENGTH, BODY_LENGTH]]) {
    if (start < first) segment(segments, start, first, wave(ARCH_WAVE, WAVE_FLOOR));
    if (first < end) segment(segments, first, end, { ...wave(ARCH_WAVE, WAVE_FLOOR), mi: true, rev: true });
    start = end;
  }
  segment(segments, CROWN_START, CROWN_START + CROWN_LENGTH, { ...wave(CROWN_WAVE, CANDLELIGHT), mi: true, rev: true });
  VESSELS.forEach(([first, end], vessel) => {
    if (!isLit(night, vessel)) segment(segments, CROWN_START + first, CROWN_START + end, { fx: fx.solid, col: [EMBER, BLACK, BLACK] });
  });
  for (const address of darkAddresses().filter(a => a >= CROWN_START)) segment(segments, address, address + 1, { fx: fx.solid });
  return finish(`Living Night ${night} · calm`, segments, 1);
}

// Surges: the pump pushes harder for a few seconds, rising up the trunk, spreading through
// the arches, then flaring the candles. A surge has to get brighter to be seen: Saw's crest
// is no brighter than Running's, and the crown wave's crest already sweeps the candles at
// full palette brightness, so a warmer trough alone went unnoticed on the bench.
// So the trunk and arches switch to Saw with a hot gold crest (palette 0 draws colour 1)
// over a raised floor, and the candles flare to a steady gold-white. WLED crossfades a
// segment only when its effect changes (FX_fcn.cpp, service loop), and Running's phase is
// the clock times its speed, so a faster Running would jump; every surge stage changes the effect.
const SURGE = { trunk: { sx: 220, ix: 90 }, arches: { sx: 190, ix: 60 }, crest: [255, 150, 30],
  trunkFloor: [120, 45, 5], archFloor: [100, 36, 4], flare: [255, 150, 24, 200] };

// Four stage presets shared by every night. Each lists only the segments it changes, and
// WLED leaves the others alone, so the night's embers and dark dividers stay put. The
// embers and dividers are Solid segments drawn after the crown wave, so they stay on top
// of the flare too.
export function surgeStages(fx) {
  const living = livingHold(1, fx).seg.filter(s => s.stop > s.start);   // body and crown wave IDs match every night
  const trunk = living.filter(s => s.start === HIDDEN);
  const arches = living.filter(s => s.start >= ARCH_START && s.stop <= BODY_LENGTH);
  const crownWave = living.filter(s => s.start === CROWN_START && s.stop === CROWN_START + CROWN_LENGTH);
  const set = (segs, fields) => segs.map(({ id }) => ({ id, ...fields }));
  const surge = (speed, floor) => ({ fx: fx.saw, ...speed, pal: 0, col: [SURGE.crest, floor, BLACK] });
  const calm = (speed, floor) => ({ fx: fx.running, ...speed, pal: RANDOM_CYCLE, col: [BODY_COLOR, floor, BLACK] });
  const stage = (name, seg) => ({ n: `Living · surge ${name}`, seg });
  return {
    rise: stage('rises', set(trunk, surge(SURGE.trunk, SURGE.trunkFloor))),
    spread: stage('spreads', set(arches, surge(SURGE.arches, SURGE.archFloor))),
    glow: stage('glows', set(crownWave, { fx: fx.solid, col: [SURGE.flare, BLACK, BLACK] })),
    settle: stage('settles', [...set(trunk, calm(TRUNK_WAVE, WAVE_FLOOR)), ...set(arches, calm(ARCH_WAVE, WAVE_FLOOR)),
      ...set(crownWave, calm(CROWN_WAVE, CANDLELIGHT))]),
  };
}

// Living Night n: an endless playlist of the calm hold with a surge every 35-85 s.
// The gaps are seconds of calm after each surge; uneven, so the rhythm never settles.
export const SURGE_GAPS = [25, 55, 35, 75, 45];
const SURGE_STEPS = [['rise', 1.5, 1.5], ['spread', 1.5, 2], ['glow', 7, 2.5]];   // [stage, seconds, fade-in seconds]
const SETTLE_FADE = 5, CALM_FADE = 4.5;

export function livingPlaylist(night, ids) {
  const entries = [[ids.calm, SURGE_GAPS[0], CALM_FADE]];
  SURGE_GAPS.forEach((_, k) => {
    entries.push(...SURGE_STEPS.map(([stage, seconds, fade]) => [ids[stage], seconds, fade]));
    // The last surge settles into the calm hold as the playlist loops.
    if (k + 1 < SURGE_GAPS.length) entries.push([ids.settle, SURGE_GAPS[k + 1], SETTLE_FADE]);
  });
  const tenths = s => Math.round(s * 10);   // WLED playlist times are in tenths of a second
  return { n: `Living Night ${night} · ${night} + shamash`, on: true, playlist: {
    ps: entries.map(([id]) => id), dur: entries.map(([, s]) => tenths(s)), transition: entries.map(([, , fade]) => tenths(fade)),
    repeat: 0, end: 0, r: false } };
}
