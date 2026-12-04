import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARCH_START, BODY_LENGTH, HIDDEN, SHAMASH, VESSELS } from '../src/layout.js';
import { ARCH_PIXELS, ARCH_RADIUS, CANDLE_PITCH, armVessel, candleX, place, vesselArm } from '../src/geometry.js';

test('each arch arm rises to the candle above it', () => {
  ARCH_RADIUS.forEach((radius, arch) => {
    for (const side of [-1, 1]) {
      const vessel = armVessel(arch, side);
      assert.ok(Math.abs(candleX(vessel) - side * radius) < CANDLE_PITCH / 4, `arch ${arch} side ${side}`);
      assert.deepEqual(vesselArm(vessel), { arch, side });
    }
  });
  assert.equal(VESSELS.length - 1, 2 * ARCH_RADIUS.length);
  assert.equal(candleX(SHAMASH), 0);
});

test('every body address has one place: pedestal, trunk or an arch arm', () => {
  assert.equal(ARCH_PIXELS.reduce((a, b) => a + b, 0), BODY_LENGTH - ARCH_START);
  for (let pixel = 0; pixel < HIDDEN; pixel++) assert.equal(place(pixel), null);
  for (let pixel = HIDDEN; pixel < ARCH_START; pixel++) assert.ok(place(pixel).trunk > 0);
  // The strip turns left from the trunk: the first arch address is A1's left arm top.
  const first = place(ARCH_START), last = place(ARCH_START + ARCH_PIXELS[0] - 1);
  assert.deepEqual([first.arch, first.side, last.side], [0, -1, 1]);
  assert.ok(first.along > last.along - 1 && first.along > 30);
});
