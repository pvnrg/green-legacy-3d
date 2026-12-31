// The basement car park. The brochure gives no basement plan or picture: its ground floor plan only marks a
// ramp down on the east side. The layout here is a typical one of our own, to give an idea of the space. It
// is not the developer's design, and its bays are not a parking count.
import * as THREE from 'three';
import { site } from './units.js';
import { drawn, lit } from './indoor.js';
import { coreBuilder } from './core.js';

export const BASEMENT_Y = -30; // well below the site, so nothing above shows through
const FLOOR = 0.15;
const CEILING = 3.55;
const [X1, Z1, X2, Z2] = [150, 165, 1140, 915];
const LOBBIES = [[430, 430, 508, 501], [430, 640, 508, 738], [930, 660, 1000, 738]];

export function buildBasement({ traffic }) {
  const group = new THREE.Group();
  group.position.y = BASEMENT_Y;
  group.visible = false;
  const M = {
    floor: lit('#5d6265', 0.35, 0.22), aisle: lit('#4a4e51', 0.4, 0.2), line: lit('#e8e6df', 0.6, 0.45), yellow: lit('#e6b422', 0.6, 0.4),
    black: lit('#242526', 0.6, 0.15), wall: lit('#cfccc4', 0.9, 0.24), band: lit('#3f6e55', 0.7, 0.3), column: lit('#d8d5cd', 0.85, 0.24),
    slab: lit('#a9a7a1', 0.95, 0.2), tube: lit('#f4f8ff', 0.4, 1.6), pipe: lit('#b23a30', 0.5, 0.3), day: lit('#fff6e2', 0.9, 1.1),
    ramp: lit('#6b6764', 0.8, 0.22),
    // What the lift doors are made of.
    frame: lit('#34302d', 0.5, 0.1), bronze: lit('#c29a6e', 0.22, 0.36, { metalness: 0.55 }), track: lit('#161616', 0.4, 0.05),
    cove: lit('#fff4de', 0.4, 1.4),
  };
  const add = (geometry, material, x, y, z) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  /** A box over a plan-pixel rectangle, its foot at height y. */
  const block = ([x1, z1, x2, z2], y, h, material) => {
    const [ax, az] = site(x1, z1);
    const [bx, bz] = site(x2, z2);
    return add(new THREE.BoxGeometry(bx - ax, h, bz - az), material, (ax + bx) / 2, y + h / 2, (az + bz) / 2);
  };
  const sign = (text, px, pz, y, turn, width = 1.6) => {
    const map = drawn(512, 128, (ctx) => {
      ctx.fillStyle = '#20503a';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 70px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(text, 256, 90);
    });
    const [x, z] = site(px, pz);
    add(new THREE.PlaneGeometry(width, width / 4), lit('#ffffff', 0.6, 0.8, { map, side: THREE.DoubleSide }), x, y, z).rotation.y = turn;
  };

  // Shell.
  block([X1, Z1, X2, Z2], FLOOR - 0.2, 0.2, M.floor);
  block([X1, Z1, X2, Z2], CEILING, 0.3, M.slab);
  for (const rect of [[X1 - 3, Z1, X1, Z2], [X2, Z1, X2 + 3, Z2], [X1, Z1 - 3, X2, Z1], [X1, Z2, X2, Z2 + 3]]) {
    block(rect, FLOOR, CEILING - FLOOR, M.wall);
    block([rect[0] - 0.4, rect[1] - 0.4, rect[2] + 0.4, rect[3] + 0.4], 1.1, 0.3, M.band);
  }
  for (const z of [308, 546, 782]) {
    block([X1 + 10, z - 38, 1030, z + 38], FLOOR, 0.004, M.aisle);
    for (let px = 210; px < 1010; px += 42) block([px, z - 1, px + 20, z + 1], FLOOR + 0.005, 0.004, M.yellow);
    for (let px = 230; px < 1000; px += 120) block([px, z - 3, px + 48, z + 3], CEILING - 0.09, 0.06, M.tube);
    block([X1, z + 22, 1030, z + 24], CEILING - 0.3, 0.09, M.pipe);
  }

  // Columns every six metres or so, with beams across and warning stripes at bumper height.
  const inLobby = (x, z, grow = 0) => LOBBIES.some(([a, c, b, d]) => x > a - grow && x < b + grow && z > c - grow && z < d + grow);
  for (let px = 195; px <= 1030; px += 120) {
    block([px - 3, Z1, px + 3, Z2], CEILING - 0.35, 0.35, M.slab);
    for (const pz of [264, 353, 501, 590, 738, 827]) {
      if (inLobby(px, pz)) continue;
      block([px - 3.5, pz - 3.5, px + 3.5, pz + 3.5], FLOOR, CEILING - FLOOR, M.column);
      for (let k = 0; k < 6; k++) block([px - 3.7, pz - 3.7, px + 3.7, pz + 3.7], FLOOR + 0.3 + k * 0.16, 0.16, k % 2 ? M.black : M.yellow);
    }
  }

  // Bays of 2.5 x 5 m, three between columns, with a wheel stop and, in most, a car.
  const cars = traffic(group);
  let n = 29;
  const chance = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const [z1, z2, head] of [[190, 264, 'n'], [353, 427, 's'], [427, 501, 'n'], [590, 664, 's'], [664, 738, 'n'], [827, 901, 's']]) {
    for (let col = 195; col < 1000; col += 120) {
      for (let i = 0; i < 3; i++) {
        const x1 = col + 4 + i * 37.3;
        const x2 = x1 + 37.3;
        const mid = (x1 + x2) / 2;
        if (inLobby(x1, z1 + 5, 4) || inLobby(x2, z2 - 5, 4)) continue;
        for (const x of [x1, x2]) block([x - 0.7, z1, x + 0.7, z2], FLOOR + 0.005, 0.004, M.line);
        const stop = head === 'n' ? z1 + 9 : z2 - 9;
        block([mid - 11, stop - 2, mid + 11, stop + 2], FLOOR, 0.11, M.yellow);
        if (chance() < 0.55) cars.car(...site(mid, (z1 + z2) / 2), head === 'n' ? Math.PI : 0);
      }
    }
  }
  cars.build();

  // Lift lobbies under each tower, doors facing the aisle to their south.
  const lifts = new THREE.Group();
  lifts.position.y = FLOOR - 0.45;
  group.add(lifts);
  const core = coreBuilder({ group: lifts, block, M });
  LOBBIES.forEach(([x1, z1, x2, z2], i) => {
    block([x1, z1, x2, z2], FLOOR, CEILING - FLOOR, M.wall);
    block([x1 - 1, z2 - 1, x2 + 1, z2 + 1], 3.15, 0.4, M.band);
    for (const px of [x1 + 19, x1 + 52]) core.lift(px, z2 + 0.4, 0);
    sign(`TOWER ${'ABC'[i]}  LIFT`, (x1 + x2) / 2, z2 + 2, 3.33, 0, 2.6);
  });

  // The ramp climbs southwards along the east wall to daylight, as the ground floor plan has it.
  const [rx1, bottom] = site(1052, 190);
  const [rx2, top] = site(1132, 420);
  const length = Math.hypot(top - bottom, CEILING - FLOOR);
  const slope = Math.atan2(CEILING - FLOOR, top - bottom);
  const ramp = add(new THREE.BoxGeometry(rx2 - rx1, 0.16, length), M.ramp, (rx1 + rx2) / 2, (CEILING + FLOOR) / 2 - 0.08, (bottom + top) / 2);
  ramp.rotation.x = -slope;
  for (let k = 0.6; k < length - 0.4; k += 0.55) {
    const rib = add(new THREE.BoxGeometry(rx2 - rx1 - 0.3, 0.03, 0.07), M.black, (rx1 + rx2) / 2,
      FLOOR + Math.sin(slope) * k + 0.01, bottom + Math.cos(slope) * k);
    rib.rotation.x = -slope;
  }
  for (const x of [1049, 1135]) {
    const [wx] = site(x, 0);
    add(new THREE.BoxGeometry(0.14, 0.14, length), M.yellow, wx, (CEILING + FLOOR) / 2 + 0.55, (bottom + top) / 2).rotation.x = -slope;
  }
  block([1049, 420, 1135, 424], 1.6, CEILING - 1.6, M.day); // the opening at the top
  sign('EXIT  ▲', 1040, 205, 2.7, -Math.PI / 2, 2);
  sign('EXIT  ▶', 1010, 546, 2.9, -Math.PI / 2);
  sign('PARKING  B1', 420, 546, 2.9, -Math.PI / 2, 2.4);
  return group;
}
