import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, PLAN_STYLE } from '../js/flat.js';

const feet = (text) => {
  const [f, i] = text.match(/\d+/g).map(Number);
  return f + i / 12;
};

const all = [...Object.entries(PLANS), ...Object.entries(PLAN_STYLE).map(([type, plan]) => [`${type}, as on the plan`, plan])];
for (const [type, plan] of all) {
  test(`type ${type}: traced rooms match the sizes printed on the plan`, () => {
    // Kitchen/dining and toilets have open or irregular edges, so allow 12%.
    for (const r of plan.rooms) {
      const [x1, y1, x2, y2] = r.area;
      const got = [x2 - x1, y2 - y1].map((px) => (px / plan.ppm) * 3.28084).sort((a, b) => a - b);
      const want = r.size.split(' x ').map(feet).sort((a, b) => a - b);
      got.forEach((g, i) => assert.ok(Math.abs(g - want[i]) / want[i] < 0.12, `${r.name}: ${g.toFixed(1)} ft vs ${want[i]} ft`));
    }
  });

  test(`type ${type}: every room can be walked to from the entrance`, () => {
    const step = plan.ppm / 25;
    const seen = new Set();
    const queue = [[0, 0]];
    const reached = [];
    while (queue.length) {
      const [i, j] = queue.pop();
      const key = `${i},${j}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const x = plan.start.x + i * step;
      const y = plan.start.y + j * step;
      if (!plan.canStand(x, y)) continue;
      reached.push([x, y]);
      queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    for (const r of plan.rooms) {
      const [x1, y1, x2, y2] = r.area;
      assert.ok(reached.some(([x, y]) => x > x1 && x < x2 && y > y1 && y < y2), `cannot reach ${r.name}`);
    }
  });
}
