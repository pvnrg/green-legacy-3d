// The two entrance gates and the three entrance foyers. Positions are read off the brochure's ground
// floor plan (same plan pixels as units.js); the look follows the two pictures on its page 8.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { site } from './units.js';
import { drawn, lit, std } from './indoor.js';
import { coreBuilder } from './core.js';

const px = 1 / 14.8; // one plan pixel in metres

/** Returns the indoor materials, so they can be turned up when the daylight goes. */
export function buildEntrance({ b, origin, block, group, green }) {
  const marble = drawn(1024, 512, (ctx) => {
    ctx.fillStyle = '#251f1d';
    ctx.fillRect(0, 0, 1024, 512);
    let seed = 11;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
      let x = r() * 1024, y = r() * 512, angle = r() * 6.28;
      ctx.strokeStyle = `rgba(215, 200, 180, ${0.08 + r() * 0.22})`;
      ctx.lineWidth = 0.4 + r() * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 9; k++) {
        angle += (r() - 0.5) * 1.4;
        x += Math.cos(angle) * 22;
        y += Math.sin(angle) * 22;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 1024; x += 205) ctx.strokeRect(x, 0, 205, 512);
    ctx.strokeRect(0, 256, 1024, 1);
  });
  const nameArt = drawn(1024, 512, (ctx) => {
    ctx.strokeStyle = ctx.fillStyle = '#e2c288';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.roundRect(60, 110, 190, 290, 95);
    ctx.stroke();
    for (const x of [100, 135, 170]) { // the reeds in the developer's mark
      ctx.beginPath();
      ctx.moveTo(x, 135);
      ctx.lineTo(x, 260);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(70, 270);
    ctx.quadraticCurveTo(170, 270, 175, 395);
    ctx.moveTo(170, 230);
    ctx.quadraticCurveTo(170, 135, 245, 130);
    ctx.quadraticCurveTo(245, 225, 170, 230);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(205, 300, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '800 170px system-ui, sans-serif';
    ctx.fillText('GREEN', 300, 250);
    ctx.font = '500 160px Georgia, serif';
    ctx.fillText('LEGACY', 300, 390);
    ctx.font = '500 36px system-ui, sans-serif';
    ctx.fillText('GRACE  |  GREEN  |  GROWTH', 305, 455);
  });
  const wallArt = drawn(256, 192, (ctx) => {
    ctx.fillStyle = '#efe6dc';
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = '#c9a48c';
    for (let y = 96; y < 192; y += 10) ctx.fillRect(0, y, 256, 4);
  });

  const M = {
    slat: std('#211e1d', 0.6), slatEdge: std('#383331', 0.6), granite: std('#2c2b2b', 0.35),
    cabin: std('#c9b29b'), roof: std('#8a5f43', 0.6), warm: std('#ffd9a0', 0.4, { emissive: '#ffbd70', emissiveIntensity: 0.7 }),
    metal: std('#d7d9dc', 0.25, { metalness: 0.8 }), black: std('#141414', 0.4, { metalness: 0.4 }),
    paveA: std('#66625f', 0.9), paveB: std('#4a4644', 0.9), paveLight: std('#d5d2cc', 0.9),
    flower: std('#f4f1e6', 0.8),
    glass: std('#a9c0c8', 0.05, { metalness: 0.4, transparent: true, opacity: 0.22, depthWrite: false }),
    floor: lit('#d2c0b2', 0.1, 0.24, { map: marble, envMapIntensity: 0.08 }), ceiling: lit('#ece9e3', 0.9, 0.3), wall: lit('#dcd7cf', 0.5, 0.2),
    groove: lit('#aca69d', 0.6, 0.25), stone: lit('#c6beb1', 0.3, 0.2), walnut: lit('#8a5535', 0.45, 0.3),
    bronze: lit('#c29a6e', 0.22, 0.36, { metalness: 0.55 }), sofa: lit('#b9ab9b', 0.95, 0.28), sofaShade: lit('#a8998a', 0.95, 0.28),
    frame: lit('#34302d', 0.5, 0.1), art: lit('#ffffff', 0.7, 0.4, { map: wallArt }), pot: lit('#2f3a33', 0.6, 0.2),
    table: lit('#3c332e', 0.25, 0.2), paper: lit('#f2eee6', 0.8, 0.35), leaf: lit('#4f7a37', 0.8, 0.22),
    cove: std('#fff4de', 0.4, { emissive: '#ffe4b4', emissiveIntensity: 1.6 }), track: std('#161616', 0.4),
  };

  const add = (geometry, material, x, y, z, rotY = 0, rotZ = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, rotY, rotZ, 'YXZ');
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const names = []; // the lettering is lit brighter after dusk
  const nameLit = (map) => {
    const material = std('#ffffff', 0.4, { map, transparent: true, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 });
    material.userData.glow = 0.3;
    names.push(material);
    return material;
  };
  const panel = (texture, w, h, x, y, z, rotY) => add(new THREE.PlaneGeometry(w, h),
    nameLit(texture), x, y, z, rotY);
  /** Box of w x h x d metres, foot at height y, centred on a plan pixel. */
  const box = (x, z, y, w, h, d, material) => {
    const [mx, mz] = site(x, z);
    b.add(origin, mx, y, mz, w, h, d, material);
  };

  // ---------- gates ----------
  /** Dark slatted name wall, splaying out from the gate towards the road. */
  const nameWall = (from, to, faceOut) => {
    const [ax, az] = site(...from);
    const [bx, bz] = site(...to);
    const length = Math.hypot(bx - ax, bz - az);
    const turn = Math.atan2(-(bz - az), bx - ax);
    const [cx, cz] = [(ax + bx) / 2, (az + bz) / 2];
    add(new THREE.BoxGeometry(length, 3, 0.2), M.slat, cx, 1.5, cz, turn);
    const normal = [Math.sin(turn) * faceOut, Math.cos(turn) * faceOut];
    for (let d = -length / 2 + 0.15; d < length / 2; d += 0.42) {
      add(new THREE.BoxGeometry(0.14, 3.08, 0.07), M.slatEdge,
        cx + Math.cos(turn) * d + normal[0] * 0.12, 1.54, cz - Math.sin(turn) * d + normal[1] * 0.12, turn);
    }
    panel(nameArt, 4.6, 2.3, cx + normal[0] * 0.17, 1.65, cz + normal[1] * 0.17, faceOut > 0 ? turn : turn + Math.PI);
  };
  /** Security cabin with lit windows under a timber-edged flat roof. */
  const cabin = (x1, z1, x2, z2) => {
    block([x1, z1, x2, z2], 0.15, 0.95, M.cabin);
    block([x1 + 1, z1 + 1, x2 - 1, z2 - 1], 1.1, 1.45, M.warm);
    for (const x of [x1, (x1 + x2) / 2, x2]) for (const z of [z1, z2]) box(x, z, 1.1, 0.09, 1.45, 0.09, M.black);
    for (const z of [(z1 + z2) / 2]) for (const x of [x1, x2]) box(x, z, 1.1, 0.09, 1.45, 0.09, M.black);
    block([x1, z1, x2, z2], 2.55, 0.25, M.cabin);
    block([x1 - 5, z1 - 1, x2 + 5, z2 + 5], 2.8, 0.14, M.roof);
  };
  const flowerBed = (x1, z1, x2, z2) => {
    block([x1, z1, x2, z2], 0.1, 0.75, M.granite);
    const along = x2 - x1 > z2 - z1;
    for (let k = 4; k < Math.max(x2 - x1, z2 - z1) - 2; k += 7) {
      const [x, z] = [along ? x1 + k : (x1 + x2) / 2, along ? (z1 + z2) / 2 : z1 + k];
      green.shrub(...site(x, z), 0.5, 0.7);
      for (const dx of [-2, 2]) box(x + dx, z, 1.3, 0.08, 0.28, 0.08, M.flower);
    }
  };
  /** Boom barrier with its arm raised. */
  const barrier = (x, z, towards) => {
    const [mx, mz] = site(x, z);
    add(new THREE.BoxGeometry(0.35, 1.1, 0.35), M.black, mx, 0.7, mz);
    const lift = 0.62;
    const reach = 3.4;
    const [ux, uz] = towards;
    add(new THREE.BoxGeometry(reach, 0.1, 0.08), M.metal, mx + ux * Math.cos(lift) * reach / 2, 1.2 + Math.sin(lift) * reach / 2,
      mz + uz * Math.cos(lift) * reach / 2, Math.atan2(-uz, ux), lift);
  };

  // North gate, off the west road: name wall on the left, cabin beyond, shop 1 on the right.
  block([119, 148, 212, 237], 0.14, 0.03, M.paveA);
  for (let x = 122; x < 212; x += 5) block([x, 156, x + 1.4, 229], 0.171, 0.01, M.paveB);
  block([212, 170, 436, 236], 0.14, 0.03, M.paveLight);
  for (let x = 220; x < 430; x += 26) block([x, 170, x + 13, 236], 0.171, 0.008, M.paveA);
  nameWall([122, 148], [212, 162], 1);
  cabin(232, 149, 268, 169);
  for (const x of [307, 348]) box(x, 170, 0.15, 0.12, 2.65, 0.12, M.black); // drop-off canopy
  block([268, 148, 356, 176], 2.8, 0.12, M.roof);
  for (let x = 213; x < 230; x += 3) box(x, 157, 0.15, 0.06, 1.5, 0.06, M.black); // visitor gate
  block([212, 156, 230, 158], 1.4, 0.1, M.black);
  barrier(216, 172, [0, 1]);
  for (let x = 214; x < 262; x += 3) box(x, 236, 0.15, 0.06, 1.7, 0.06, M.black); // main gate, swung open
  block([212, 235, 262, 237], 1.75, 0.09, M.black);
  flowerBed(142, 230, 210, 240);

  // South-east gate, off the south road, mirrored: name wall on the east side.
  block([1054, 857, 1119, 950], 0.14, 0.03, M.paveA);
  for (let z = 862; z < 950; z += 5) block([1062, z, 1112, z + 1.4], 0.171, 0.01, M.paveB);
  block([1054, 738, 1119, 857], 0.14, 0.03, M.paveLight);
  for (let z = 745; z < 850; z += 26) block([1054, z, 1119, z + 13], 0.171, 0.008, M.paveA);
  nameWall([1124, 857], [1143, 945], -1);
  cabin(1121, 804, 1142, 838);
  barrier(1117, 853, [-1, 0]);
  for (let z = 812; z < 856; z += 3) box(1056, z, 0.15, 0.06, 1.7, 0.06, M.black);
  block([1055, 810, 1057, 857], 1.75, 0.09, M.black);
  flowerBed(1042, 888, 1052, 946);

  // ---------- entrance foyers ----------
  /** Upholstery with its edges rounded off. */
  const soft = (w, h, d) => new RoundedBoxGeometry(w, h, d, 3, Math.min(0.07, w / 2.4, h / 2.4, d / 2.4));
  const core = coreBuilder({ group, block, M });
  /** west..east x south wall in plan pixels; entry 'e' or 'w' is the end with the doors. */
  const foyer = ([x1, z1, x2, z2], entry) => {
    const east = entry === 'e';
    const X = (d) => (east ? x1 + d : x2 - d); // d: plan pixels in from the closed end
    const [ax, az] = site(x1, z1);
    const [bx, bz] = site(x2, z2);
    const [w, d] = [bx - ax, bz - az];
    const [cx, cz] = [(ax + bx) / 2, (az + bz) / 2];
    const base = 0.45;
    const top = 3.75;
    add(new THREE.BoxGeometry(w, base - 0.1, d), M.floor, cx, (base + 0.1) / 2, cz);
    add(new THREE.BoxGeometry(w, 0.3, d), M.ceiling, cx, top + 0.15, cz);
    block([x1, z1, x2, z2], top + 0.3, 0.55, M.granite);
    block([X(0) - 2, z1, X(0) + 2, z2], base, top - base, M.wall);
    block([501, z1 - 2, x2, z1], base, top - base, M.wall); // north; open to the stairs at the closed end
    block([x1, z2, x2, z2 + 2], base, top - base, core.marble); // south, the lift wall
    for (let k = 14; k < w / px - 8; k += 17) {
      if (X(k) > 503) box(X(k), z1 + 0.3, base, 0.02, top - base - 0.35, 0.02, M.groove);
    }
    // skirting and moulded panels along the long wall, between the pictures
    const [wx, wz] = site((Math.max(501, x1) + x2) / 2, z1 + 0.5);
    const long = (x2 - Math.max(501, x1)) * px - 0.3;
    add(new THREE.BoxGeometry(long, 0.12, 0.03), M.walnut, wx, base + 0.06, wz);
    add(new THREE.BoxGeometry(long, 0.025, 0.035), M.frame, wx, base + 1.02, wz);
    const count = Math.floor(long / 0.9);
    for (let i = 0; i < count; i++) {
      const at = wx - long / 2 + ((i + 0.5) * long) / count;
      const [pw, ph] = [long / count - 0.18, 0.68];
      for (const s of [-1, 1]) {
        add(new THREE.BoxGeometry(pw, 0.022, 0.02), M.walnut, at, base + 0.56 + (s * ph) / 2, wz);
        add(new THREE.BoxGeometry(0.022, ph, 0.02), M.walnut, at + (s * pw) / 2, base + 0.56, wz);
      }
    }
    box((x1 + x2) / 2, z1 + 2.5, top - 0.22, w - 0.4, 0.04, 0.06, M.cove);
    box((x1 + x2) / 2, z1 + 1.5, top - 0.18, w - 0.4, 0.18, 0.12, M.ceiling);
    for (const z of [z1 + 22, z1 + 43]) {
      box((x1 + x2) / 2, z, top - 0.02, w * 0.7, 0.02, 0.09, M.track);
      for (let k = 40; k < w / px - 30; k += 22) box(X(k), z, top - 0.04, 0.09, 0.02, 0.09, M.cove);
    }
    // The two lifts where the plan has them, at the stair end, then a timber fin.
    for (const at of [16, 49]) core.lift(X(at), z2 - 0.2, Math.PI);
    box(X(93), z2 - 4, base, 0.55, top - base, 0.4, M.walnut);
    // The closed end: a framed panel.
    const [ex] = site(X(2.6), z1);
    add(new THREE.BoxGeometry(0.05, 1.5, 2.1), M.walnut, ex, base + 1.85, cz + 0.6);
    add(new THREE.PlaneGeometry(2, 1.4), M.art, ex + (east ? 0.04 : -0.04), base + 1.85, cz + 0.6, east ? Math.PI / 2 : -Math.PI / 2);
    // Art frame and two sofas with their tables along the north wall.
    const art = (at, width) => {
      const [mx, mz] = site(X(at), z1 + 0.5);
      add(new THREE.BoxGeometry(width + 0.08, 1.38, 0.05), M.walnut, mx, base + 2.05, mz);
      add(new THREE.PlaneGeometry(width, 1.3), M.art, mx, base + 2.05, mz + 0.04);
    };
    art(88, 1.7);
    box(X(106), z1 + 0.6, base + 1.4, 1.2, 1.3, 0.05, M.walnut);
    for (let k = 99; k < 115; k += 2) box(X(k), z1 + 1, base + 1.4, 0.05, 1.3, 0.04, M.frame);
    /** A three-seater with its back to a wall; face: the way it looks. */
    const sofa = (at, z, long, face) => {
      const across = face === 's';
      const size = (len, deep) => (across ? [len, deep] : [deep, len]);
      const [dx, dz] = across ? [0, 1] : [face === 'e' ? 1 : -1, 0];
      const put = (back, side, y, len, h, deep, material) => {
        const [wx, wz] = size(len, deep);
        const [mx, mz] = site(at, z);
        add(soft(wx, h, wz), material, mx + dx * back + (across ? side : 0), y + h / 2, mz + dz * back + (across ? 0 : side));
      };
      for (const s of [-1, 1]) for (const f of [-0.32, 0.32]) put(f, s * (long / 2 - 0.12), base, 0.06, 0.16, 0.06, M.walnut);
      put(0, 0, base + 0.16, long, 0.2, 0.85, M.sofaShade);
      put(-0.32, 0, base + 0.36, long - 0.3, 0.45, 0.2, M.sofa);
      for (let i = 0; i < 3; i++) put(0.1, (i - 1) * ((long - 0.3) / 3), base + 0.36, (long - 0.3) / 3 - 0.03, 0.14, 0.62, M.sofa);
      for (const s of [-1, 1]) put(0, s * (long / 2 - 0.07), base + 0.36, 0.14, 0.26, 0.85, M.sofaShade);
    };
    sofa(X(92), z1 + 7.5, 2.3, 's');
    sofa(X(134), z1 + 7.5, 2.3, 's');
    sofa(X(w / px - 9), z1 + 27, 2.1, east ? 'w' : 'e');
    for (const [at, z, h, r] of [[113, z1 + 20, 0.45, 0.4], [122, z1 + 24, 0.34, 0.34]]) {
      const [mx, mz] = site(X(at), z);
      add(new THREE.CylinderGeometry(r, r, 0.04, 28), M.table, mx, base + h, mz);
      add(new THREE.CylinderGeometry(0.03, 0.16, h, 10), M.table, mx, base + h / 2, mz);
      add(new THREE.BoxGeometry(0.28, 0.03, 0.2), M.paper, mx + 0.08, base + h + 0.04, mz, 0.4);
    }
    // Potted plant by the fin.
    const [mx, mz] = site(X(101), z2 - 5);
    add(new THREE.CylinderGeometry(0.2, 0.16, 0.45, 20), M.pot, mx, base + 0.22, mz);
    for (let i = 0; i < 40; i++) {
      const a = i * 2.4;
      const r = 0.05 + (i % 7) * 0.03;
      add(new THREE.SphereGeometry(0.09, 7, 5), M.leaf, mx + Math.cos(a) * r, base + 0.55 + (i % 11) * 0.035, mz + Math.sin(a) * r)
        .scale.set(1, 0.45, 1);
    }
    // Entry end: dark-framed glazing, a pair of doors towards the south side, steps outside.
    const end = X(w / px);
    const out = east ? 1 : -1;
    block([end - 0.4, z1, end + 0.4, z2], base, 2.7, M.glass);
    block([end - 1, z1, end + 1, z2], base + 2.7, top - base - 2.7, M.track);
    for (const z of [z1 + 1, z1 + 17, z1 + 34, z2 - 18, z2 - 1]) box(end, z, base, 0.09, 2.7, 0.09, M.track);
    for (const z of [z2 - 11, z2 - 7]) box(end - out * 1.2, z, base + 0.8, 0.04, 0.8, 0.04, M.metal);
    for (let k = 0; k < 3; k++) block([Math.min(end, end + out * (8 + k * 5)), z1, Math.max(end, end + out * (8 + k * 5)), z2], 0.1, 0.3 - k * 0.09, M.granite);
  };
  foyer([437, 377, 606, 444], 'e'); // Tower A
  core.stair(468.5, 376, Math.PI, 65, 68);

  // Tower B: lifts on the north wall, doors beside them, the stair to the east.
  core.lobby([437, 673, 536, 736], { walls: { w: [[673, 736]], n: [[437, 503]], s: [[437, 536]] }, doors: ['n', 503, 536], liftSide: 'n' });
  for (const px of [453, 486]) core.lift(px, 673.2, 0);
  core.stair(536, 705, Math.PI / 2, 64, 74);

  // Tower C: an entrance foyer to the north, lifts on the east wall, the stair to the west.
  core.lobby([818, 620, 952, 736], { walls: { n: [[818, 952]], s: [[818, 952]], w: [[662, 674]], e: [[620, 736]] }, doors: ['w', 620, 662], liftSide: 'e' });
  for (const pz of [690, 722]) core.lift(951.8, pz, -Math.PI / 2);
  core.stair(818, 705, -Math.PI / 2, 63, 73);

  /** Sofas and a low table for the two smaller lobbies. */
  const seat = (px, pz, turn) => {
    const [x, z] = site(px, pz);
    const g = new THREE.Group();
    g.position.set(x, 0.45, z);
    g.rotation.y = turn;
    group.add(g);
    for (const [w, h, d, y, dz, material] of [[2, 0.22, 0.82, 0.27, 0, M.sofaShade], [1.7, 0.14, 0.62, 0.45, 0.08, M.sofa], [2, 0.46, 0.2, 0.6, -0.31, M.sofa], [1.7, 0.16, 0.06, 0.08, 0.25, M.walnut]]) {
      const part = new THREE.Mesh(soft(w, h, d), material);
      part.position.set(0, y, dz);
      part.castShadow = part.receiveShadow = true;
      g.add(part);
    }
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.34, 24), M.table);
    table.position.set(0, 0.17, 1.1);
    g.add(table);
  };
  seat(468, 728, Math.PI);
  seat(880, 628, 0);
  seat(924, 628, 0);

  return [...names, ...Object.values(M), ...core.materials].filter((material) => material.userData.glow);
}
