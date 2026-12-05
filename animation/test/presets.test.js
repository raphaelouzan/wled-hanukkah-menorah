import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRESET_IDS, buildPresets, mergePresets } from '../src/presets.js';
import { CROWN_START, MAX_SEGMENTS, SHAMASH, VESSELS, darkAddresses, isLit, kindlingOrder } from '../src/layout.js';

const fixture = name => JSON.parse(readFileSync(new URL(`fixtures/${name}`, import.meta.url)));
const effects = fixture('effects.json');
const presets = buildPresets(effects);
const solid = effects.indexOf('Solid');
const segments = preset => preset.seg.filter(s => s.stop > s.start);
// WLED draws segments in order, so what an address shows is the last segment covering it.
const top = (preset, address) => segments(preset).filter(s => s.start <= address && address < s.stop).pop();
const shows = s => s && (s.fx !== solid || s.col[0].some(Boolean));
const burns = s => s.fx !== solid && s.col.some(c => c.some(Boolean));
const litVessels = preset => VESSELS.map((_, v) => v).filter(v => {
  const [first, end] = VESSELS[v];
  return Array.from({ length: end - first }, (_, i) => top(preset, CROWN_START + first + i)).every(burns);
});

test('generated presets match the committed fixture', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(presets)), fixture('presets.json'));
});

test('every preset fits in 32 segments, and only Solid segments are layered over others', () => {
  for (const preset of Object.values(presets).filter(p => p.seg)) {
    assert.ok(preset.seg.length <= MAX_SEGMENTS, preset.n);
    // WLED redraws Solid segments after any moving one, so they can safely sit on top.
    segments(preset).forEach((s, i) => {
      const below = segments(preset).slice(0, i).some(b => b.start < s.stop && s.start < b.stop);
      assert.ok(!below || s.fx === solid, `${preset.n} segment ${s.id}`);
    });
  }
});

test('pedestal, dividers and the reserved address stay dark', () => {
  for (const preset of Object.values(presets).filter(p => p.seg)) {
    for (const address of darkAddresses()) assert.ok(!shows(top(preset, address)), `${preset.n} @${address}`);
  }
});

test('each hold lights exactly that night\'s bowls; Living keeps an ember on the rest', () => {
  for (let night = 1; night <= 8; night++) {
    const expected = VESSELS.map((_, v) => v).filter(v => isLit(night, v));
    assert.deepEqual(litVessels(presets[PRESET_IDS.classic[night]]), expected);
    const living = presets[PRESET_IDS.calm[night]];
    assert.deepEqual(litVessels(living), expected);
    for (const [start, stop] of VESSELS.filter((_, v) => !isLit(night, v))) {
      for (let address = CROWN_START + start; address < CROWN_START + stop; address++) {
        const s = top(living, address);
        assert.ok(s.fx === solid && s.col[0].some(Boolean), `night ${night} @${address}`);
      }
    }
  }
});

test('openings kindle the shamash, then newest first, and end on that night\'s hold', () => {
  for (let night = 1; night <= 8; night++) {
    const { playlist } = presets[PRESET_IDS.opening.playlist[night]];
    assert.equal(playlist.end, PRESET_IDS.living[night]);
    const stages = playlist.ps.map(id => litVessels(presets[id]));
    assert.deepEqual(stages[0], []);
    assert.deepEqual(stages[1], [SHAMASH]);
    const order = kindlingOrder(night);
    stages.slice(2).forEach((stage, i) => {
      assert.deepEqual(stage, [SHAMASH, ...order.slice(0, i + 1)].sort((a, b) => a - b));
    });
    assert.equal(stages.length, night + 1);
  }
});

test('each Living night loops its calm hold with surges 30-90 s apart', () => {
  for (let night = 1; night <= 8; night++) {
    const { playlist } = presets[PRESET_IDS.living[night]];
    assert.equal(playlist.repeat, 0);
    assert.equal(playlist.ps[0], PRESET_IDS.calm[night]);
    assert.ok(playlist.ps.every(id => presets[id]), `night ${night}: every entry exists`);
    assert.ok(playlist.ps.length <= 100);   // WLED's playlist limit
    // Seconds between surge starts, wrapping around the loop.
    const total = playlist.dur.reduce((a, b) => a + b, 0) / 10;
    const starts = [];
    playlist.ps.reduce((time, id, k) => { if (id === PRESET_IDS.surge.rise) starts.push(time); return time + playlist.dur[k] / 10; }, 0);
    starts.forEach((start, k) => {
      const gap = (starts[(k + 1) % starts.length] - start + total) % total || total;
      assert.ok(gap >= 30 && gap <= 90, `night ${night}: ${gap} s between surges`);
    });
  }
});

test('surges touch the same segments every night, without jumps, and settle back exactly', () => {
  const stages = Object.values(PRESET_IDS.surge).map(id => presets[id]);
  for (let night = 1; night <= 8; night++) {
    const calm = presets[PRESET_IDS.calm[night]].seg;
    for (const stage of stages) {
      for (const change of stage.seg) {
        const before = calm[change.id];
        assert.ok(before.stop > before.start && before.fx !== solid, `${stage.n}: segment ${change.id} is a calm wave`);
        // Running's phase is the clock times its speed, and WLED crossfades only effect
        // changes, so a stage may change speed or width only together with the effect.
        if (change.fx === undefined || change.fx === before.fx) {
          assert.equal(change.sx ?? before.sx, before.sx, `${stage.n} ${change.id}`);
          assert.equal(change.ix ?? before.ix, before.ix, `${stage.n} ${change.id}`);
        }
      }
    }
    for (const change of presets[PRESET_IDS.surge.settle].seg) {
      for (const [key, value] of Object.entries(change)) assert.deepEqual(value, calm[change.id][key], `settle ${change.id}.${key}`);
    }
  }
  const touched = new Set(stages.flatMap(s => s.seg.map(c => c.id)));
  const settle = presets[PRESET_IDS.surge.settle].seg;
  assert.deepEqual([...settle.map(c => c.id)].sort(), [...touched].sort());
  for (const change of stages.flatMap(s => s.seg)) {
    const restored = settle.find(c => c.id === change.id);
    for (const key of Object.keys(change)) assert.ok(key in restored, `settle restores ${change.id}.${key}`);
  }
});

test('a surge is visibly brighter than calm: brighter floors, then a candle flare', () => {
  const total = colour => colour.reduce((sum, v) => sum + v, 0);
  const calm = presets[PRESET_IDS.calm[1]].seg;
  const { rise, spread, glow } = PRESET_IDS.surge;
  for (const change of [...presets[rise].seg, ...presets[spread].seg]) {
    assert.ok(total(change.col[1]) >= 3 * total(calm[change.id].col[1]), `floor of ${change.id} at least triples`);
    assert.equal(change.pal, 0, `crest of ${change.id} is its own colour, not the palette`);
  }
  for (const change of presets[glow].seg) {
    assert.equal(change.fx, solid, 'the candles hold a steady flare');
    assert.ok(total(change.col[0]) > 1.5 * total(calm[change.id].col[1]), 'the flare outshines calm candlelight');
  }
});

test('merging keeps other presets and protects foreign ones on our IDs', () => {
  const merged = mergePresets({ 5: { n: 'Mine' } }, presets);
  assert.equal(merged[5].n, 'Mine');
  assert.throws(() => mergePresets({ 11: { n: 'Mine' } }, presets), /in the way/);
});
