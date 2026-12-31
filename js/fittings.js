// Kitchen and bathroom fittings for the brochure-style walkthrough. The brochure pictures neither room,
// so these are illustrative. Each piece is built in its own frame: x across it, y up, z out from its wall.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TURN = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 };
const WALL_TILE_FACE = 0.012; // how far the wall tiles stand off the wall

/** A group standing at plan pixel (px, py) with its back to `dir`; `back` metres behind it is the wall. */
export function piece(kit, parent, [px, py], dir, M) {
  const g = new THREE.Group();
  const [x, z] = kit.toM(px, py);
  g.position.set(x, 0, z);
  g.rotation.y = TURN[dir];
  parent.add(g);
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  return {
    add,
    /** A box whose underside is at height y. */
    box: (material, w, h, d, x, y, z, r = 0.008) => add(r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.05, h / 2.05, d / 2.05)) : new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z),
    /** An upright cylinder whose underside is at height y. */
    can: (material, top, bottom, h, x, y, z, sides = 24) => add(new THREE.CylinderGeometry(top, bottom, h, sides), material, x, y + h / 2, z),
    /** A round shape turned from a profile of [radius, height] points. */
    turned: (material, profile, x, y, z) => add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 32), material, x, y, z),
    /** A bent pipe or hose through the points. */
    pipe: (material, points, r = 0.012) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), 40, r, 10), material, 0, 0, 0),
    disc: (material, r, x, y, z) => { // facing out from the wall
      const mesh = add(new THREE.CylinderGeometry(r, r, 0.014, 32), material, x, y, z);
      mesh.rotation.x = Math.PI / 2;
      return mesh;
    },
    ring: (material, r, tube, x, y, z) => add(new THREE.TorusGeometry(r, tube, 10, 40), material, x, y, z),
    M,
  };
}

/** Metres from a fixture to the wall it backs onto. */
function gapToWall(plan, [px, py], dir) {
  const room = plan.rooms.find(({ area: [x1, y1, x2, y2] }) => px >= x1 - 8 && px <= x2 + 8 && py >= y1 - 8 && py <= y2 + 8);
  if (!room) return 0.3;
  const [x1, y1, x2, y2] = room.area;
  return Math.max(0, { n: py - y1, s: y2 - py, w: px - x1, e: x2 - px }[dir] / plan.ppm);
}

const bottle = (p, body, cap, x, y, z, h = 0.17, r = 0.032) => {
  p.turned(body, [[0, 0], [r, 0], [r, h * 0.72], [r * 0.45, h * 0.86], [r * 0.4, h], [0, h]], x, y, z);
  p.can(cap, r * 0.46, r * 0.46, 0.025, x, y + h, z);
};

function towel(p, cloth, metal, x, y, z, w = 0.42) {
  for (const s of [-1, 1]) p.box(metal, 0.018, 0.018, 0.075, x + s * (w / 2 + 0.03), y, z + 0.035, 0.004);
  p.box(metal, w + 0.08, 0.016, 0.016, x, y + 0.001, z + 0.072, 0.007);
  p.box(cloth, w, 0.4, 0.016, x, y - 0.385, z + 0.09, 0.007);
  p.box(cloth, w, 0.25, 0.014, x, y - 0.235, z + 0.056, 0.006);
  p.box(cloth, w, 0.022, 0.05, x, y + 0.008, z + 0.073, 0.01);
}

// ---------- toilets ----------

