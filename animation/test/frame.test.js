import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShow } from '../src/frame.js';
import { ARCH_START, BODY_LENGTH, CROWN_LENGTH, CROWN_START, EMBER, EMBER_SURGE, SHAMASH, VESSELS, darkAddresses, isLit }
  from '../src/layout.js';
import { armVessel, place } from '../src/geometry.js';
import { ignitionTimes } from '../src/pump.js';

const seeded = () => { let i = 0; return () => [0.41, 0.73][i++ % 2]; };

test('frames have the full address map and stay in 0-255', () => {
  const { body, crown } = createShow({ random: seeded() }).frame(4, 30);
  assert.equal(body.length, BODY_LENGTH);
  assert.equal(crown.length, CROWN_LENGTH);
  for (const c of [...body, ...crown]) assert.ok(c.every(v => Number.isInteger(v) && v >= 0 && v <= 255));
});

test('a seeded show is repeatable', () => {
  const a = createShow({ random: seeded() }), b = createShow({ random: seeded() });
  for (const t of [0.5, 5, 60, 200]) assert.deepEqual(a.frame(6, t), b.frame(6, t));
});

const emberCap = Math.max(...EMBER) * EMBER_SURGE;
const brightest = pixels => Math.max(...pixels.flat());

test('in the hold, lit bowls burn, unlit bowls show only the ember, dark addresses stay dark', () => {
  for (let night = 1; night <= 8; night++) {
    const show = createShow({ random: seeded() });
    for (let t = 10; t < 150; t += 1.3) {
      const { body, crown } = show.frame(night, t);
      const pixels = [...body, ...crown];
      for (const address of darkAddresses()) assert.ok(pixels[address].every(v => v === 0), `night ${night} @${address}`);
      VESSELS.forEach(([start, stop], vessel) => {
        for (let p = start; p < stop; p++) {
          const level = Math.max(...crown[p]);
          if (isLit(night, vessel)) assert.ok(level >= 40, `night ${night} bowl ${vessel} t=${t}`);
          else assert.ok(level <= emberCap, `night ${night} bowl ${vessel} t=${t}`);
        }
      });
      assert.equal(pixels.length, CROWN_START + CROWN_LENGTH);
    }
  }
});

test('the opening starts dark and kindles the shamash before any candle', () => {
  const show = createShow({ random: seeded() });
  assert.ok(show.frame(8, 0).crown.every(c => c.every(v => v === 0)));
  const atCatch = show.frame(8, 3.7).crown;
  assert.ok(Math.max(...atCatch[15]) > 0);
  assert.ok(VESSELS.every(([start], v) => v === SHAMASH || Math.max(...atCatch[start]) <= emberCap));
});

test('each candle catches as its kindling pulse arrives, newest (leftmost) first', () => {
  for (let night = 1; night <= 8; night++) {
    const show = createShow({ random: seeded() });
    for (const [vessel, time] of Object.entries(ignitionTimes(night))) {
      const [start, stop] = VESSELS[vessel];
      assert.ok(brightest(show.frame(night, time - 0.05).crown.slice(start, stop)) <= emberCap, `night ${night} bowl ${vessel}`);
      assert.ok(brightest(show.frame(night, time + 0.6).crown.slice(start, stop)) >= 60, `night ${night} bowl ${vessel}`);
    }
  }
});

test('through the hold no arch goes dark, and arms under lit candles carry more energy', () => {
  for (const night of [1, 4, 8]) {
    const show = createShow({ random: seeded() });
    const fed = [], idle = [];
    for (let t = 12; t < 120; t += 0.7) {
      const { body } = show.frame(night, t);
      for (let pixel = ARCH_START; pixel < BODY_LENGTH; pixel++) {
        const level = Math.max(...body[pixel]);
        assert.ok(level >= 15, `night ${night} pixel ${pixel} t=${t}`);
        const { arch, side } = place(pixel);
        (isLit(night, armVessel(arch, side)) ? fed : idle).push(level);
      }
    }
    const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
    if (idle.length) assert.ok(mean(fed) > 1.3 * mean(idle), `night ${night}`);
  }
});
