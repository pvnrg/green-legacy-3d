// Wardrobes, television units and tables for the brochure-style walkthrough: real joinery (shadow gaps,
// plinths, handles), shaped edges and the things people leave on them. Fronts face +z (see fittings.js).
import * as THREE from 'three';
import { piece } from './fittings.js';

/** A slab seen from above as a rounded rectangle, with its edges eased. Its underside is at height 0. */
function slabGeometry(w, h, d, radius, ease = 0.006) {
  const r = Math.min(radius, w / 2 - ease, d / 2 - ease);
  const x = w / 2 - ease;
  const z = d / 2 - ease;
  const shape = new THREE.Shape();
  shape.absarc(x - r, z - r, r, 0, Math.PI / 2);
  shape.absarc(r - x, z - r, r, Math.PI / 2, Math.PI);
  shape.absarc(r - x, r - z, r, Math.PI, Math.PI * 1.5);
  shape.absarc(x - r, r - z, r, Math.PI * 1.5, Math.PI * 2);
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, h - 2 * ease), bevelEnabled: true, bevelSize: ease, bevelThickness: ease, bevelSegments: 3, curveSegments: 10 });
  return g.rotateX(-Math.PI / 2).translate(0, ease, 0);
}

const slab = (p, material, w, h, d, x, y, z, radius, ease) => p.add(slabGeometry(w, h, d, radius, ease), material, x, y, z);

/** A television: thin bezel, glass that catches the room, and the lower lip with its pilot light. */
function television(p, M, width, x, y, z) {
  const height = width * 0.57;
  p.box(M.black, width, height, 0.028, x, y, z, 0.006);
  p.box(M.glazed, width - 0.014, height - 0.022, 0.004, x, y + 0.015, z + 0.015, 0);
  p.box(M.steel, width * 0.08, 0.006, 0.004, x, y + 0.004, z + 0.016, 0);
  p.box(M.led, 0.006, 0.003, 0.002, x + width * 0.06, y + 0.006, z + 0.018, 0);
}

function books(p, M, x, y, z, turn = 0) {
  let h = y;
  for (const [material, w, d] of [[M.taupe, 0.22, 0.16], [M.mattress, 0.2, 0.15], [M.green, 0.17, 0.13]]) {
    p.box(material, w, 0.022, d, x, h, z, 0.003).rotation.y = turn;
    p.box(M.lacquer, w - 0.012, 0.014, d + 0.002, x + 0.007, h + 0.004, z, 0.001).rotation.y = turn;
    h += 0.023;
  }
}

function vase(p, M, x, y, z, stems = true) {
  p.turned(M.ceramic, [[0, 0], [0.035, 0], [0.06, 0.05], [0.055, 0.11], [0.022, 0.15], [0.028, 0.18], [0, 0.175]], x, y, z);
  if (!stems) return;
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const reach = 0.05 + (k % 3) * 0.035;
    const tip = [x + Math.cos(a) * reach, y + 0.34 + (k % 4) * 0.045, z + Math.sin(a) * reach];
    p.pipe(M.walnut, [[x, y + 0.15, z], [x + Math.cos(a) * reach * 0.4, y + 0.26, z + Math.sin(a) * reach * 0.4], tip], 0.0022);
    p.add(new THREE.SphereGeometry(0.016, 8, 6), M.upholstery, ...tip).scale.set(1, 2.4, 1);
  }
}