/** Wall-hung pan on a stone-topped ledge that hides the cistern, with flush plate, jet spray and roll. */
export function toilet(kit, plan, [px, py, dir], M) {
  const p = piece(kit, kit.items, [px, py], dir, M);
  { // an exhaust fan high on the wall behind the pan
    const face = -gapToWall(plan, [px, py], dir) + WALL_TILE_FACE;
    p.box(M.white, 0.24, 0.24, 0.026, 0, 2.3, face + 0.013, 0.012);
    p.disc(M.black, 0.085, 0, 2.42, face + 0.024);
    for (let k = -3; k <= 3; k++) p.box(M.white, 0.19, 0.008, 0.008, 0, 2.416 + k * 0.024, face + 0.036, 0.002);
  }
  const wall = -gapToWall(plan, [px, py], dir) + WALL_TILE_FACE;
  const face = wall + 0.1;
  p.box(M.tile, 0.66, 1.05, 0.1, 0, 0, wall + 0.05, 0.004);
  p.box(M.slab, 0.68, 0.025, 0.12, 0, 1.05, wall + 0.06, 0.004);
  const pan = p.turned(M.ceramic, [[0, 0], [0.08, 0.005], [0.14, 0.07], [0.172, 0.17], [0.178, 0.2], [0.16, 0.2], [0.13, 0.12], [0, 0.1]], 0, 0.2, face + 0.29);
  pan.scale.z = 1.35;
  p.box(M.ceramic, 0.3, 0.19, 0.2, 0, 0.2, face + 0.09, 0.04);
  const seat = p.ring(M.ceramic, 0.15, 0.026, 0, 0.415, face + 0.29);
  seat.rotation.x = Math.PI / 2;
  seat.scale.set(1.07, 1.38, 0.6);
  const lid = p.can(M.ceramic, 0.178, 0.178, 0.016, 0, 0.425, face + 0.29);
  lid.scale.z = 1.33;
  p.box(M.brass, 0.24, 0.155, 0.012, 0, 0.83, face + 0.006, 0.006);
  for (const [x, w] of [[-0.045, 0.1], [0.065, 0.06]]) p.box(M.steel, w, 0.085, 0.008, x, 0.865, face + 0.015, 0.004);
  // jet spray on its hook, with the hose looping down to the valve
  p.box(M.brass, 0.035, 0.05, 0.05, 0.4, 0.66, wall + 0.025);
  p.can(M.brass, 0.017, 0.014, 0.12, 0.4, 0.66, wall + 0.065);
  p.box(M.brass, 0.03, 0.03, 0.06, 0.4, 0.77, wall + 0.085, 0.012);
  p.pipe(M.steel, [[0.4, 0.66, wall + 0.065], [0.42, 0.34, wall + 0.09], [0.36, 0.24, wall + 0.07], [0.3, 0.42, wall + 0.02]], 0.008);
  p.disc(M.brass, 0.025, 0.3, 0.43, wall + 0.012);
  // paper roll
  p.box(M.brass, 0.14, 0.012, 0.11, -0.4, 0.77, wall + 0.055, 0.004);
  const roll = p.can(M.white, 0.055, 0.055, 0.11, -0.4, 0.655, wall + 0.075);
  roll.rotation.z = Math.PI / 2;
  p.box(M.white, 0.11, 0.09, 0.004, -0.4, 0.62, wall + 0.128, 0);
  towel(p, M.towel, M.brass, 0, 1.52, wall);
}

