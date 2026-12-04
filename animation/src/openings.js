// Native WLED opening playlists: the trunk rises, the shamash catches, then tonight's
// candles kindle one by one, newest (leftmost) first, before the night's Living hold takes over.
import { ARCH_START, BODY_LENGTH, CROWN_START, MAX_SEGMENTS, SHAMASH, VESSELS, kindlingOrder } from './layout.js';

const BLACK = [0, 0, 0, 0];
const SECONDS = 10;    // WLED playlist durations and transitions are in tenths of a second

// One opening stage, built from the Night 8 hold with the trunk and arches split.
function stage(hold8, fx, lit, trunk, arch) {
  const seg = structuredClone(hold8.seg.filter(s => s.stop > s.start));
  const body = seg[1];
  seg.push({ ...body, id: seg.length, start: ARCH_START, fx: arch.fx, col: [arch.color, BLACK, BLACK] });
  Object.assign(body, { stop: ARCH_START, fx: trunk.fx, pal: 0, sx: 92, col: [trunk.color, BLACK, BLACK] });
  if (seg.length > MAX_SEGMENTS) throw new Error('Not enough WLED segments for the opening');
  for (let id = seg.length; id < MAX_SEGMENTS; id++) seg.push({ id, stop: 0 });
  for (const s of seg) {
    const vessel = VESSELS.findIndex(([start, stop]) =>
      s.start >= CROWN_START + start && s.stop <= CROWN_START + stop && s.stop > s.start);
    if (vessel >= 0 && !lit.includes(vessel)) Object.assign(s, { fx: fx.solid, pal: 0, col: [BLACK, BLACK, BLACK], sel: false });
  }
  return { on: true, mainseg: 0, seg };
}

// `ids` gives the preset IDs to use; returns { [id]: preset }.
export function openings(hold8, fx, ids) {
  if (hold8.seg[1]?.start !== 10 || hold8.seg[1].stop !== BODY_LENGTH) {
    throw new Error('The opening stages are built from a Night 8 hold with the pedestal dark');
  }
  const presets = {};
  const add = (id, name, preset) => { presets[id] = { ...preset, n: name }; return id; };
  const rise = add(ids.rise, 'Opening · Olive rise',
    stage(hold8, fx, [], { fx: fx.wipe, color: [115, 151, 42] }, { fx: fx.solid, color: BLACK }));
  const catchStage = add(ids.shamash, 'Opening · Shamash and arch',
    stage(hold8, fx, [SHAMASH], { fx: fx.solid, color: [196, 108, 19] }, { fx: fx.wipe, color: [151, 101, 46] }));
  const archFx = hold8.seg[1].fx;
  for (let night = 1; night <= 8; night++) {
    // The last (rightmost) candle arrives with the hold itself.
    const order = kindlingOrder(night).slice(0, -1);
    const lit = [SHAMASH];
    const frames = order.map((vessel, i) => {
      lit.push(vessel);
      const name = night === 8 ? `Opening · Flame ${lit.length}` : `Opening · Night ${night} · Flame ${lit.length}`;
      return add(ids.frames[night][i], name,
        stage(hold8, fx, lit, { fx: fx.solid, color: [124, 67, 10] }, { fx: archFx, color: [92, 46, 10] }));
    });
    add(ids.playlist[night], `Classic Night ${night} · Opening`, {
      on: true,
      playlist: { ps: [rise, catchStage, ...frames], dur: [1.8, 1.7, ...frames.map(() => 0.8)].map(s => Math.round(s * SECONDS)),
        transition: [0, 0.5, ...frames.map(() => 0.4)].map(s => Math.round(s * SECONDS)), repeat: 1, end: ids.hold[night] },
    });
  }
  return presets;
}
