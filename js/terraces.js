// The private open terraces of the first floor, over the shops. Where they are and where they are divided
// follows the brochure's 1st floor plan; the tiles, furniture and lamps are our own, as it shows none.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { site } from './units.js';
import { drawn } from './indoor.js';
import { lightPools } from './night.js';

/** Plan pixels: the west edge (inside the planters), and each terrace's east side and north and south ends. */
const WEST = 211;
export const TERRACES = [
  { east: 291, north: 239, south: 403, set: 'dining' }, // flat 104
  { east: 291, north: 403, south: 569, set: 'loungers' }, // flat 103, Tower A
  { east: 291, north: 569, south: 736, set: 'dining' }, // flat 103, Tower B
  { east: 271, north: 736, south: 862, set: 'loungers' }, // flat 102, at the corner
];

/** The terraces' own finishes, and how strongly each is lifted after dusk, as by the lamps around it. */
export const DUSK_FILL = [];

/**
 * The smaller terraces in the gaps between the towers, from the same plan: [west, north, east, south] in plan
 * pixels, what stands on it, the open sides that need a parapet, and whether the podium stops short of it.
 */
export const GAP_TERRACES = [
  // north of Tower A's core, a pair
  { rect: [439, 240, 468, 304], set: 'bistro', walls: 'ne' },
  { rect: [468, 240, 498, 304], set: 'bistro', walls: 'n' },
  // south of it, another pair and one across the end
  { rect: [439, 482, 468, 569], set: 'bistro', walls: 'e' },
  { rect: [468, 482, 498, 569], set: 'bistro', walls: '' },
  { rect: [439, 569, 500, 636], set: 'lounge', walls: 'se' },
  // beside the stairs of Towers B and C
  { rect: [611, 672, 665, 735], set: 'dining', walls: 'ne', floor: true },
  { rect: [672, 672, 742, 735], set: 'sofa', walls: 'nw', floor: true },
  // east of Tower C's core, a pair
  { rect: [987, 674, 1049, 705], set: 'bistro', walls: 'ne', floor: true },
  { rect: [987, 705, 1049, 736], set: 'bistro', walls: 'ne', floor: true },
];

const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