/** A framed run of lacquered doors with loft doors over, long handles and a lit recessed plinth. */
export function wardrobe(kit, centre, dir, width, depth, M) {
  const p = piece(kit, kit.items, centre, dir, M);
  const top = piece(kit, kit.overhead, centre, dir, M);
  const front = depth / 2;
  p.box(M.black, width - 0.06, 0.08, depth - 0.07, 0, 0, -0.03, 0);
  p.box(M.cove, width - 0.14, 0.008, 0.02, 0, 0.07, front - 0.08, 0);
  // carcass: dark inside, so that the gaps between doors read as shadow
  p.box(M.black, width - 0.05, 2.22, depth - 0.02, 0, 0.08, -0.012, 0);
  top.box(M.black, width - 0.05, 0.62, depth - 0.02, 0, 2.3, -0.012, 0);
  for (const s of [-1, 1]) {
    p.box(M.teak, 0.032, 2.22, depth + 0.02, s * (width / 2 - 0.016), 0.08, 0.008, 0.004);
    top.box(M.teak, 0.032, 0.63, depth + 0.02, s * (width / 2 - 0.016), 2.3, 0.008, 0.004);
  }
  top.box(M.teak, width, 0.032, depth + 0.02, 0, 2.92, 0.008, 0.004);
  const doors = Math.max(2, Math.round((width - 0.064) / 0.48));
  const each = (width - 0.064) / doors;
  for (let i = 0; i < doors; i++) {
    const x = -width / 2 + 0.032 + each * (i + 0.5);
    p.box(M.gloss, each - 0.006, 2.2, 0.02, x, 0.09, front, 0.004);
    top.box(M.gloss, each - 0.006, 0.61, 0.02, x, 2.302, front, 0.004);
    // handles in pairs, meeting where two doors meet
    const hx = x + (i % 2 ? -1 : 1) * (each / 2 - 0.034);
    p.box(M.black, 0.014, 1.2, 0.014, hx, 0.62, front + 0.034, 0.006);
    for (const y of [0.68, 1.74]) p.box(M.brass, 0.012, 0.014, 0.028, hx, y, front + 0.018, 0.003);
    top.box(M.black, 0.012, 0.18, 0.012, hx, 2.36, front + 0.026, 0.005);
  }
}

/** The bedroom's rounded walnut unit: two drawers, a recessed foot, the television and a few things. */
export function dresser(kit, centre, dir, width, depth, M) {
  const p = piece(kit, kit.items, centre, dir, M);
  const front = depth / 2;
  slab(p, M.black, width - 0.2, 0.09, depth - 0.1, 0, 0, -0.02, 0.05);
  slab(p, M.teak, width, 0.42, depth, 0, 0.09, 0, depth * 0.45, 0.012);
  slab(p, M.stone, width - 0.06, 0.018, depth - 0.04, 0, 0.51, 0, depth * 0.4);
  const run = width - 0.34;
  p.box(M.black, run, 0.33, 0.006, 0, 0.135, front + 0.002, 0);
  for (const s of [-1, 1]) {
    p.box(M.greige, run / 2 - 0.006, 0.318, 0.016, (s * run) / 4, 0.141, front + 0.008, 0.004);
    p.box(M.brass, run * 0.22, 0.012, 0.016, (s * run) / 4, 0.4, front + 0.022, 0.005);
  }
  const tv = Math.min(width * 0.86, 1.1);
  p.box(M.black, 0.26, 0.012, 0.16, 0, 0.528, -0.04, 0.004);
  p.box(M.black, 0.045, 0.08, 0.02, 0, 0.54, -0.06, 0.004);
  television(p, M, tv, 0, 0.6, -0.04);
  p.box(M.black, tv * 0.6, 0.05, 0.07, 0, 0.528, front - 0.09, 0.022);
  books(p, M, -width / 2 + 0.17, 0.528, 0.05, 0.18);
  vase(p, M, width / 2 - 0.13, 0.528, 0.02, false);
}

/** The drawing room's floating unit: stone top, push-to-open drawers, light beneath, and the television. */
export function mediaWall(kit, centre, dir, width, depth, M) {
  const p = piece(kit, kit.items, centre, dir, M); // wall at z = -depth / 2
  const wall = -depth / 2 + 0.05;
  const mid = wall + 0.17;
  const long = width + 0.1;
  p.box(M.black, long - 0.04, 0.22, 0.3, 0, 0.27, mid - 0.012, 0);
  slab(p, M.stone, long + 0.02, 0.025, 0.36, 0, 0.5, mid, 0.012);
  p.box(M.walnut, long, 0.014, 0.33, 0, 0.256, mid, 0.003);
  for (const s of [-1, 1]) p.box(M.walnut, 0.022, 0.23, 0.33, s * (long / 2 - 0.011), 0.27, mid, 0.003);
  const count = Math.max(2, Math.round(long / 0.55));
  const each = (long - 0.044) / count;
  for (let i = 0; i < count; i++) p.box(i % 2 ? M.teak : M.smoke, each - 0.006, 0.222, 0.02, -long / 2 + 0.022 + each * (i + 0.5), 0.274, mid + 0.156, 0.003);
  p.box(M.cove, long - 0.12, 0.008, 0.2, 0, 0.247, mid - 0.03, 0);
  const tv = Math.min(1.28, width - 0.12);
  television(p, M, tv, 0, 0.8, wall + 0.03);
  p.box(M.black, tv * 0.66, 0.06, 0.08, 0, 0.64, wall + 0.05, 0.028);
  books(p, M, -long / 2 + 0.2, 0.525, mid, -0.2);
  const ring = p.ring(M.brass, 0.085, 0.012, long / 2 - 0.17, 0.625, mid);
  ring.rotation.y = 0.4;
  p.box(M.black, 0.1, 0.02, 0.07, long / 2 - 0.17, 0.525, mid, 0.004);
}