/** Floating timber vanity, stone top, vessel basin, tap, round backlit mirror and the things left on it. */
export function basin(kit, plan, [px, py, dir], M) {
  const p = piece(kit, kit.items, [px, py], dir, M);
  const wall = -gapToWall(plan, [px, py], dir) + WALL_TILE_FACE;
  const mid = wall + 0.2;
  // a fluted panel behind the mirror
  for (let x = -0.27; x <= 0.271; x += 0.045) p.box(M.lacquer, 0.028, 2.14, 0.014, x, 0, wall + 0.007, 0.006);
  p.box(M.teak, 0.56, 0.32, 0.36, 0, 0.5, wall + 0.18, 0.006);
  p.box(M.black, 0.54, 0.006, 0.004, 0, 0.66, wall + 0.362, 0);
  for (const y of [0.74, 0.58]) p.box(M.brass, 0.22, 0.012, 0.018, 0, y, wall + 0.368, 0.004);
  p.box(M.cove, 0.48, 0.006, 0.24, 0, 0.492, mid - 0.02, 0);
  p.box(M.slab, 0.62, 0.04, 0.4, 0, 0.82, mid, 0.006);
  p.turned(M.ceramic, [[0, 0], [0.11, 0.004], [0.165, 0.05], [0.19, 0.125], [0.176, 0.125], [0.15, 0.06], [0.1, 0.025], [0, 0.02]], 0, 0.86, mid + 0.03);
  p.can(M.steel, 0.022, 0.022, 0.006, 0, 0.88, mid + 0.03);
  p.can(M.brass, 0.022, 0.028, 0.03, 0, 0.86, wall + 0.05);
  p.pipe(M.brass, [[0, 0.87, wall + 0.05], [0, 1.1, wall + 0.05], [0, 1.14, wall + 0.09], [0, 1.12, wall + 0.17], [0, 1.08, wall + 0.19]], 0.012);
  p.box(M.brass, 0.012, 0.012, 0.07, 0.04, 1.02, wall + 0.06, 0.004);
  p.disc(M.cove, 0.3, 0, 1.55, wall + 0.022);
  p.disc(M.mirror, 0.265, 0, 1.55, wall + 0.034);
  p.ring(M.brass, 0.267, 0.009, 0, 1.55, wall + 0.042);
  bottle(p, M.amber, M.black, -0.24, 0.86, wall + 0.1, 0.13);
  p.can(M.ceramic, 0.032, 0.028, 0.09, 0.24, 0.86, wall + 0.1);
  for (const [dx, lean, material] of [[-0.008, 0.2, M.green], [0.01, -0.18, M.taupe]]) p.box(material, 0.008, 0.16, 0.008, 0.24 + dx, 0.89, wall + 0.1, 0.003).rotation.z = lean;
  for (const [y, material] of [[0.86, M.towel], [0.89, M.towel]]) p.box(material, 0.13, 0.028, 0.1, -0.22, y, mid + 0.12, 0.012);
  p.box(M.towel, 0.4, 0.015, 0.28, 0, 0.004, wall + 0.62, 0.007); // bath mat
}

