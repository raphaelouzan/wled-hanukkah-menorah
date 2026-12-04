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
    const living = presets[PRESET_IDS.living[night]];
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

test('merging keeps other presets and protects foreign ones on our IDs', () => {
  const merged = mergePresets({ 5: { n: 'Mine' } }, presets);
  assert.equal(merged[5].n, 'Mine');
  assert.throws(() => mergePresets({ 11: { n: 'Mine' } }, presets), /in the way/);
});
