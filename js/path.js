// Walking routes inside a flat: from where you stand to where you clicked, round the furniture and
// through the doorways. Works in plan pixels, on the same `canStand` test the walk keys use.

/** Is the straight line from a to b clear to walk? */
export function clear(plan, a, b, margin) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.ceil(length / (plan.ppm * 0.04));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!plan.canStand(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, margin)) return false;
  }
  return true;
}

/**
 * The corners of the shortest walk from `from` towards `to`, ending as close to `to` as you can stand.
 * Returns null if nowhere reachable lies within `slack` metres of it.
 */
export function findRoute(plan, from, to, slack = 1.2) {
  const step = plan.ppm * 0.1;
  // Keep well off the walls; squeeze closer only where a tight spot (a small toilet) needs it.
  for (const margin of [0.16, 0.1]) {
    const at = (i, j) => ({ x: from.x + i * step, y: from.y + j * step });
    const open = [{ i: 0, j: 0, cost: 0 }];
    const cells = new Map([['0,0', { i: 0, j: 0, cost: 0, parent: null }]]);
    let best = null;
    while (open.length) {
      // a binary heap, smallest cost first
      const node = open[0];
      const tail = open.pop();
      if (open.length) {
        let k = 0;
        for (;;) {
          let c = 2 * k + 1;
          if (c >= open.length) break;
          if (c + 1 < open.length && open[c + 1].cost < open[c].cost) c++;
          if (open[c].cost >= tail.cost) break;
          open[k] = open[c];
          k = c;
        }
        open[k] = tail;
      }
      const cell = cells.get(`${node.i},${node.j}`);
      if (node.cost > cell.cost) continue;
      const here = at(node.i, node.j);
      const far = Math.hypot(here.x - to.x, here.y - to.y);
      if (!best || far < best.far) best = { cell, far };
      if (far < step * 0.75) break;
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          if (!di && !dj) continue;
          const i = node.i + di;
          const j = node.j + dj;
          const next = at(i, j);
          // a step close to a wall or the furniture counts for more, so the way keeps to the middle
          const tight = plan.canStand(next.x, next.y, 0.3) ? 1 : 1.7;
          const cost = node.cost + Math.hypot(di, dj) * tight;
          const known = cells.get(`${i},${j}`);
          if (known && known.cost <= cost) continue;
          if (!plan.canStand(next.x, next.y, margin)) continue;
          cells.set(`${i},${j}`, { i, j, cost, parent: cell });
          let k = open.push({ i, j, cost }) - 1;
          while (k > 0 && open[(k - 1) >> 1].cost > cost) {
            open[k] = open[(k - 1) >> 1];
            k = (k - 1) >> 1;
          }
          open[k] = { i, j, cost };
        }
      }
    }
    if (!best || best.far > slack * plan.ppm) continue;
    const cellsBack = [];
    for (let c = best.cell; c; c = c.parent) cellsBack.push(at(c.i, c.j));
    const trail = cellsBack.reverse();
    // cut the staircase of grid steps down to straight runs
    const route = [trail[0]];
    for (let i = 0; i < trail.length - 1;) {
      let j = trail.length - 1;
      // a short cut may not run closer to things than the stretch it replaces
      const room = (k) => (plan.canStand(trail[k].x, trail[k].y, 0.3) ? 0.26 : margin);
      while (j > i + 1 && !clear(plan, trail[i], trail[j], Math.min(room(i), room(j), room((i + j) >> 1)))) j--;
      route.push(trail[j]);
      i = j;
    }
    return route;
  }
  return null;
}

/** The same route with its corners rounded off, as a walker takes them: many short, gentle pieces. */
export function smooth(plan, route) {
  const towards = (a, b, far) => {
    const t = far / Math.hypot(b.x - a.x, b.y - a.y);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  };
  const out = [route[0]];
  for (let i = 1; i < route.length - 1; i++) {
    const [a, corner, b] = [route[i - 1], route[i], route[i + 1]];
    let reach = Math.min(0.7 * plan.ppm, Math.hypot(a.x - corner.x, a.y - corner.y) / 2, Math.hypot(b.x - corner.x, b.y - corner.y) / 2);
    let curve = null;
    // the widest curve that stays clear; a very tight doorway keeps its corner
    for (; !curve && reach > 0.04 * plan.ppm; reach /= 2) {
      const from = towards(corner, a, reach);
      const to = towards(corner, b, reach);
      const points = Array.from({ length: 13 }, (_, k) => {
        const t = k / 12;
        const u = 1 - t;
        return { x: u * u * from.x + 2 * u * t * corner.x + t * t * to.x, y: u * u * from.y + 2 * u * t * corner.y + t * t * to.y };
      });
      if (points.every((p) => plan.canStand(p.x, p.y, 0.08))) curve = points;
    }
    out.push(...(curve ?? [corner]));
  }
  if (route.length > 1) out.push(route.at(-1));
  return out;
}
