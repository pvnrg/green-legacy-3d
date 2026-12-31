import test from 'node:test';
import assert from 'node:assert/strict';
import { sway, floorAt, STRIDE } from '../js/steps.js';

test('the head is lowest as a foot lands and leans to each side in turn', () => {
  assert.ok(sway(0, 1).rise < sway(STRIDE / 2, 1).rise);
  assert.ok(sway(STRIDE / 2, 1).side > 0 && sway(STRIDE * 1.5, 1).side < 0);
  assert.equal(Math.abs(sway(0.3, 0).rise), 0, 'no movement standing still');
});

test('bedrooms are boarded and the rest is tiled', () => {
  const plan = { rooms: [{ name: 'Bedroom 1', area: [0, 0, 10, 10] }, { name: 'Drawing room', area: [10, 0, 20, 10] }] };
  assert.equal(floorAt(plan, 5, 5), 'wood');
  assert.equal(floorAt(plan, 15, 5), 'tile');
  assert.equal(floorAt(plan, 50, 5), 'tile');
});