/** Stone dining table with eased corners, timber apron and splayed tapering legs, laid for dinner. */
export function diningTable(kit, centre, w, d, seats, M) {
  const p = piece(kit, kit.items, centre, 'n', M);
  slab(p, M.stone, w, 0.032, d, 0, 0.742, 0, 0.09, 0.009);
  slab(p, M.oak, w - 0.14, 0.055, d - 0.14, 0, 0.687, 0, 0.05);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = p.can(M.oak, 0.036, 0.022, 0.7, sx * (w / 2 - 0.13), 0, sz * (d / 2 - 0.13));
    leg.rotation.set(-sz * 0.07, 0, sx * 0.07);
    p.can(M.brass, 0.024, 0.022, 0.05, sx * (w / 2 - 0.106), 0, sz * (d / 2 - 0.106));
  }
  p.box(M.upholstery, w * 0.72, 0.004, 0.26, 0, 0.774, 0, 0.001); // runner
  for (const [x, z] of seats) {
    const to = Math.sign(z);
    p.box(M.walnut, 0.38, 0.003, 0.28, x, 0.7755, z, 0.001); // placemat, so the china shows on the pale top
    p.can(M.brass, 0.137, 0.13, 0.006, x, 0.779, z, 40); // charger
    p.can(M.ceramic, 0.118, 0.085, 0.012, x, 0.785, z, 40);
    p.can(M.ceramic, 0.082, 0.056, 0.014, x, 0.797, z, 40);
    p.box(M.upholstery, 0.062, 0.012, 0.15, x, 0.812, z, 0.005).rotation.y = 0.5; // folded napkin
    for (const s of [-1, 1]) p.box(M.steel, 0.012, 0.004, 0.18, x + s * 0.155, 0.775, z, 0.002);
    p.turned(M.glass, [[0, 0], [0.032, 0], [0.005, 0.008], [0.005, 0.07], [0.033, 0.1], [0.036, 0.16], [0.033, 0.16], [0.028, 0.1], [0, 0.085]], x + 0.17, 0.775, z - to * 0.13);
  }
  p.turned(M.teak, [[0, 0], [0.09, 0], [0.19, 0.045], [0.175, 0.047], [0.08, 0.012], [0, 0.012]], -w * 0.22, 0.778, 0);
  for (const [dx, dz, material] of [[-0.05, 0, M.chilli], [0.045, -0.03, M.turmeric], [0.02, 0.055, M.green]]) p.add(new THREE.SphereGeometry(0.038, 16, 12), material, -w * 0.22 + dx, 0.828, dz);
  vase(p, M, w * 0.2, 0.778, 0, false);
  const plume = p.can(M.upholstery, 0.001, 0.001, 0.001, 0, 0.78, 0).material; // dried pampas, as in the render
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4;
    const reach = 0.035 + (k % 4) * 0.028;
    const rise = 0.36 + ((k * 7) % 5) * 0.03;
    const tip = [w * 0.2 + Math.cos(a) * reach, 0.778 + rise, Math.sin(a) * reach];
    p.pipe(M.oak, [[w * 0.2, 0.93, 0], [w * 0.2 + Math.cos(a) * reach * 0.45, 0.778 + rise * 0.72, Math.sin(a) * reach * 0.45], tip], 0.0018);
    for (let j = 0; j < 3; j++) { // a feathery head, drooping outwards
      const head = p.add(new THREE.SphereGeometry(0.015 - j * 0.003, 8, 6), plume, tip[0] + Math.cos(a) * j * 0.014, tip[1] + j * 0.028 - j * j * 0.006, tip[2] + Math.sin(a) * j * 0.014);
      head.scale.set(1, 2.6, 1);
      head.rotation.set(Math.sin(a) * 0.25 * j, 0, -Math.cos(a) * 0.25 * j);
    }
  }
  // a water bottle and two candles down the runner
  p.turned(M.glass, [[0, 0], [0.042, 0], [0.045, 0.02], [0.045, 0.17], [0.016, 0.23], [0.016, 0.28], [0.022, 0.285], [0, 0.285]], w * 0.03, 0.778, 0.06);
  for (const [dx, tall] of [[-0.06, 0.13], [-0.015, 0.09]]) {
    p.can(M.brass, 0.028, 0.032, 0.014, dx, 0.778, -0.07);
    p.can(M.ceramic, 0.014, 0.014, tall, dx, 0.792, -0.07);
  }
}

