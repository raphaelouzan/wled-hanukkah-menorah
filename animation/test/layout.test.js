import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CROWN_LENGTH, RIGHT_TO_LEFT, SHAMASH, VESSELS, darkAddresses, innerEdge, isLit, kindlingOrder } from '../src/layout.js';

const lit = night => VESSELS.map((_, v) => v).filter(v => isLit(night, v));

test('night n lights the n rightmost candles and the shamash', () => {
  const candles = [0, 1, 2, 3, 5, 6, 7, 8];     // viewer's left to right, without the shamash
  for (let night = 1; night <= 8; night++) {
    assert.deepEqual(lit(night), [...candles.slice(8 - night), SHAMASH].sort((a, b) => a - b));
  }
});

test('the rightmost bowl sits on crown index 0', () => {
  assert.deepEqual(VESSELS[RIGHT_TO_LEFT[0]], [0, 3]);
});

test('candles are kindled newest (leftmost) first', () => {
  assert.deepEqual(kindlingOrder(1), [8]);
  assert.deepEqual(kindlingOrder(3), [6, 7, 8]);
  assert.deepEqual(kindlingOrder(8), [0, 1, 2, 3, 5, 6, 7, 8]);
});

test('bowl ranges mirror around the shamash and leave dividers between them', () => {
  for (const [start, stop] of VESSELS) {
    assert.ok(VESSELS.some(([a, b]) => a === 32 - stop && b === 32 - start));
  }
  assert.deepEqual(darkAddresses().filter(a => a >= 160).map(a => a - 160), [6, 10, 21, 25, CROWN_LENGTH - 1]);
});

test('the accent pixel is the edge nearest the shamash', () => {
  assert.equal(innerEdge(8), 2);
  assert.equal(innerEdge(0), 29);
  assert.equal(innerEdge(SHAMASH), 17);
});
