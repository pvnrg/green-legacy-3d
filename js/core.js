// Lifts, staircases and the lobbies of Towers B and C. Positions come from the brochure's floor plans (same plan
// pixels as units.js). The lift doors follow its foyer picture (page 8); it has no picture of the stairs, so
// their finishes are a plain design of ours.
import * as THREE from 'three';
import { site } from './units.js';
import { drawn, lit } from './indoor.js';

const BASE = 0.45;

export function coreBuilder({ group, block, M }) {
  const veined = drawn(512, 512, (ctx) => {
    ctx.fillStyle = '#e9e5df';
    ctx.fillRect(0, 0, 512, 512);
    let n = 17;
    const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) {
      let x = r() * 512, y = r() * 512;
      ctx.strokeStyle = `rgba(120, 112, 104, ${0.1 + r() * 0.2})`;
      ctx.lineWidth = 0.5 + r() * 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 8; k++) ctx.lineTo((x += 10 + r() * 22), (y += (r() - 0.35) * 34));
      ctx.stroke();
    }
  });
  const floorNumber = drawn(128, 64, (ctx) => {
    ctx.fillStyle = '#101010';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#ffb454';
    ctx.font = '600 46px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲ G', 64, 48);
  });
  const C = {
    marble: lit('#ffffff', 0.25, 0.28, { map: veined }), tread: lit('#4a4745', 0.3, 0.25), nosing: lit('#d9d2c6', 0.4, 0.3),
    steel: lit('#c9ccce', 0.25, 0.2, { metalness: 0.8 }), rail: lit('#7a4a2e', 0.4, 0.3), wall: lit('#e4dfd6', 0.8, 0.26),
    shade: lit('#cfc7bb', 0.8, 0.2), number: lit('#ffffff', 0.5, 0.9, { map: floorNumber }),
  };

  const mesh = (parent, w, h, d, material, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  /** A frame at a plan pixel whose local +z points along `heading`. */
  const frame = (px, pz, heading) => {
    const g = new THREE.Group();
    const [x, z] = site(px, pz);
    g.position.set(x, 0, z);
    g.rotation.y = heading;
    group.add(g);
    return g;
  };

  /** A pair of bronze doors on a wall, facing `heading`, with the floor display above and a call button. */
  const lift = (px, pz, heading) => {
    const g = frame(px, pz, heading);
    mesh(g, 1.5, 2.56, 0.06, M.frame, 0, BASE + 1.28, 0.03);
    for (const s of [-1, 1]) {
      mesh(g, 0.63, 2.44, 0.05, M.bronze, s * 0.322, BASE + 1.22, 0.075);
      for (let k = -3; k <= 3; k++) mesh(g, 0.006, 2.36, 0.004, C.steel, s * 0.322 + k * 0.08, BASE + 1.22, 0.102); // brushed ribs
    }
    // a dark granite surround standing proud of the wall
    for (const s of [-1, 1]) mesh(g, 0.16, 2.66, 0.1, C.tread, s * 0.83, BASE + 1.33, 0.05);
    mesh(g, 1.82, 0.1, 0.1, C.tread, 0, BASE + 2.61, 0.05);
    mesh(g, 0.015, 2.44, 0.052, M.track, 0, BASE + 1.22, 0.078);
    mesh(g, 1.5, 0.02, 0.2, C.steel, 0, BASE + 0.012, 0.1);
    mesh(g, 0.46, 0.2, 0.04, M.track, 0, BASE + 2.76, 0.04);
    mesh(g, 0.36, 0.14, 0.01, C.number, 0, BASE + 2.76, 0.066);
    mesh(g, 0.1, 0.3, 0.02, C.steel, 1.04, BASE + 1.15, 0.03);
    mesh(g, 0.04, 0.04, 0.01, M.cove, 1.04, BASE + 1.19, 0.046);
  };

  /**
   * A dog-leg stair: up one side to a half landing, back up the other to the first floor.
   * (px, pz) is the middle of the side you walk in from; `heading` points into the stair.
   */
  const stair = (px, pz, heading, width, depth) => {
    const g = frame(px, pz, heading);
    const [w, d] = [width / 14.8, depth / 14.8];
    const flight = w / 2 - 0.12;
    const landing = 1.15;
    const steps = 12;
    const rise = 1.9 / steps;
    const run = d - landing - 0.2;
    const tread = run / steps;
    mesh(g, w, BASE - 0.1, d, C.tread, 0, (BASE + 0.1) / 2, d / 2);
    for (const s of [-1, 1]) mesh(g, 0.06, 4.6 - BASE, d, C.wall, s * (w / 2 - 0.03), (4.6 + BASE) / 2, d / 2);
    mesh(g, w, 4.6 - BASE, 0.06, C.shade, 0, (4.6 + BASE) / 2, d - 0.03);
    mesh(g, w, 0.1, d, C.wall, 0, 4.65, d / 2);
    for (const s of [-1, 1]) mesh(g, 0.06, 1.6, 0.03, M.cove, s * w * 0.22, 3.2, d - 0.07); // slot lights by the landing
    const middle = BASE + steps * rise;
    mesh(g, w - 0.12, 0.18, landing, C.tread, 0, middle - 0.09, d - landing / 2 - 0.05);
    for (const [side, from, start, dir] of [[1, BASE, 0.15, 1], [-1, middle, 0.15 + run, -1]]) {
      const u = side * (w / 4);
      for (let i = 0; i < steps; i++) {
        const y = from + (i + 1) * rise;
        const v = start + dir * (i + 0.5) * tread;
        mesh(g, flight, 0.2, tread + 0.02, C.tread, u, y - 0.1, v);
        mesh(g, flight, 0.025, 0.05, C.nosing, u, y - 0.012, v - dir * (tread / 2 - 0.02));
        if (i % 3 === 1) mesh(g, 0.035, 0.95, 0.035, C.steel, side * 0.1, y + 0.47, v);
      }
      const slope = Math.atan2(steps * rise, run);
      mesh(g, 0.07, 0.07, Math.hypot(steps * rise, run), C.rail, side * 0.1, from + (steps * rise) / 2 + 1.02, start + (dir * run) / 2)
        .rotation.x = -dir * slope;
    }
    mesh(g, 0.3, 0.07, 0.07, C.rail, 0, middle + 1.02, 0.15 + run);
    // a plastered ceiling with lights, a handrail along the wall and small lamps over the treads
    mesh(g, w - 0.12, 0.04, d, C.wall, 0, 4.42, d / 2);
    for (const v of [d * 0.25, d * 0.7]) for (const u of [-w / 4, w / 4]) mesh(g, 0.16, 0.02, 0.16, M.cove, u, 4.39, v);
    const slope = Math.atan2(steps * rise, run);
    mesh(g, 0.05, 0.05, Math.hypot(steps * rise, run), C.rail, w / 2 - 0.12, BASE + (steps * rise) / 2 + 0.95, 0.15 + run / 2).rotation.x = -slope;
    for (let i = 1; i < steps; i += 3) mesh(g, 0.012, 0.07, 0.14, M.cove, w / 2 - 0.065, BASE + i * rise + 0.3, 0.15 + (i + 0.5) * tread);
  };

  /** Skirting, a timber fluted dado and a thin brass line along the room side of a wall. */
  const dress = (side, [a, b], [x1, z1, x2, z2]) => {
    const on = (from, to, deep) => ({ n: [from, z1, to, z1 + deep], s: [from, z2 - deep, to, z2], w: [x1, from, x1 + deep, to], e: [x2 - deep, from, x2, to] })[side];
    block(on(a, b, 0.5), BASE, 0.12, C.tread);
    for (let p = a + 1; p < b - 1; p += 1.8) block(on(p, p + 1.1, 0.4), BASE + 0.12, 0.95, M.walnut);
    block(on(a, b, 0.6), BASE + 1.07, 0.03, C.steel);
    block(on(a, b, 0.5), 3.55, 0.05, M.cove);
  };

  /**
   * A lobby between plan pixels [x1, z1, x2, z2]. `walls` lists, for each side, the spans that are solid;
   * `doors` is the glazed span on one side.
   */
  const lobby = ([x1, z1, x2, z2], { walls, doors, liftSide }) => {
    const [ax, az] = site(x1, z1);
    const [bx, bz] = site(x2, z2);
    const [w, d, cx, cz] = [bx - ax, bz - az, (ax + bx) / 2, (az + bz) / 2];
    const top = 3.75;
    mesh(group, w, BASE - 0.1, d, M.floor, cx, (BASE + 0.1) / 2, cz);
    mesh(group, w, 0.3, d, M.ceiling, cx, top + 0.15, cz);
    block([x1, z1, x2, z2], top + 0.3, 0.55, M.granite);
    const along = (side, [a, b]) => ({ n: [a, z1 - 2, b, z1], s: [a, z2, b, z2 + 2], w: [x1 - 2, a, x1, b], e: [x2, a, x2 + 2, b] })[side];
    for (const [side, spans] of Object.entries(walls)) {
      for (const span of spans) {
        block(along(side, span), BASE, top - BASE, side === liftSide ? C.marble : M.wall);
        if (side !== liftSide) dress(side, [Math.max(span[0], side === 'n' || side === 's' ? x1 : z1), Math.min(span[1], side === 'n' || side === 's' ? x2 : z2)], [x1, z1, x2, z2]);
      }
    }
    const [side, from, to] = doors;
    block(along(side, [from, to]), BASE, 2.7, M.glass);
    block(along(side, [from, to]), BASE + 2.7, top - BASE - 2.7, M.track);
    for (const p of [from, (from + to) / 2, to]) block(along(side, [p - 0.7, p + 0.7]), BASE, 2.7, M.track);
    for (let k = 1; k <= 2; k++) block([x1 + (w * 14.8 * k) / 3 - 1, z1 + 8, x1 + (w * 14.8 * k) / 3 + 1, z2 - 8], top - 0.02, 0.02, M.track);
    for (let px = x1 + 18; px < x2 - 8; px += 26) for (const pz of [z1 + 14, z2 - 14]) block([px - 1, pz - 1, px + 1, pz + 1], top - 0.03, 0.02, M.cove);
  };

  return { lift, stair, lobby, marble: C.marble, materials: Object.values(C) };
}
