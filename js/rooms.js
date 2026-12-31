// The games room and gym inside the club house, laid out from the brochure's floor plans and styled on
// the two pictures on its page 21. Positions are in the same plan pixels as units.js.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { site } from './units.js';
import { drawn, lit, std } from './indoor.js';

const px = 1 / 14.8; // one plan pixel in metres

/** Returns the indoor materials, so they can be turned up when the daylight goes. */
export function buildRooms({ b, origin, block, group }) {
  const chevron = drawn(512, 512, (ctx) => {
    let seed = 5;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let column = 0; column < 4; column++) {
      for (let y = -128; y < 640; y += 32) {
        const x = column * 128;
        const lean = column % 2 ? -64 : 64;
        ctx.fillStyle = `hsl(24, ${38 + r() * 12}%, ${22 + r() * 14}%)`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 128, y + lean);
        ctx.lineTo(x + 128, y + lean + 31);
        ctx.lineTo(x, y + 31);
        ctx.fill();
      }
    }
  }, [3, 3]);
  const planks = drawn(1024, 1024, (ctx) => {
    let seed = 9;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < 1024; y += 40) {
      for (let x = -r() * 300; x < 1024;) {
        const length = 200 + r() * 260;
        ctx.fillStyle = `hsl(22, ${22 + r() * 10}%, ${28 + r() * 16}%)`;
        ctx.fillRect(x, y, length - 2, 38);
        x += length;
      }
    }
  }, [2, 2]);
  const card = (suit, colour) => drawn(160, 208, (ctx) => {
    ctx.fillStyle = '#c9b294';
    ctx.fillRect(0, 0, 160, 208);
    ctx.fillStyle = colour;
    ctx.font = '150px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(suit, 80, 108);
  });
  const print = (kind) => drawn(200, 270, (ctx) => {
    ctx.fillStyle = '#f2f0ec';
    ctx.fillRect(0, 0, 200, 270);
    ctx.fillStyle = ctx.strokeStyle = '#222';
    if (kind === 'words') {
      ctx.font = '800 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ['GAME', 'ON', 'PLAY', 'NICE'].forEach((word, i) => ctx.fillText(word, 100, 70 + i * 48));
      return;
    }
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) if ((row + col) % 2) ctx.fillRect(10 + col * 30, 180 + row * 20, 30, 20);
    }
    ctx.font = '150px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(kind === 'king' ? '♚' : '♞', 100, 185);
  });
  const dartboard = drawn(256, 256, (ctx) => {
    ctx.translate(128, 128);
    const ring = (radius, a, c) => {
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = i % 2 ? a : c;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, (i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2);
        ctx.fill();
      }
    };
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(0, 0, 127, 0, Math.PI * 2);
    ctx.fill();
    ring(104, '#b3262b', '#1f7a45');
    ring(94, '#141414', '#e8dfc6');
    ring(62, '#b3262b', '#1f7a45');
    ring(54, '#141414', '#e8dfc6');
    ring(14, '#1f7a45', '#1f7a45');
    ring(6, '#b3262b', '#b3262b');
  });

  const picture = (map) => lit('#ffffff', 0.7, 0.35, { map });
  const M = {
    wall: lit('#cdbba4', 0.8, 0.22), mould: lit('#b5a187', 0.6, 0.18), ceiling: lit('#e8e4dc', 0.9, 0.3),
    chevron: lit('#ffffff', 0.3, 0.2, { map: chevron, envMapIntensity: 0.15 }), rug: lit('#8d8377', 1, 0.18),
    walnut: lit('#6b3f26', 0.3, 0.2), cloth: lit('#cfc0a6', 0.95, 0.22), net: lit('#f4f1ea', 0.9, 0.3),
    black: lit('#191817', 0.45, 0.08), frame: lit('#5a3d2a', 0.5, 0.15), darts: lit('#ffffff', 0.7, 0.35, { map: dartboard }),
    planks: lit('#ffffff', 0.35, 0.2, { map: planks, envMapIntensity: 0.15 }), night: lit('#201f1e', 0.9, 0.06),
    slatA: lit('#4a3c30', 0.6, 0.2), slatB: lit('#6e5a47', 0.6, 0.2), backing: lit('#232020', 0.8, 0.08),
    machine: lit('#2b2d30', 0.4, 0.12, { metalness: 0.4 }), belt: lit('#151516', 0.85, 0.08), steel: lit('#a8abb0', 0.3, 0.18, { metalness: 0.7 }),
    ball: lit('#e9e9e6', 0.35, 0.3), greyBall: lit('#8e9093', 0.4, 0.2),
    glass: std('#a9c0c8', 0.05, { metalness: 0.4, transparent: true, opacity: 0.12, depthWrite: false }),
    glow: std('#fff2d8', 0.4, { emissive: '#ffd9a0', emissiveIntensity: 1.4 }),
    cove: std('#ffb45c', 0.4, { emissive: '#ff9a35', emissiveIntensity: 1.5 }),
  };

  const add = (geometry, material, x, y, z, rotY = 0, rotX = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rotX, rotY, 0, 'YXZ');
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** A box w x h x d metres, turned by rotY and tipped by rotX, with its centre at (x, y, z) in metres. */
  const solid = (x, y, z, w, h, d, material, rotY = 0, rotX = 0) => add(new THREE.BoxGeometry(w, h, d), material, x, y, z, rotY, rotX);
  const rod = (x, y, z, radius, length, material, rotY = 0, rotX = 0) =>
    add(new THREE.CylinderGeometry(radius, radius, length, 12), material, x, y, z, rotY, rotX);
  /** Box standing on height y, centred on a plan pixel. */
  const box = (x, z, y, w, h, d, material) => {
    const [mx, mz] = site(x, z);
    b.add(origin, mx, y, mz, w, h, d, material);
  };

  // ---------- games room: ground floor, looking east with the garden glazing on the right ----------
  {
    const floor = 0.45;
    const top = 3.36;
    block([780, 192, 864, 261], floor, 0.01, M.chevron);
    block([780, 192, 864, 261], top, 0.14, M.ceiling);
    block([780, 192, 864, 192.6], floor, top - floor, M.wall); // north
    block([863.4, 192.6, 864, 261], floor, top - floor, M.wall); // east
    block([780, 192.6, 780.6, 261], floor, top - floor, M.wall); // west
    /** Raised moulding round a panel on the north or east wall, centred at plan pixel (x, z). */
    const moulding = (x, z, along, width) => {
      const [w, d] = along === 'x' ? [width, 0.025] : [0.025, width];
      for (const y of [floor + 0.28, top - 0.3]) box(x, z, y, w, 0.04, d, M.mould);
      for (const s of [-1, 1]) {
        const off = (s * width) / 2 / px;
        box(along === 'x' ? x + off : x, along === 'x' ? z : z + off, floor + 0.28, 0.04, top - floor - 0.54, 0.04, M.mould);
      }
    };
    for (const x of [793, 814, 835, 854]) moulding(x, 192.9, 'x', x === 854 ? 0.9 : 1.2);
    for (const z of [205, 227, 249]) moulding(863.1, z, 'z', z === 227 ? 1.6 : 1.1);
    /** Framed picture hung on the north (facing south) or east (facing west) wall. */
    const hang = (x, z, y, w, h, map, wall) => {
      const [mx, mz] = site(x, z);
      const turn = wall === 'north' ? 0 : -Math.PI / 2;
      const [nx, nz] = wall === 'north' ? [0, 1] : [-1, 0];
      solid(mx, y, mz, w + 0.08, h + 0.08, 0.04, M.frame, turn);
      add(new THREE.PlaneGeometry(w, h), picture(map), mx + nx * 0.025, y, mz + nz * 0.025, turn);
    };
    hang(805, 193.4, 2.3, 0.45, 0.58, card('♠', '#111'), 'north');
    hang(805, 193.4, 1.6, 0.45, 0.58, card('♥', '#b3262b'), 'north');
    hang(826, 193.4, 2.3, 0.4, 0.52, card('♦', '#b3262b'), 'north');
    hang(826, 193.4, 1.65, 0.4, 0.52, card('♣', '#111'), 'north');
    const [bx, bz] = site(848, 193.6);
    add(new THREE.CircleGeometry(0.33, 40), M.darts, bx, 2.0, bz);
    hang(862.8, 204, 2.35, 0.55, 0.72, print('king'), 'east');
    hang(862.8, 204, 1.5, 0.55, 0.72, print('words'), 'east');
    hang(862.8, 250, 2.35, 0.55, 0.72, print('knight'), 'east');
    hang(862.8, 250, 1.5, 0.55, 0.72, print('king'), 'east');
    const COLOURS = ['#e6b422', '#2456a8', '#b3262b', '#6b2f7a', '#e06a1f', '#1f7a45', '#7a2a1f', '#161616'].map((c) => lit(c, 0.2, 0.25));
    for (const z of [218, 236]) { // cue racks with their balls
      const [mx, mz] = site(862.9, z);
      solid(mx, 1.75, mz, 0.05, 1.05, 0.55, M.black);
      for (const s of [-0.36, -0.31, 0.31, 0.36]) rod(mx - 0.05, 1.8, mz + s, 0.012, 1.4, M.walnut);
      for (let i = 0; i < 15; i++) add(new THREE.SphereGeometry(0.03, 10, 8), COLOURS[i % 8], mx - 0.06, 1.4 + Math.floor(i / 3) * 0.09, mz + ((i % 3) - 1) * 0.09);
    }
    // Pool table, long side running away from the viewer.
    const [tx, tz] = site(824, 227);
    solid(tx, floor + 0.016, tz, 3.4, 0.012, 2.2, M.rug);
    solid(tx, floor + 0.74, tz, 2.4, 0.18, 1.34, M.walnut);
    solid(tx, floor + 0.836, tz, 2.2, 0.012, 1.14, M.cloth);
    for (const s of [-1, 1]) {
      solid(tx, floor + 0.87, tz + s * 0.62, 2.4, 0.07, 0.1, M.walnut);
      solid(tx, floor + 0.87, tz + s * 0.55, 2.2, 0.05, 0.05, M.cloth);
      solid(tx + s * 1.15, floor + 0.87, tz, 0.1, 0.07, 1.34, M.walnut);
      solid(tx + s * 1.08, floor + 0.87, tz, 0.05, 0.05, 1.14, M.cloth);
    }
    const leg = [[0.06, 0], [0.11, 0.03], [0.07, 0.1], [0.1, 0.2], [0.13, 0.36], [0.09, 0.46], [0.12, 0.54], [0.085, 0.58], [0.11, 0.66]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    for (const dx of [-0.92, 0.92]) {
      for (const dz of [-0.45, 0.45]) add(new THREE.LatheGeometry(leg, 20), M.walnut, tx + dx, floor, tz + dz);
    }
    for (const dx of [-1.17, 0, 1.17]) {
      for (const dz of [-0.64, 0.64]) add(new THREE.ConeGeometry(0.075, 0.24, 10, 3, true), M.net, tx + dx, floor + 0.7, tz + dz, 0, Math.PI);
    }
    let n = 0;
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i <= row; i++, n++) add(new THREE.SphereGeometry(0.029, 12, 10), COLOURS[n % 8], tx + 0.3 + row * 0.052, floor + 0.87, tz + (i - row / 2) * 0.06);
    }
    add(new THREE.SphereGeometry(0.029, 12, 10), M.ball, tx - 0.55, floor + 0.87, tz);
    for (const s of [-1, 1]) rod(tx - 0.1, floor + 0.86, tz + s * 0.34, 0.012, 1.35, s < 0 ? M.net : M.walnut, s * 0.16, Math.PI / 2);
    for (const dx of [-0.75, 0, 0.75]) { // three saucer pendants
      rod(tx + dx, (top + 2.45) / 2, tz, 0.006, top - 2.45, M.black);
      add(new THREE.CylinderGeometry(0.05, 0.33, 0.07, 32), M.ceiling, tx + dx, 2.45, tz);
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.008, 32), M.glow, tx + dx, 2.412, tz);
      add(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 32), M.ceiling, tx + dx, 2.33, tz);
    }
    for (const z of [204, 250]) {
      for (const dz of [0, 1.2, 2.4]) box(822, z + dz, top - 0.008, 2.6, 0.008, 0.04, M.black);
    }
    box(822, 194.5, top - 0.06, 5.4, 0.03, 0.05, M.glow);
    box(822, 259, top - 0.06, 5.4, 0.03, 0.05, M.glow);
    for (const x of [819, 825]) box(x, 261.6, floor + 0.7, 0.035, 0.9, 0.05, M.black); // door pulls
  }

  // ---------- gym: first floor, treadmills and benches to the north, bikes to the west ----------
  {
    const floor = 3.8;
    const top = 6.7;
    block([779, 192, 862, 258], 3.78, 0.02, M.planks);
    block([779, 192, 862, 258], top, 0.15, M.night);
    block([779, 258, 862, 258.3], floor, top - floor, M.glass);
    block([779, 192, 779.3, 258], floor, top - floor, M.glass);
    for (let z = 192; z <= 258; z += 13.2) box(779.4, z, floor, 0.06, top - floor, 0.05, M.black);
    for (let x = 779; x <= 862; x += 13.8) box(x, 258, floor, 0.05, top - floor, 0.06, M.black);
    /** Timber slats on a dark backing, along x (north wall) or z (east wall). */
    const slats = (x1, z1, x2, z2) => {
      block([x1, z1, x2, z2], floor, top - floor, M.backing);
      const alongX = x2 - x1 > z2 - z1;
      for (let k = 0.8, i = 0; k < (alongX ? x2 - x1 : z2 - z1) - 0.4; k += 1.7, i++) {
        box(alongX ? x1 + k : x1 - 0.2, alongX ? z2 + 0.2 : z1 + k, floor, alongX ? 0.06 : 0.04, top - floor, alongX ? 0.04 : 0.06, i % 3 ? M.slatA : M.slatB);
      }
    };
    slats(779, 192, 800, 192.8);
    slats(842, 192, 862, 192.8);
    slats(861.2, 192.8, 862, 258);
    // A real mirror on the north wall between the slats.
    const [mx, mz] = site(821, 192.5);
    block([800, 192, 842, 192.4], floor, top - floor, M.backing);
    const mirror = new Reflector(new THREE.PlaneGeometry(42 * px, top - floor - 0.5), { textureWidth: 1024, textureHeight: 1024, color: '#8f8f8f' });
    mirror.position.set(mx, floor + (top - floor) / 2 - 0.1, mz + 0.05);
    mirror.userData.noAO = true;
    group.add(mirror);

    // Ceiling: a rounded ring of warm light, downlights and two hanging lanterns.
    const [cx, cz] = site(820, 225);
    const [hw, hd, r] = [2.2, 1.65, 0.8];
    const ring = new THREE.Path();
    ring.moveTo(-hw + r, -hd);
    ring.lineTo(hw - r, -hd).quadraticCurveTo(hw, -hd, hw, -hd + r).lineTo(hw, hd - r).quadraticCurveTo(hw, hd, hw - r, hd);
    ring.lineTo(-hw + r, hd).quadraticCurveTo(-hw, hd, -hw, hd - r).lineTo(-hw, -hd + r).quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    const curve = new THREE.CatmullRomCurve3(ring.getSpacedPoints(120).slice(0, -1).map((p) => new THREE.Vector3(p.x, 0, p.y)), true);
    add(new THREE.TubeGeometry(curve, 160, 0.035, 8, true), M.cove, cx, top - 0.05, cz);
    for (const dx of [-1.5, -0.5, 0.5, 1.5]) {
      for (const dz of [-1.1, 1.1]) add(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 16), M.glow, cx + dx, top - 0.01, cz + dz);
    }
    for (const [x, z] of [[806, 208], [852, 214]]) {
      const [lx, lz] = site(x, z);
      rod(lx, top - 0.3, lz, 0.008, 0.6, M.steel);
      add(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 20), M.glow, lx, top - 0.77, lz);
      for (const y of [-0.6, -0.95]) add(new THREE.CylinderGeometry(0.125, 0.125, 0.025, 20), M.steel, lx, top + y, lz);
    }

    for (const x of [787, 802]) { // treadmills, facing the north wall
      const [sx, sz] = site(x, 209);
      solid(sx, floor + 0.11, sz, 0.8, 0.18, 1.8, M.machine);
      solid(sx, floor + 0.21, sz + 0.1, 0.55, 0.02, 1.45, M.belt);
      for (const s of [-1, 1]) {
        solid(sx + s * 0.33, floor + 0.75, sz - 0.7, 0.07, 1.25, 0.1, M.machine, 0, 0.14);
        rod(sx + s * 0.33, floor + 1.12, sz - 0.42, 0.025, 0.65, M.machine, 0, Math.PI / 2);
      }
      solid(sx, floor + 1.38, sz - 0.8, 0.75, 0.3, 0.1, M.machine, 0, -0.5);
      solid(sx, floor + 1.4, sz - 0.74, 0.4, 0.17, 0.01, M.belt, 0, -0.5);
    }
    for (const x of [828, 846]) { // sit-up benches, high end to the wall
      const [sx, sz] = site(x, 211);
      solid(sx, floor + 0.45, sz + 0.1, 0.34, 0.09, 1.35, M.belt, 0, 0.26);
      solid(sx, floor + 0.3, sz - 0.45, 0.07, 0.6, 0.07, M.machine);
      solid(sx, floor + 0.14, sz + 0.65, 0.07, 0.28, 0.07, M.machine);
      for (const dz of [-0.45, 0.65]) solid(sx, floor + 0.04, sz + dz, 0.55, 0.07, 0.08, M.machine);
      for (const y of [0.62, 0.8]) rod(sx, floor + y, sz - 0.58, 0.06, 0.46, M.belt, Math.PI / 2, Math.PI / 2);
    }
    for (const z of [232, 248]) { // exercise bikes, facing the west glass
      const [sx, sz] = site(790, z);
      solid(sx, floor + 0.05, sz, 1.0, 0.08, 0.1, M.machine);
      for (const dx of [-0.48, 0.48]) solid(sx + dx, floor + 0.04, sz, 0.09, 0.07, 0.5, M.machine);
      add(new THREE.CylinderGeometry(0.27, 0.27, 0.17, 32), M.machine, sx - 0.18, floor + 0.36, sz, 0, Math.PI / 2);
      rod(sx + 0.2, floor + 0.5, sz, 0.045, 0.8, M.machine);
      solid(sx + 0.22, floor + 0.94, sz, 0.28, 0.07, 0.19, M.belt);
      rod(sx - 0.38, floor + 0.72, sz, 0.035, 0.9, M.machine);
      rod(sx - 0.4, floor + 1.17, sz, 0.02, 0.5, M.steel, 0, Math.PI / 2);
      solid(sx - 0.43, floor + 1.28, sz, 0.05, 0.16, 0.24, M.machine);
    }
    for (const [x, z, r2, skin] of [[820, 231, 0.32, M.ball], [828, 220, 0.26, M.greyBall]]) {
      const [sx, sz] = site(x, z);
      add(new THREE.SphereGeometry(r2, 28, 20), skin, sx, floor + r2, sz);
    }
    const [rx, rz] = site(857, 225); // dumbbell rack on the east wall
    for (const s of [-0.75, 0.75]) solid(rx, floor + 0.55, rz + s, 0.45, 1.1, 0.07, M.machine);
    [0.35, 0.68, 1.0].forEach((y, level) => {
      solid(rx, floor + y, rz, 0.45, 0.04, 1.5, M.machine);
      for (let k = -0.55; k <= 0.6; k += 0.36) {
        const size = 0.11 - level * 0.02;
        rod(rx - 0.05, floor + y + size, rz + k, 0.022, 0.3, M.steel, Math.PI / 2, Math.PI / 2);
        for (const s of [-0.13, 0.13]) add(new THREE.CylinderGeometry(size, size, 0.07, 20), M.machine, rx - 0.05 + s, floor + y + size, rz + k, Math.PI / 2, Math.PI / 2);
      }
    });
  }
  return Object.values(M).filter((material) => material.userData?.glow);
}