/** Rain head, hand shower, mixer, a shelf of bottles, floor drain and, where there is room, a glass screen. */
export function shower(kit, plan, [px, py, dir], M) {
  const p = piece(kit, kit.items, [px, py], dir, M);
  const wall = -gapToWall(plan, [px, py], dir) + WALL_TILE_FACE;
  p.disc(M.brass, 0.035, 0, 2.12, wall + 0.008);
  p.pipe(M.brass, [[0, 2.12, wall], [0, 2.14, wall + 0.2], [0, 2.14, wall + 0.34], [0, 2.09, wall + 0.34]], 0.012);
  p.can(M.brass, 0.13, 0.13, 0.016, 0, 2.07, wall + 0.34, 40);
  p.can(M.black, 0.115, 0.115, 0.003, 0, 2.067, wall + 0.34, 40);
  p.box(M.brass, 0.17, 0.17, 0.012, 0, 0.98, wall + 0.006, 0.02);
  p.disc(M.brass, 0.038, 0, 1.065, wall + 0.03);
  p.box(M.brass, 0.014, 0.09, 0.016, 0, 0.98, wall + 0.045, 0.006);
  p.box(M.brass, 0.016, 0.62, 0.016, 0.24, 1.05, wall + 0.045, 0.006); // slide bar
  for (const y of [1.06, 1.65]) p.box(M.brass, 0.022, 0.022, 0.045, 0.24, y, wall + 0.022, 0.006);
  const hand = p.can(M.brass, 0.028, 0.016, 0.17, 0.24, 1.43, wall + 0.085);
  hand.rotation.x = 0.35;
  p.pipe(M.steel, [[0.24, 1.44, wall + 0.08], [0.27, 0.95, wall + 0.11], [0.18, 0.78, wall + 0.09], [0.1, 0.88, wall + 0.02]], 0.008);
  p.box(M.slab, 0.34, 0.022, 0.11, -0.27, 1.18, wall + 0.055, 0.004);
  p.box(M.cove, 0.3, 0.005, 0.012, -0.27, 1.174, wall + 0.095, 0);
  bottle(p, M.amber, M.black, -0.36, 1.202, wall + 0.055);
  bottle(p, M.ceramic, M.brass, -0.27, 1.202, wall + 0.055, 0.2);
  bottle(p, M.sage, M.black, -0.18, 1.202, wall + 0.055, 0.14);
  // the water heater, high above the shower, with its two connections
  const tank = p.add(new THREE.CylinderGeometry(0.17, 0.17, 0.46, 32), M.white, 0, 2.48, wall + 0.19);
  tank.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    p.disc(M.lacquer, 0.17, s * 0.232, 2.48, wall + 0.19).rotation.set(0, 0, Math.PI / 2);
    p.pipe(M.steel, [[s * 0.1, 2.32, wall + 0.19], [s * 0.1, 2.23, wall + 0.14], [s * 0.1, 2.2, wall]], 0.011);
  }
  p.box(M.screen, 0.09, 0.045, 0.008, 0, 2.45, wall + 0.357, 0.004);
  p.can(M.led, 0.006, 0.006, 0.006, 0.07, 2.47, wall + 0.36).rotation.x = Math.PI / 2;
  p.box(M.steel, 0.16, 0.006, 0.16, 0, 0.002, wall + 0.3, 0.002);
  for (let k = -2; k <= 2; k++) p.box(M.black, 0.11, 0.002, 0.008, 0, 0.008, wall + 0.3 + k * 0.024, 0);

  // The screen stands out from the wall only if the pan and basin are well clear of it.
  const room = plan.rooms.find(({ area: [x1, y1, x2, y2] }) => px >= x1 - 8 && px <= x2 + 8 && py >= y1 - 8 && py <= y2 + 8);
  if (!room) return;
  const [x1, y1, x2, y2] = room.area;
  const upright = dir === 'w' || dir === 'e'; // shower wall runs north to south
  const from = (x, y) => Math.abs(upright ? x - (dir === 'w' ? x1 : x2) : y - (dir === 'n' ? y1 : y2)) / plan.ppm;
  const others = [...plan.toilets, ...plan.basins].filter(([x, y]) => x >= x1 && x <= x2 && y >= y1 && y <= y2);
  if (!others.length || Math.min(...others.map(([x, y]) => from(x, y))) < 1) return;
  const [lo, hi, at] = upright ? [y1, y2, py] : [x1, x2, px];
  const nearLow = at - lo < hi - at;
  const long = Math.min(0.7, ((hi - lo) / plan.ppm) * 0.55);
  const centre = nearLow ? lo + (long / 2) * plan.ppm : hi - (long / 2) * plan.ppm;
  const out = 0.75 * plan.ppm;
  const spot = upright ? [dir === 'w' ? x1 + out : x2 - out, centre] : [centre, dir === 'n' ? y1 + out : y2 - out];
  const s = piece(kit, kit.items, spot, dir, M);
  s.box(M.glass, long, 1.95, 0.01, 0, 0.02, 0, 0);
  s.box(M.brass, long, 0.018, 0.022, 0, 1.97, 0, 0.004);
  s.box(M.brass, long, 0.02, 0.022, 0, 0, 0, 0.004);
  for (const k of [-1, 1]) s.box(M.brass, 0.016, 1.99, 0.022, (k * long) / 2, 0, 0, 0.004);
}

/** Front-loading washing machine with its controls, detergent on a shelf above and a basket of laundry. */
export function washer(kit, [px, py, dir], M) {
  const p = piece(kit, kit.items, [px, py], dir, M);
  p.box(M.white, 0.58, 0.83, 0.54, 0, 0.02, 0, 0.035);
  for (const x of [-0.23, 0.23]) for (const z of [-0.2, 0.2]) p.can(M.black, 0.025, 0.025, 0.02, x, 0, z);
  p.box(M.steel, 0.54, 0.11, 0.008, 0, 0.71, 0.272, 0.003);
  p.box(M.white, 0.16, 0.08, 0.008, -0.17, 0.725, 0.278, 0.006);
  p.disc(M.white, 0.036, 0.04, 0.765, 0.285);
  p.box(M.screen, 0.11, 0.05, 0.006, 0.18, 0.74, 0.279, 0.002);
  p.ring(M.steel, 0.175, 0.032, 0, 0.4, 0.275);
  p.disc(M.screen, 0.155, 0, 0.4, 0.268);
  p.ring(M.glass, 0.11, 0.02, 0, 0.4, 0.28);
  p.box(M.teak, 0.56, 0.025, 0.2, 0, 1.45, -0.17, 0.004);
  p.box(M.cove, 0.5, 0.006, 0.016, 0, 1.443, -0.09, 0); // a light strip under the shelf
  bottle(p, M.sage, M.white, -0.17, 1.475, -0.17, 0.22, 0.055);
  bottle(p, M.amber, M.white, -0.03, 1.475, -0.17, 0.18, 0.045);
  p.box(M.towel, 0.2, 0.045, 0.15, 0.15, 1.475, -0.17, 0.015);
  p.box(M.towel, 0.19, 0.045, 0.14, 0.15, 1.52, -0.17, 0.015);
}

