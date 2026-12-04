// Native WLED "hold" presets: one look per night that runs on the controller alone.
// Segments follow the address map: pedestal, body (or trunk + arches), and for each
// bowl its pixels split around the inner-edge accent pixel, with dark dividers between.
import { ARCH_START, BODY_LENGTH, CROWN_LENGTH, CROWN_START, EMBER, HIDDEN, MAX_SEGMENTS, SHAMASH, VESSELS,
  innerEdge, isLit } from './layout.js';

const BLACK = [0, 0, 0, 0];
const BODY_COLOR = [92, 46, 10];
const PEAK = [255, 170, 38, 225];
const BRIGHT_PEAK = [255, 190, 45, 255];
const TROUGH = [221, 92, 12, 101];
const SHAMASH_TROUGH = [244, 123, 17, 184];
const RANDOM_CYCLE = 1;    // WLED's shared random palette, so every segment changes together

// Per-bowl effect speeds, viewer's left to right, so neighbouring bowls never pulse together.
const BREATHE_SPEED = { body: [40, 32, 24, 16, 0, 40, 32, 24, 16], edge: [16, 48, 40, 32, 24, 16, 48, 40, 32] };
const CANDLE_SPEED = [66, 34, 75, 45, 0, 62, 40, 70, 30];   // straddles Candle's <=49 and 50-99 step sizes
const CANDLE_DEPTH = [155, 125, 165, 140, 0, 150, 120, 160, 130];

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

// Living: trunk and arches move independently (waves rise up the trunk), bowls
// flicker out of step, and unlit bowls keep a faint ember.
export function livingHold(night, fx) {
  const segments = [];
  segment(segments, 0, HIDDEN, { fx: fx.solid });
  segment(segments, HIDDEN, ARCH_START, { sel: true, fx: fx.running, sx: 24, ix: 60, pal: RANDOM_CYCLE,
    col: [BODY_COLOR, [150, 78, 14], BLACK] });
  segment(segments, ARCH_START, BODY_LENGTH, { sel: true, fx: fx.colorwaves, sx: 6, ix: 56, pal: RANDOM_CYCLE,
    col: [BODY_COLOR, BLACK, BLACK] });
  crown(segments, { fx: fx.solid }, (vessel, accent) => {
    if (!isLit(night, vessel)) return { fx: fx.solid, col: [EMBER, BLACK, BLACK] };
    if (vessel === SHAMASH) return { sel: true, fx: fx.breathe, sx: accent ? 24 : 0, bri: accent ? 190 : 255,
      pal: accent ? RANDOM_CYCLE : 0, col: [BRIGHT_PEAK, SHAMASH_TROUGH, BLACK] };
    if (accent) return { sel: true, fx: fx.candle, sx: 40, ix: 200, bri: 190, pal: RANDOM_CYCLE,
      col: [BRIGHT_PEAK, TROUGH, BLACK] };
    return { sel: true, fx: fx.candle, sx: CANDLE_SPEED[vessel], ix: CANDLE_DEPTH[vessel], col: [PEAK, TROUGH, BLACK] };
  });
  return finish(`Living Night ${night} · ${night} + shamash`, segments, 2);
}