/** A pair of round tables: stone on a fluted copper drum, and a slim black one beside it. */
export function coffeeTable(kit, centre, r, M) {
  const p = piece(kit, kit.items, centre, 'n', M);
  p.can(M.black, r * 0.7, r * 0.7, 0.03, 0, 0.012, 0, 48);
  p.can(M.copper, r * 0.76, r * 0.76, 0.27, 0, 0.042, 0, 48);
  for (let k = 0; k < 56; k++) {
    const a = (k / 56) * Math.PI * 2;
    p.can(M.copper, 0.011, 0.011, 0.27, Math.cos(a) * r * 0.77, 0.042, Math.sin(a) * r * 0.77, 8);
  }
  p.turned(M.stone, [[0, 0], [r - 0.012, 0], [r, 0.008], [r, 0.03], [r - 0.008, 0.038], [0, 0.038]], 0, 0.312, 0);
  const rim = p.ring(M.brass, r - 0.001, 0.005, 0, 0.318, 0);
  rim.rotation.x = Math.PI / 2;
  books(p, M, 0.11, 0.35, 0.05, 0.3);
  vase(p, M, -0.12, 0.35, -0.02);
  const side = r + 0.2;
  p.can(M.black, 0.13, 0.14, 0.015, side, 0.012, 0, 40);
  p.can(M.black, 0.028, 0.05, 0.42, side, 0.027, 0);
  p.turned(M.black, [[0, 0], [0.16, 0], [0.175, 0.012], [0.175, 0.035], [0.168, 0.035], [0.165, 0.018], [0, 0.018]], side, 0.445, 0);
  p.turned(M.ceramic, [[0, 0], [0.03, 0], [0.042, 0.005], [0.042, 0.08], [0.037, 0.08], [0.035, 0.012], [0, 0.012]], side + 0.04, 0.463, 0.03);
}

/** Bedside table: rounded carcass, two drawers with brass pulls, stone top. */
export function nightstand(kit, centre, w, d, turnTo, M) {
  const p = piece(kit, kit.items, centre, turnTo, M);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.can(M.brass, 0.016, 0.011, 0.09, sx * (w / 2 - 0.07), 0, sz * (d / 2 - 0.07));
  slab(p, M.teak, w, 0.38, d, 0, 0.09, 0, 0.09, 0.01);
  slab(p, M.stone, w - 0.02, 0.022, d - 0.02, 0, 0.47, 0, 0.085);
  p.box(M.black, w - 0.17, 0.3, 0.004, 0, 0.13, d / 2 + 0.001, 0);
  for (const y of [0.133, 0.284]) {
    p.box(M.teak, w - 0.18, 0.144, 0.016, 0, y, d / 2 + 0.006, 0.004);
    const knob = p.can(M.brass, 0.014, 0.014, 0.02, 0, y + 0.062, d / 2 + 0.024);
    knob.rotation.x = Math.PI / 2;
  }
  vase(p, M, -0.08, 0.492, -0.06);
  books(p, M, 0.07, 0.492, 0.06, 0.25);
}