// ---------- kitchen ----------

/** Glass hob and chimney, inset sink with a tall tap, and the everyday things along the counter. */
export function kitchen(kit, plan, M) {
  const [rect, dir] = plan.counters[0];
  const [x1, y1, x2, y2] = rect;
  const upright = dir === 'e' || dir === 'w';
  const width = (upright ? y2 - y1 : x2 - x1) / plan.ppm;
  const depth = (upright ? x2 - x1 : y2 - y1) / plan.ppm;
  const centre = [(x1 + x2) / 2, (y1 + y2) / 2];
  const p = piece(kit, kit.items, centre, dir, M); // wall at z = -depth / 2
  const above = piece(kit, kit.overhead, centre, dir, M);
  const wall = -depth / 2 + 0.016;
  const top = 0.925;
  /** Where along the counter a plan point falls. */
  const along = ([x, y]) => ({ n: x - centre[0], s: centre[0] - x, e: y - centre[1], w: centre[1] - y }[dir]) / plan.ppm;
  const sink = along(plan.sink);
  const hob = along(plan.hob);

  above.box(M.subway, width, 0.68, 0.006, 0, top, wall, 0);

  // sink: a raised steel rim round a shaded bowl reads as let into the stone
  p.box(M.basinSteel, 0.52, 0.004, 0.38, sink, top, 0.01, 0);
  for (const [w, d, dx, dz] of [[0.57, 0.025, 0, -0.19], [0.57, 0.025, 0, 0.19], [0.025, 0.38, -0.272, 0], [0.025, 0.38, 0.272, 0], [0.012, 0.38, 0.1, 0]]) {
    p.box(M.steel, w, 0.018, d, sink + dx, top, 0.01 + dz, 0.005);
  }
  p.can(M.black, 0.028, 0.028, 0.004, sink - 0.08, top + 0.004, 0.01);
  p.can(M.steel, 0.026, 0.03, 0.05, sink, top, -0.23);
  p.pipe(M.steel, [[sink, top, -0.23], [sink, top + 0.3, -0.23], [sink, top + 0.37, -0.17], [sink, top + 0.34, -0.08], [sink, top + 0.26, -0.065]], 0.015);
  p.box(M.steel, 0.07, 0.012, 0.016, sink + 0.05, top + 0.09, -0.23, 0.005);
  bottle(p, M.amber, M.black, sink + 0.22, top, -0.22, 0.14);

  // three-burner glass hob with its knobs and pan supports
  p.box(M.screen, 0.74, 0.018, 0.44, hob, top - 0.004, 0.01, 0.008);
  const burners = [[-0.23, 0.02, 0.085], [0.01, -0.09, 0.062], [0.23, 0.02, 0.085]];
  for (const [dx, dz, r] of burners) {
    p.can(M.steel, r * 0.75, r * 0.85, 0.014, hob + dx, top + 0.014, 0.01 + dz);
    p.can(M.brass, r * 0.42, r * 0.42, 0.016, hob + dx, top + 0.024, 0.01 + dz);
    const ring = p.ring(M.black, r, 0.006, hob + dx, top + 0.052, 0.01 + dz);
    ring.rotation.x = Math.PI / 2;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      p.box(M.black, 0.075, 0.012, 0.012, hob + dx + Math.cos(a) * r, top + 0.042, 0.01 + dz + Math.sin(a) * r, 0.002).rotation.y = -a;
    }
  }
  for (const dx of [-0.16, 0, 0.16]) p.can(M.steel, 0.022, 0.024, 0.024, hob + dx, top + 0.014, 0.19);
  // a lidded pot on the right-hand burner
  p.turned(M.steel, [[0, 0], [0.085, 0], [0.105, 0.02], [0.11, 0.11], [0.115, 0.115], [0, 0.115]], hob + 0.23, top + 0.058, 0.03);
  p.can(M.glass, 0.05, 0.11, 0.03, hob + 0.23, top + 0.173, 0.03);
  p.can(M.black, 0.02, 0.016, 0.025, hob + 0.23, top + 0.203, 0.03);
  for (const s of [-1, 1]) p.box(M.black, 0.035, 0.014, 0.04, hob + 0.23 + s * 0.128, top + 0.15, 0.03, 0.006);

  // chimney: a sloped steel canopy with a black glass lip
  const hood = above.add(new THREE.CylinderGeometry(0.2, 0.52, 0.2, 4, 1).rotateY(Math.PI / 4), M.steel, hob, 1.66, wall + 0.19);
  hood.scale.z = 0.66;
  above.box(M.screen, 0.74, 0.05, 0.5, hob, 1.51, wall + 0.25, 0.006);
  above.box(M.steel, 0.24, 0.62, 0.22, hob, 1.75, wall + 0.11, 0.004);
  for (const s of [-1, 1]) above.can(M.led, 0.03, 0.03, 0.004, hob + s * 0.22, 1.506, wall + 0.33);

  // Everything else goes wherever the counter is clear of the sink and hob.
  const taken = [[sink - 0.31, sink + 0.27], [hob - 0.39, hob + 0.39]];
  const place = (size, make) => {
    for (let x = -width / 2 + size / 2 + 0.03; x <= width / 2 - size / 2 - 0.03; x += 0.02) {
      if (taken.some(([a, b]) => x + size / 2 > a && x - size / 2 < b)) continue;
      taken.push([x - size / 2, x + size / 2]);
      make(x);
      return;
    }
  };
  // switch sockets on the tiles, clear of the hob
  for (const x of [-width * 0.38, sink + 0.42, width * 0.42]) {
    if (Math.abs(x - hob) < 0.5 || Math.abs(x) > width / 2 - 0.1) continue;
    above.box(M.white, 0.15, 0.085, 0.01, x, 1.2, wall + 0.008, 0.004);
    for (const dx of [-0.035, 0.035]) above.box(M.screen, 0.022, 0.028, 0.003, x + dx, 1.228, wall + 0.015, 0.002);
  }
  place(0.34, (x) => { // spice jars
    for (let k = 0; k < 4; k++) {
      const at = x - 0.12 + k * 0.08;
      const h = 0.1 + (k % 2) * 0.035;
      p.can(M[['chilli', 'turmeric', 'amber', 'lentil'][k]], 0.028, 0.028, h - 0.02, at, top + 0.004, -0.19);
      p.can(M.glass, 0.033, 0.033, h, at, top, -0.19);
      p.can(M.teak, 0.034, 0.034, 0.022, at, top + h, -0.19);
    }
  });
  place(0.3, (x) => { // chopping board against the tiles, and vegetables
    p.box(M.teak, 0.26, 0.34, 0.022, x, top, wall + 0.06, 0.01).rotation.x = -0.14;
    for (const [dx, dz, material, r] of [[-0.06, 0.06, M.chilli, 0.033], [0.02, 0.09, M.green, 0.036], [0.08, 0.04, M.turmeric, 0.03]]) p.add(new THREE.SphereGeometry(r, 16, 12), material, x + dx, top + r, dz);
  });
  place(0.14, (x) => { // utensils
    p.can(M.ceramic, 0.055, 0.048, 0.14, x, top, -0.18);
    for (let k = 0; k < 3; k++) {
      const stick = p.can(M.teak, 0.008, 0.008, 0.24, x + (k - 1) * 0.022, top + 0.08, -0.18);
      stick.rotation.z = (1 - k) * 0.16;
      p.add(new THREE.SphereGeometry(0.024, 12, 8), M.teak, x + (k - 1) * 0.058, top + 0.32, -0.18).scale.set(1, 1.5, 0.4);
    }
  });
  place(0.2, (x) => { // kettle
    p.turned(M.steel, [[0, 0], [0.075, 0], [0.08, 0.03], [0.062, 0.17], [0.045, 0.19], [0, 0.195]], x, top + 0.02, -0.12);
    p.can(M.black, 0.082, 0.085, 0.022, x, top, -0.12);
    p.can(M.black, 0.015, 0.02, 0.02, x, top + 0.215, -0.12);
    p.pipe(M.black, [[x + 0.055, top + 0.2, -0.12], [x + 0.12, top + 0.18, -0.12], [x + 0.115, top + 0.07, -0.12], [x + 0.07, top + 0.05, -0.12]], 0.012);
  });
  place(0.3, (x) => { // fruit bowl
    p.turned(M.teak, [[0, 0], [0.07, 0], [0.13, 0.065], [0.118, 0.065], [0.06, 0.016], [0, 0.014]], x, top, 0.02);
    for (const [dx, dz, material] of [[-0.05, 0, M.chilli], [0.045, -0.025, M.turmeric], [0.015, 0.05, M.turmeric], [0, -0.01, M.green]]) p.add(new THREE.SphereGeometry(0.038, 16, 12), material, x + dx, top + 0.055 + (dx ? 0 : 0.03), 0.02 + dz);
  });
  place(0.22, (x) => { // mixer grinder
    p.box(M.white, 0.19, 0.14, 0.19, x, top, -0.14, 0.04);
    p.disc(M.black, 0.022, x, top + 0.06, -0.038);
    p.can(M.black, 0.062, 0.07, 0.035, x, top + 0.14, -0.14);
    p.can(M.steel, 0.075, 0.058, 0.17, x, top + 0.175, -0.14);
    p.can(M.black, 0.078, 0.078, 0.022, x, top + 0.345, -0.14);
    p.pipe(M.black, [[x + 0.07, top + 0.32, -0.14], [x + 0.11, top + 0.3, -0.14], [x + 0.105, top + 0.22, -0.14], [x + 0.064, top + 0.2, -0.14]], 0.01);
  });
  place(0.5, (x) => { // microwave oven
    p.box(M.steel, 0.47, 0.27, 0.34, x, top + 0.012, -0.09, 0.012);
    p.box(M.screen, 0.32, 0.22, 0.006, x - 0.055, top + 0.038, 0.083, 0.004);
    p.box(M.black, 0.09, 0.23, 0.006, x + 0.175, top + 0.032, 0.083, 0.003);
    p.box(M.led, 0.055, 0.018, 0.002, x + 0.175, top + 0.215, 0.087, 0);
    p.box(M.steel, 0.012, 0.19, 0.022, x + 0.115, top + 0.052, 0.095, 0.004);
  });
}

