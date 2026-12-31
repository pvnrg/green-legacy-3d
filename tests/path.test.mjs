import test from 'node:test';
import assert from 'node:assert/strict';
import { findRoute, clear, smooth } from '../js/path.js';
import { PLANS, PLAN_STYLE } from '../js/flat.js';
import { roomSpots } from '../js/units.js';

const length = (route) => route.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - route[i].x, p.y - route[i].y), 0);

for (const [set, plans] of [['brochure', PLANS], ['plan', PLAN_STYLE]]) {
  for (const [type, plan] of Object.entries(plans)) {
    test(`type ${type} (${set} furnishing): you can walk from the entrance into every room`, () => {
      for (const spot of roomSpots(plan)) {
        const route = findRoute(plan, plan.start, spot);
        assert.ok(route, `${spot.name} is unreachable`);
        const end = route.at(-1);
        assert.ok(Math.hypot(end.x - spot.x, end.y - spot.y) < 0.6 * plan.ppm, `stops short of ${spot.name}`);
        for (let i = 1; i < route.length; i++) {
          assert.ok(clear(plan, route[i - 1], route[i], 0.09), `walks through something on the way to ${spot.name}`);
        }
        assert.ok(length(route) < 40 * plan.ppm);
        const curved = smooth(plan, route);
        assert.deepEqual(curved.at(-1), end);
        assert.ok(length(curved) <= length(route) + 1e-6, 'rounding corners never lengthens the walk');
        for (let i = 1; i < curved.length; i++) {
          assert.ok(clear(plan, curved[i - 1], curved[i], 0.07), `the curve clips something on the way to ${spot.name}`);
        }
      }
    });
  }
}

test('a click far outside the flat goes nowhere', () => {
  const plan = PLANS['01'];
  assert.equal(findRoute(plan, plan.start, { x: -5000, y: -5000 }), null);
});
