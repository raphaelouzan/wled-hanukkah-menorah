import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARCH_START, ARCHES, BODY_LENGTH, HIDDEN, SHAMASH, VESSELS } from '../src/layout.js';
import { ARCH_RADIUS, CANDLE_PITCH, armLength, armVessel, candleX, place, vesselArm } from '../src/geometry.js';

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

test('every body address has one place, and each arch range is centred on its bottom', () => {
  for (let pixel = 0; pixel < HIDDEN; pixel++) assert.equal(place(pixel), null);
  for (let pixel = HIDDEN; pixel < ARCH_START; pixel++) assert.ok(place(pixel).trunk > 0);
  for (let pixel = ARCH_START; pixel < BODY_LENGTH; pixel++) {
    const { arch, along } = place(pixel);
    assert.ok(arch >= 1 && along >= 0 && along <= armLength(arch) + 1e-9, `address ${pixel}`);
  }
  ARCHES.forEach(([first, end], j) => {
    const middle = place(Math.floor((first + end - 1) / 2));
    assert.ok(middle.along < 6.25, `arch ${j + 1} bottom`);
    // Directions alternate: the 2nd arch starts at its left arm top, the 3rd at its right.
    assert.equal(place(first).side, j % 2 === 0 ? -1 : 1);
    assert.equal(place(end - 1).side, j % 2 === 0 ? 1 : -1);
  });
});