/** Two-door refrigerator with bar handles and a water dispenser. */
export function fridge(kit, [rect, dir], M) {
  const [x1, y1, x2, y2] = rect;
  const upright = dir === 'e' || dir === 'w';
  const w = Math.min((upright ? y2 - y1 : x2 - x1) / kit.ppm, 0.75);
  const d = Math.min((upright ? x2 - x1 : y2 - y1) / kit.ppm, 0.65);
  const p = piece(kit, kit.items, [(x1 + x2) / 2, (y1 + y2) / 2], dir, M);
  p.box(M.black, w - 0.06, 0.05, d - 0.08, 0, 0, 0, 0);
  p.box(M.steel, w, 0.6, d, 0, 0.05, 0, 0.012);
  p.box(M.black, w - 0.01, 0.012, d - 0.02, 0, 0.65, 0, 0);
  p.box(M.steel, w, 1.14, d, 0, 0.662, 0, 0.012);
  for (const [y, h] of [[0.2, 0.36], [0.84, 0.62]]) {
    p.box(M.black, 0.022, h, 0.022, -w / 2 + 0.09, y, d / 2 + 0.035, 0.009);
    for (const at of [y + 0.02, y + h - 0.04]) p.box(M.black, 0.02, 0.02, 0.035, -w / 2 + 0.09, at, d / 2 + 0.015, 0.004);
  }
  p.box(M.screen, 0.17, 0.26, 0.006, 0.1, 1.12, d / 2, 0.012);
  p.box(M.led, 0.07, 0.012, 0.004, 0.1, 1.34, d / 2 + 0.004, 0);
}