/** Four 600 mm porcelain tiles, no two quite the same shade. */
function tiles() {
  const map = drawn(256, 256, (ctx) => {
    let n = 11;
    const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
    ctx.fillStyle = '#57514a'; // the joints
    ctx.fillRect(0, 0, 256, 256);
    for (const x of [0, 128]) {
      for (const y of [0, 128]) {
        const shade = 122 + Math.floor(rand() * 18);
        ctx.fillStyle = `rgb(${shade + 8}, ${shade}, ${shade - 10})`;
        ctx.fillRect(x + 1, y + 1, 126, 126);
      }
    }
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(60,52,44,0.16)' : 'rgba(255,250,240,0.14)';
      ctx.fillRect(rand() * 256, rand() * 256, 1.5, 1.5);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return std('#ffffff', 0.75, { map });
}

/** A small canvas of cloth, rope or stone, drawn by `paint` over a ground colour. */
function cloth(ground, paint, roughness = 0.95, repeat = 1) {
  const map = drawn(128, 128, (ctx) => {
    let n = 29;
    const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, 128, 128);
    paint(ctx, rand);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  return std('#ffffff', roughness, { map, bumpMap: map, bumpScale: 0.6 });
}
/** The crossing threads of a woven fabric. */
const threads = (ctx, rand) => {
  for (let i = 0; i < 128; i += 3) {
    ctx.fillStyle = `rgba(70,55,35,${0.04 + rand() * 0.1})`;
    ctx.fillRect(i, 0, 1, 128);
    ctx.fillStyle = `rgba(255,250,235,${0.06 + rand() * 0.1})`;
    ctx.fillRect(0, i, 128, 1);
  }
};
/** Cream diamonds edged in charcoal, like the throw cushions in the brochure's balcony picture. */
const diamonds = (ctx) => {
  ctx.strokeStyle = '#2f2e2c';
  ctx.lineWidth = 7;
  for (const r of [56, 36, 16]) {
    ctx.beginPath();
    for (const [dx, dy] of [[0, -r], [r, 0], [0, r], [-r, 0]]) ctx.lineTo(64 + dx, 64 + dy);
    ctx.closePath();
    ctx.stroke();
  }
};
const veins = (ctx, rand) => {
  ctx.strokeStyle = 'rgba(120,112,100,0.35)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    let [x, y] = [rand() * 128, 0];
    ctx.moveTo(x, y);
    while (y < 128) ctx.lineTo((x += (rand() - 0.5) * 30), (y += 14));
    ctx.stroke();
  }
};

/**
 * `level` is the top of the podium slab. `M` gives the building's own deck, wall, coping and lamp materials,
 * so the lamps light after dusk with the rest. `green` plants the shrubs.
 */
export function openTerraces(parent, { deck, wall, coping, lamp }, green, level) {
  const own = {
    tile: tiles(),
    rope: std('#8d8270', 1),
    cushion: cloth('#c4b69d', threads),
    accent: cloth('#b4603f', threads),
    pattern: cloth('#e6dfd0', diamonds),
    rug: cloth('#b7a88f', threads, 1, 3),
    teak: std('#9a6b43', 0.6),
    metal: std('#2c2d2f', 0.45, { metalness: 0.6 }),
    brass: std('#b8924e', 0.3, { metalness: 0.85 }),
    stone: cloth('#ece7dd', veins, 0.25),
    pot: std('#8f5a40', 0.8),
    canvas: cloth('#c9b48f', threads, 0.9, 4),
  };
  own.canvas.side = THREE.DoubleSide;
  const materials = { ...own, deck, wall, coping, lamp };
  for (const [name, strength] of Object.entries({ tile: 0.3, rope: 0.35, cushion: 0.3, accent: 0.3, pattern: 0.3, rug: 0.3, teak: 0.35, brass: 0.2, stone: 0.3, pot: 0.3, canvas: 0.35 })) {
    DUSK_FILL.push({ material: own[name], strength });
  }
  const parts = new Map(); // one merged mesh a material
  const glows = []; // after dusk: [x, z, width, depth] of the light each lamp throws on the floor

  /** Adds a shape at (x, y, z) from `base`, standing on y. */
  function add(material, geometry, base, x, y, z, height) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.translate(x, y + height / 2, z).applyMatrix4(base);
    if (!parts.has(material)) parts.set(material, []);
    parts.get(material).push(g);
  }
  const box = (material, base, x, y, z, w, h, d) => add(material, new THREE.BoxGeometry(w, h, d), base, x, y, z, h);
  const soft = (material, base, x, y, z, w, h, d, r = 0.06) => add(material, new RoundedBoxGeometry(w, h, d, 3, r), base, x, y, z, h);
  const round = (material, base, x, y, z, top, bottom, h) => add(material, new THREE.CylinderGeometry(top, bottom, h, 24), base, x, y, z, h);
  /** A frame standing at (x, z), turned so that its front faces `heading` (0 is south). */
  const place = (x, z, heading = 0) => new THREE.Matrix4().makeRotationY(heading).setPosition(x, 0, z);

  /** A plump cushion: rounded edges, swelling towards the middle of its top and bottom. */
  function pillow(material, base, x, y, z, w, h, d, tilt = 0) {
    const g = new RoundedBoxGeometry(w, h, d, 6, Math.min(w, h, d) * 0.42);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const u = 1 - Math.min(1, (at.getX(i) / (w / 2)) ** 2);
      const v = 1 - Math.min(1, (at.getZ(i) / (d / 2)) ** 2);
      at.setY(i, at.getY(i) * (1 + 0.45 * u * v));
    }
    const puffed = toCreasedNormals(g, Math.PI / 3);
    puffed.rotateX(tilt);
    add(material, puffed, base, x, y, z, h);
  }

  /** A tapered leg from the floor to `high`, its foot kicked out by (kx, kz). */
  function leg(material, base, x, y, z, high, kx, kz, thick = 0.028) {
    const g = new THREE.CylinderGeometry(thick, thick * 0.6, Math.hypot(high, kx, kz), 10);
    g.rotateZ(Math.atan2(kx, high)).rotateX(-Math.atan2(kz, high));
    add(material, g, base, x + kx / 2, y, z + kz / 2, high);
  }

  /** A side or back of upright ropes strung from the seat frame to a teak rail, running along x or z. */
  function ropes(base, y, from, to, fixed, alongX, high) {
    const long = to - from;
    const count = Math.max(2, Math.round(long / 0.045));
    for (let i = 0; i <= count; i++) {
      const at = from + (long * i) / count;
      const g = new THREE.CylinderGeometry(0.011, 0.011, high, 6);
      add('rope', g, base, alongX ? at : fixed, y, alongX ? fixed : at, high);
    }
    const mid = (from + to) / 2;
    soft('teak', base, alongX ? mid : fixed, y + high, alongX ? fixed : mid, alongX ? long + 0.05 : 0.055, 0.035, alongX ? 0.055 : long + 0.05, 0.015);
  }

  /** A rope armchair or sofa on teak legs, `w` wide, as in the brochure's balcony picture. */
  function seat(base, y, w) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg('teak', base, sx * (w / 2 - 0.08), y, sz * 0.32, 0.25, sx * 0.04, sz * 0.05);
    soft('teak', base, 0, y + 0.23, 0, w, 0.07, 0.8, 0.02);
    for (const sx of [-1, 1]) ropes(base, y + 0.3, -0.36, 0.36, sx * (w / 2 - 0.035), false, 0.27);
    ropes(base, y + 0.3, -w / 2 + 0.05, w / 2 - 0.05, -0.37, true, 0.44);
    const seats = Math.max(1, Math.round((w - 0.2) / 0.65));
    const each = (w - 0.14) / seats;
    for (let i = 0; i < seats; i++) {
      const x = -((w - 0.14) / 2) + each * (i + 0.5);
      pillow('cushion', base, x, y + 0.31, 0.04, each - 0.02, 0.13, 0.68);
      pillow('cushion', base, x, y + 0.45, -0.23, each - 0.06, 0.13, 0.36, 1.32);
    }
    pillow('pattern', base, -w / 2 + 0.3, y + 0.5, -0.1, 0.34, 0.09, 0.32, 1.2);
    if (w > 1.4) pillow('accent', base, w / 2 - 0.32, y + 0.5, -0.1, 0.32, 0.09, 0.3, 1.2);
  }

  function chair(base, y) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg('teak', base, sx * 0.21, y, sz * 0.2, 0.45, sx * 0.04, sz * 0.045, 0.022);
    soft('teak', base, 0, y + 0.43, 0, 0.5, 0.045, 0.48, 0.015);
    pillow('cushion', base, 0, y + 0.475, 0.01, 0.44, 0.05, 0.42);
    ropes(base, y + 0.475, -0.22, 0.22, -0.23, true, 0.36);
    for (const sx of [-1, 1]) {
      box('teak', base, sx * 0.23, y + 0.45, -0.23, 0.035, 0.4, 0.035);
      soft('teak', base, sx * 0.24, y + 0.66, -0.02, 0.05, 0.03, 0.42, 0.012); // armrests
      box('teak', base, sx * 0.24, y + 0.45, 0.16, 0.03, 0.22, 0.03);
    }
  }

  /** A marble top on three splayed brass legs, laid with cups and books. */
  function table(base, y, radius, height) {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      leg('brass', base, Math.sin(a) * radius * 0.5, y, Math.cos(a) * radius * 0.5, height, Math.sin(a) * radius * 0.3, Math.cos(a) * radius * 0.3, 0.018);
    }
    round('brass', base, 0, y + height - 0.025, 0, radius * 0.97, radius * 0.97, 0.025);
    round('stone', base, 0, y + height, 0, radius, radius, 0.035);
    const top = y + height + 0.035;
    for (const [x, z] of [[radius * 0.4, 0.05], [radius * 0.1, radius * 0.45]]) {
      round('cushion', base, x, top, z, 0.055, 0.055, 0.008); // saucer
      round('cushion', base, x, top + 0.008, z, 0.035, 0.028, 0.065);
    }
    box('accent', base, -radius * 0.35, top, -radius * 0.15, 0.2, 0.025, 0.15);
    box('pattern', base, -radius * 0.34, top + 0.025, -radius * 0.14, 0.18, 0.022, 0.13);
    round('pot', base, -radius * 0.05, top, -radius * 0.45, 0.045, 0.055, 0.15);
  }

  function parasol(base, y) {
    round('metal', base, 0, y, 0, 0.27, 0.29, 0.06);
    round('metal', base, 0, y + 0.06, 0, 0.04, 0.05, 0.16);
    round('teak', base, 0, y, 0, 0.024, 0.024, 2.45);
    add('canvas', new THREE.ConeGeometry(1.35, 0.44, 8, 1, true), base, 0, y + 2.08, 0, 0.44);
    add('canvas', new THREE.CylinderGeometry(1.35, 1.352, 0.11, 8, 1, true), base, 0, y + 1.975, 0, 0.11); // the hanging edge
    const reach = Math.hypot(1.33, 0.44);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rib = new THREE.CylinderGeometry(0.009, 0.009, reach, 5);
      rib.rotateX(Math.PI / 2 + Math.atan2(0.44, 1.33)).rotateY(a);
      add('teak', rib, base, Math.sin(a) * 0.665, y + 2.265, Math.cos(a) * 0.665, 0.02);
    }
    round('brass', base, 0, y + 2.52, 0, 0.012, 0.035, 0.09);
  }

  /** A slatted teak lounger with a thick mattress, a raised back, a rolled towel and wheels. */
  function lounger(base, y) {
    for (const x of [-0.33, 0.33]) {
      soft('teak', base, x, y + 0.2, 0, 0.06, 0.09, 1.95, 0.015);
      for (const z of [-0.45, 0.85]) leg('teak', base, x, y, z, 0.22, 0, 0, 0.033);
      const wheel = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20).rotateZ(Math.PI / 2);
      add('metal', wheel, base, x * 1.15, y, -0.82, 0.18);
    }
    for (let z = -0.9; z <= 0.92; z += 0.13) box('teak', base, 0, y + 0.255, z, 0.64, 0.025, 0.09);
    pillow('cushion', base, 0, y + 0.3, 0.27, 0.64, 0.085, 1.28);
    pillow('cushion', base, 0, y + 0.5, -0.66, 0.64, 0.085, 0.72, 0.65);
    pillow('pattern', base, 0, y + 0.69, -0.86, 0.4, 0.09, 0.2, 0.65);
    const towel = new THREE.CylinderGeometry(0.07, 0.07, 0.46, 18).rotateZ(Math.PI / 2);
    add('accent', towel, base, 0, y + 0.385, 0.66, 0.14);
  }

  /** A floor lantern: a lit glass between a base and a cap. */
  function lantern(x, z, size = 1) {
    const at = place(x, z);
    box('metal', at, 0, level, 0, 0.18 * size, 0.04 * size, 0.18 * size);
    box('lamp', at, 0, level + 0.04 * size, 0, 0.12 * size, 0.24 * size, 0.12 * size);
    for (const dx of [-0.075, 0.075]) for (const dz of [-0.075, 0.075]) box('metal', at, dx * size, level + 0.04 * size, dz * size, 0.015, 0.25 * size, 0.015);
    box('metal', at, 0, level + 0.29 * size, 0, 0.19 * size, 0.035 * size, 0.19 * size);
    glows.push([x, z, 1.1, 1.1]);
  }

  /** Bulbs strung between two posts from (ax, az) to (bx, bz), the cable hanging a little. */
  function festoon(ax, az, bx, bz) {
    const long = Math.hypot(bx - ax, bz - az);
    const heading = Math.atan2(bx - ax, bz - az);
    for (const [x, z] of [[ax, az], [bx, bz]]) round('metal', place(x, z), 0, level, 0, 0.018, 0.025, 2.45);
    const pieces = Math.max(4, Math.round(long / 0.38));
    const hang = (t) => level + 2.45 - 0.22 * (1 - (2 * t - 1) ** 2);
    for (let i = 0; i < pieces; i++) {
      const [t0, t1] = [i / pieces, (i + 1) / pieces];
      const [y0, y1] = [hang(t0), hang(t1)];
      const run = long / pieces;
      const cable = new THREE.BoxGeometry(0.008, 0.008, Math.hypot(run, y1 - y0)).rotateX(-Math.atan2(y1 - y0, run));
      const t = (t0 + t1) / 2;
      const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
      add('metal', cable, place(x, z, heading), 0, (y0 + y1) / 2 - 0.004, 0, 0.008);
      if (i) round('lamp', place(ax + (bx - ax) * t0, az + (bz - az) * t0), 0, y0 - 0.085, 0, 0.022, 0.032, 0.07);
    }
  }

  /** A pot with a lip, soil and a plant in it. */
  function potted(x, z, size) {
    round('pot', place(x, z), 0, level, 0, 0.19 * size, 0.13 * size, 0.38 * size);
    round('pot', place(x, z), 0, level + 0.38 * size, 0, 0.22 * size, 0.21 * size, 0.05 * size);
    round('metal', place(x, z), 0, level + 0.43 * size, 0, 0.18 * size, 0.18 * size, 0.01);
    green.shrub(x, z, 0.36 * size, level + 0.28 * size);
  }

  /** Large tiles over a rectangle, the joints the same size everywhere. */
  function pave(x1, z1, x2, z2) {
    const [width, long] = [x2 - x1, z2 - z1];
    const paving = new THREE.PlaneGeometry(width, long).rotateX(-Math.PI / 2);
    const uv = paving.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (width / 1.2), uv.getY(i) * (long / 1.2));
    add('tile', paving, place((x1 + x2) / 2, (z1 + z2) / 2), 0, level + 0.012, 0, 0);
  }

  for (const { east, north, south, set } of TERRACES) {
    const [x1, z1] = site(WEST, north);
    const [x2, z2] = site(east, south);
    const [width, long] = [x2 - x1, z2 - z1];
    const mid = (x1 + x2) / 2;
    const k = long / 11.2; // the corner terrace is shorter

    pave(x1, z1, x2, z2);

    // Walls to the neighbours, with a coping and a lamp.
    for (const z of north === TERRACES[0].north ? [z1, z2] : [z2]) {
      box('wall', place(mid, z), 0, level, 0, width, 1.15, 0.12);
      box('coping', place(mid, z), 0, level + 1.15, 0, width + 0.06, 0.07, 0.2);
      for (const side of [-0.08, 0.08]) box('lamp', place(mid, z), width * 0.18, level + 0.82, side, 0.24, 0.07, 0.04);
    }
    // A long planter against the south wall.
    box('coping', place(mid, z2 - 0.34), 0, level, 0, width * 0.7, 0.42, 0.42);
    for (let x = -width * 0.3; x <= width * 0.31; x += 0.42) green.shrub(mid + x, z2 - 0.34, 0.34, level + 0.34);

    // The timber deck, with a sofa looking out over the road and two chairs facing it.
    const [dx, dz, dw, dd] = [mid + 0.25, z1 + 2.7 * k + 0.1, Math.min(3.7, width - 0.8), 3.7 * k];
    for (let x = -dw / 2; x < dw / 2 - 0.05; x += 0.145) box('deck', place(dx, dz), x + 0.07, level + 0.02, 0, 0.135, 0.05, dd);
    const floor = level + 0.07;
    soft('rug', place(dx - 0.1, dz), 0, floor, 0, 2.2, 0.015, 2 * k, 0.006);
    seat(place(dx + dw / 2 - 0.55, dz, -Math.PI / 2), floor, 1.9 * Math.max(k, 0.85));
    for (const s of [-1, 1]) seat(place(dx - dw / 2 + 0.6, dz + s * 0.75 * k, Math.PI / 2 - s * 0.3), floor, 0.82);
    table(place(dx - 0.05, dz), floor, 0.42, 0.36);
    glows.push([dx, dz, dw + 0.6, dd + 0.6]);

    const [cx, cz] = [mid - 0.1, z1 + 7.6 * k];
    if (set === 'dining') {
      table(place(cx, cz), level, 0.55, 0.72);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        chair(place(cx + Math.sin(a) * 0.82, cz + Math.cos(a) * 0.82, a + Math.PI), level);
      }
      parasol(place(cx, cz), level);
    } else {
      for (const s of [-0.62, 0.62]) lounger(place(cx + 0.25, cz + s, -Math.PI / 2), level);
      table(place(cx + 0.95, cz), level, 0.22, 0.42);
      parasol(place(cx + 1.15, cz - 1.45 * k), level);
    }

    glows.push([cx + 0.3, cz, 3.6, 3.6], [mid, z2 - 0.8, width * 0.9, 1.4]);

    potted(x2 - 0.35, z1 + 0.45, 1.5);
    potted(x2 - 0.35, z1 + 5.2 * k, 1.1);
    potted(x1 + 0.35, z2 - 1.1, 1.3);
    potted(x1 + 0.8, z2 - 0.9, 0.85);
    // Low lamps along the planters.
    for (let z = z1 + 1.2; z < z2 - 0.8; z += 2.6) {
      round('metal', place(x1 + 0.12, z), 0, level, 0, 0.045, 0.05, 0.4);
      round('lamp', place(x1 + 0.12, z), 0, level + 0.4, 0, 0.055, 0.055, 0.09);
      glows.push([x1 + 0.45, z, 1.3, 1.3]);
    }
  }

  for (const { rect, set, walls, floor } of GAP_TERRACES) {
    const [x1, z1] = site(rect[0], rect[1]);
    const [x2, z2] = site(rect[2], rect[3]);
    const [w, l, mx, mz] = [x2 - x1, z2 - z1, (x1 + x2) / 2, (z1 + z2) / 2];
    if (floor) box('wall', place(mx, mz), 0, level - 0.4, 0, w, 0.4, l);
    pave(x1, z1, x2, z2);
    const sides = { n: [mx, z1 + 0.06, w, 0.12], s: [mx, z2 - 0.06, w, 0.12], w: [x1 + 0.06, mz, 0.12, l], e: [x2 - 0.06, mz, 0.12, l] };
    for (const side of walls) {
      const [x, z, sw, sd] = sides[side];
      box('wall', place(x, z), 0, level, 0, sw, 1.05, sd);
      box('coping', place(x, z), 0, level + 1.05, 0, sw + 0.04, 0.06, sd + 0.04);
    }

    // Furniture is set out along the longer way.
    const deep = l >= w;
    /** A spot `a` metres along from the middle and `b` across, with the heading that faces back to the middle. */
    const spot = (a, b = 0) => [mx + (deep ? b : a), mz + (deep ? a : b), deep ? (a < 0 ? 0 : Math.PI) : (a < 0 ? Math.PI / 2 : -Math.PI / 2)];
    const long = Math.max(w, l);
    if (set === 'bistro') {
      table(place(mx, mz), level, 0.27, 0.7);
      for (const a of [-0.58, 0.58]) chair(place(...spot(a)), level);
      potted(...spot(long / 2 - 0.42).slice(0, 2), 0.9);
    } else if (set === 'dining') {
      table(place(mx, mz), level, 0.52, 0.72);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        chair(place(mx + Math.sin(a) * 0.8, mz + Math.cos(a) * 0.8, a + Math.PI), level);
      }
      parasol(place(mx, mz), level);
      potted(x1 + 0.4, z2 - 0.4, 1.2);
    } else {
      soft('rug', place(mx, mz), 0, level + 0.015, 0, w * 0.68, 0.015, l * 0.68, 0.006);
      table(place(mx, mz), level + 0.02, 0.36, 0.36);
      if (set === 'sofa') {
        seat(place(...spot(-1.25)), level + 0.02, 1.8);
        for (const b of [-0.6, 0.6]) seat(place(...spot(1.15, b)), level + 0.02, 0.8);
      } else {
        for (const a of [-1.05, 1.05]) seat(place(...spot(a)), level + 0.02, 0.85);
      }
      potted(x1 + 0.4, z1 + 0.4, 1.3);
      potted(x2 - 0.4, z2 - 0.4, 1.1);
    }
    glows.push([mx, mz, Math.min(w, 2.6), Math.min(l, 2.6)]);

    // For the evening: lanterns in the free corners, and bulbs overhead where no parasol is in the way.
    lantern(x2 - 0.3, z1 + 0.35);
    lantern(x1 + 0.3, z2 - 0.35, 0.8);
    if (set !== 'dining') {
      if (deep) festoon(x1 + 0.22, z1 + 0.22, x2 - 0.22, z2 - 0.22);
      else festoon(x1 + 0.22, z2 - 0.22, x2 - 0.22, z1 + 0.22);
    }
  }

  for (const glow of glows) glow.splice(2, 2, glow[2] * 1.3, glow[3] * 1.3); // each lamp reaches a little past its spot
  lightPools(parent, glows, level + 0.11, '#ffc27c', 1);

  for (const [name, list] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(list), materials[name]);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
}
