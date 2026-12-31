// The outside world: towers, site, streets, greenery, sky and lighting.
// Layout follows the brochure's floor plans; heights and facade details are estimates from its renders.
import * as THREE from 'three';
import { TOWERS, TOWER, SCALE, site } from './units.js';
import { surface, windowMaterials, foliage, frond, loadSky } from './realism.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carModels, carMaterials, treeModels, treeMaterials } from './models.js';
import { buildClubhouse } from './clubhouse.js';
import { buildEntrance } from './entrance.js';
import { buildRooms } from './rooms.js';
import { shopFitter } from './shops.js';
import { buildPaving } from './paving.js';
import { buildBasement } from './basement.js';
import { cameras } from './security.js';
import { NIGHT, lightPools } from './night.js';
import { buildSetting } from './setting.js';
import { parapet, crownTerrace, stairHead, podiumTerrace } from './roof.js';
import { openTerraces, DUSK_FILL } from './terraces.js';
import { roofDetails } from './rooftop.js';

export const ROAD_WIDTH = { primary: 14, secondary: 12, tertiary: 10, residential: 7, unclassified: 7, service: 4 };
const { floor: FLOOR, ground: GROUND } = TOWER;
const TOP = GROUND + TOWER.floors * FLOOR;

// Repeatable "random", so the scene looks the same on every visit.
let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(rand() * list.length)];

// ---------- textures drawn in code ----------
function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

const speckle = (base, dots, repeat) => canvasTexture(256, 256, (ctx) => {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = pick(dots);
    const s = 1 + rand() * 3;
    ctx.fillRect(rand() * 256, rand() * 256, s, s);
  }
}, repeat);

function sign(text, background, color, w = 512, h = 96, font = '600 52px system-ui, sans-serif') {
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
  });
}

// ---------- materials ----------
const signs = [];
const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  cream: std('#baa390'), white: std('#f3efe6'), grey: std('#a79d93'), taupe: std('#756a61'),
  timber: std('#8a5f43', 0.65), timberDark: std('#5d4234', 0.7), dark: std('#34312f', 0.6),
  recess: std('#4a433e', 0.9), frame: std('#2b2b2d', 0.4, { metalness: 0.6 }),
  panel: std('#3a3735', 0.55, { metalness: 0.3 }),
  glass: std('#7d97ab', 0.06, { metalness: 0.92 }), lit: std('#7d97ab', 0.06, { metalness: 0.92 }),
  shop: std('#9fb8c4', 0.08, { metalness: 0.8 }),
  rail: std('#cfe3ee', 0.04, { metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false }),
  pot: std('#a4613f'), leafy: std('#4c7a35', 0.9), tank: std('#26292c', 0.5), solar: std('#1b2c4a', 0.25, { metalness: 0.7 }),
  brick: std('#a44d38'), rubber: std('#b85b43'), teal: std('#3d93a8'), yellow: std('#e1b13c'),
  white2: std('#f2f2ee', 0.6), kerb: std('#c9c6bd'), pole: std('#44484d', 0.5, { metalness: 0.6 }),
  lamp: std('#fff2cf', 0.4), skin: std('#b98266'),
  infill: std('#454349', 0.8), screen: std('#56514e', 0.6, { metalness: 0.3 }), glow: std('#e8cfa8', 0.6),
  pier: std('#b29a88', 0.85), louvre: std('#80593f', 0.6), mesh: std('#8f8781', 0.5, { metalness: 0.35 }),
  soffit: std('#9a6440', 0.6),
  band: std('#4a4542', 0.6), column: std('#a3968b', 0.7), step: std('#38363a', 0.8),
  club: std('#bfd6de', 0.05, { metalness: 0.3, transparent: true, opacity: 0.16, depthWrite: false }),
  clubLight: std('#ffe9c4', 0.5, { emissive: '#ffd9a0', emissiveIntensity: 0.7 }),
  deck: std('#b58a68', 0.7), turf: std('#6f9a4a', 0.95), slide: std('#d9692f', 0.4),
  stripeSand: std('#d5b163', 0.95), stripeTeal: std('#7fb1a4', 0.95), stripeClay: std('#c9806a', 0.95),
  stoneStep: std('#3f3d3c', 0.6), ramp: std('#9c9a96', 0.9), lawn: std('#ffffff', 0.95, { map: speckle('#5c8f36', ['#4f7f2c', '#6aa041', '#73a847', '#47742a'], [1, 1]) }),
  farDark: std('#4a5560', 0.2, { metalness: 0.6 }), farLit: std('#55606a', 0.2, { metalness: 0.6 }),
  roofTiles: std('#cbc3b8', 0.8),
  backlight: std('#8a6a48', 0.8), rails: std('#3f6b45', 0.5, { metalness: 0.4 }),
};

surface(M.cream, 'white_plaster_02', 4, { colour: false, relief: 0.35 });
surface(M.white, 'white_plaster_02', 3, { colour: false, relief: 0.35 });
surface(M.grey, 'white_plaster_02', 3, { colour: false });
surface(M.taupe, 'white_plaster_02', 3, { colour: false });
surface(M.timber, 'wood_planks', 1.6);
surface(M.roofTiles, 'rectangular_paving', 2.4, { colour: false });
surface(M.timberDark, 'wood_planks', 1.6);
surface(M.lawn, 'sparse_grass', 3, { colour: false });
surface(M.deck, 'wood_planks', 1.6);
surface(M.brick, 'red_brick_plaster_patch_02', 3, { colour: false, relief: 1 });
surface(M.kerb, 'concrete_floor_worn_001', 2);
M.timber.color.set('#f2c597');
M.timberDark.color.set('#76584a');
let windowSeed = 3;
const windowRand = () => (windowSeed = (windowSeed * 16807) % 2147483647) / 2147483647;
const DAY_GLASS = windowMaterials(windowRand);
const LIT_GLASS = windowMaterials(windowRand);

// What shows through a window after dark: a lit ceiling, a warm wall and often a curtain.
const LAMPLIT = ['#ffdfa4', '#ffc374', '#ffd68f', '#f0ad5e', '#ffe6b8', '#ffcb82'].map((wall, i) => canvasTexture(64, 64, (ctx) => {
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#fff0d0');
  g.addColorStop(0.3, wall);
  g.addColorStop(1, '#6e3f20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(120, 70, 35, 0.45)';
  ctx.fillRect(i % 2 ? 0 : 44, 0, 20, 64);
  ctx.fillRect(8 + i * 7, 42, 18, 22); // furniture
}));

// Light washing up the beige piers in the evening: strongest at the foot, a little at the head.
const washTexture = canvasTexture(4, 256, (ctx) => {
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  for (const [stop, level] of [[0, 255], [0.18, 170], [0.55, 70], [0.9, 55], [1, 120]]) g.addColorStop(stop, `rgb(${level},${level},${level})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
});

// ---------- instanced boxes: thousands of parts, a few draw calls ----------
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const dummy = new THREE.Object3D();
let bush = null;
function leafyBush() {
  let n = 17;
  const clump = foliage(() => (n = (n * 16807) % 2147483647) / 2147483647, 90);
  clump.geometry.scale(0.62, 0.62, 0.62); // the unit box it replaces runs from -0.5 to 0.5
  clump.material.color.setHSL(0.26, 0.6, 0.11);
  return clump;
}

function boxBatch() {
  const groups = new Map();
  /** Box standing on height y, centred at (x, z), in the space of `base`. */
  function add(base, x, y, z, w, h, d, material, rotY = 0) {
    // a long planter or hedge is a row of bushes, so that the leaves keep their shape
    const long = Math.max(w, d);
    if (material === M.leafy && long > 0.9) {
      const count = Math.round(long / 0.6);
      for (let i = 0; i < count; i++) {
        const along = ((i + 0.5) / count - 0.5) * long;
        const size = (long / count) * 1.05;
        add(base, x + (w > d ? along : 0), y, z + (w > d ? 0 : along), w > d ? size : w, h * (0.85 + ((i * 7) % 5) * 0.07), w > d ? d : size, material, rotY);
      }
      return;
    }
    dummy.position.set(x, y + h / 2, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    if (!groups.has(material)) groups.set(material, []);
    groups.get(material).push(new THREE.Matrix4().multiplyMatrices(base, dummy.matrix));
  }
  function build(parent) {
    for (const [material, list] of groups) {
      // what is drawn as a box of greenery is filled with leaves instead
      const green = material === M.leafy ? (bush ??= leafyBush()) : null;
      const mesh = new THREE.InstancedMesh(green?.geometry ?? unitBox, green?.material ?? material, list.length);
      if (green) mesh.userData.noAO = true;
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
  }
  return { add, build };
}

const at = (x, y, z, rotY = 0) => new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);

function plane(parent, texture, w, h, x, y, z, rotY = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
  signs.push(m.material);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}

// ---------- towers ----------
// Generic trades, not the brand names drawn in the brochure.
const SHOPS = ['Fashion Studio', 'Gift House', 'Electronics', 'Tile Gallery', 'Cosmetics', 'Home Decor', 'Footwear', 'Opticals', 'Kids Wear', 'Pharmacy', 'Bakery', 'Jewellery'];
const TRADES = ['fashion', 'gifts', 'electronics', 'tiles', 'cosmetics', 'decor', 'footwear', 'opticals', 'fashion', 'pharmacy', 'bakery', 'jewellery'];

const BLOCKS = TOWERS.flatMap((t) => [...t.flats.map((f) => f.rect), t.core]);
const covered = (px, py) => BLOCKS.some(([x1, y1, x2, y2]) => px > x1 && px < x2 && py > y1 && py < y2);

/** The stretches of a footprint's side that no neighbouring block hides, in plan pixels. */
function openRuns([x1, y1, x2, y2], side) {
  const horizontal = side === 'n' || side === 's';
  const [from, to] = horizontal ? [x1, x2] : [y1, y2];
  const fixed = { n: y1, s: y2, w: x1, e: x2 }[side];
  const out = side === 'n' || side === 'w' ? -6 : 6;
  const runs = [];
  let start = null;
  for (let p = from; p <= to + 4; p += 4) {
    const open = p <= to && !(horizontal ? covered(p, fixed + out) : covered(fixed + out, p));
    if (open && start === null) start = p;
    if (!open && start !== null) {
      const end = Math.min(p, to);
      if (end - start > 16) runs.push([start, end]);
      start = null;
    }
  }
  return runs;
}

const FACING = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };

/** Golden perforated screen running up the facade. */
function jaali(b, base, x, width, y, height) {
  b.add(base, x, y, 0.1, width, height, 0.08, M.screen);
  for (let k = y; k < y + height; k += 0.32) b.add(base, x, k, 0.24, width, 0.1, 0.1, M.mesh);
  for (let k = -width / 2; k <= width / 2 + 0.01; k += width / 4) b.add(base, x + k, y, 0.24, 0.07, height, 0.12, M.mesh);
}

/** Tall timber fins in a dark frame, over the top two floors. */
function louvreBox(b, base, x, width) {
  const y = TOP - 2 * FLOOR;
  const h = 2 * FLOOR + 3;
  for (let k = x - width / 2 + 0.12; k < x + width / 2; k += 0.22) b.add(base, k, y, 1.62, 0.08, h, 0.24, M.louvre);
  for (const k of [y - 0.1, y + h]) b.add(base, x, k, 0.9, width + 0.2, 0.2, 1.85, M.screen);
  for (const side of [-1, 1]) b.add(base, x + (side * (width + 0.1)) / 2, y, 1.62, 0.14, h, 0.3, M.screen);
}

// The beige piers stop two floors short of the roof; above them the frame is dark.
const PIER_TOP = (TOWER.floors - 2) * FLOOR;

function pier(b, base, x, width, depth) {
  b.add(base, x, GROUND, depth / 2 - 0.05, width, PIER_TOP, depth, M.pier);
  b.add(base, x, GROUND + PIER_TOP, depth / 2 - 0.2, width * 0.7, 2 * FLOOR + 1.6, depth - 0.3, M.screen);
}

/** One window with its dark ribbed panel, on every floor. */
function windowColumn(b, base, x, w) {
  const pane = Math.min(1.5, w * 0.55);
  const px = x - (w - pane) / 2;
  for (let f = 0; f < TOWER.floors; f++) {
    const y = GROUND + f * FLOOR;
    const glass = pick(rand() < 0.65 ? LIT_GLASS : DAY_GLASS);
    b.add(base, px, y + 0.8, 0.07, pane + 0.14, 1.84, 0.06, M.frame);
    b.add(base, px, y + 0.86, 0.1, pane, 1.72, 0.06, glass);
    b.add(base, px, y + 0.86, 0.15, 0.06, 1.72, 0.05, M.frame);
    b.add(base, x, y - 0.1, 0.2, w, 0.3, 0.42, M.screen);
    for (let k = px + pane / 2 + 0.16; k < x + w / 2; k += 0.17) b.add(base, k, y + 0.2, 0.16, 0.07, 2.7, 0.14, M.screen);
    if (f % 3 === 1 && rand() < 0.6) {
      b.add(base, px, y + 0.75, 0.42, pane + 0.1, 0.26, 0.3, M.screen);
      b.add(base, px, y + 0.3, 0.55, pane, 0.6, 0.22, M.leafy); // trailing planter
    }
  }
}

/** A balcony on every floor: deep beige slab, timber soffit, glass rail and a light under the edge. */
function balconyColumn(b, base, x, w) {
  for (let f = 0; f < TOWER.floors; f++) {
    const y = GROUND + f * FLOOR;
    b.add(base, x, y + 0.16, 0.03, w, 2.8, 0.08, M.screen);
    const panes = Math.max(2, Math.round(w / 2.4));
    for (let i = 0; i < panes; i++) {
      const gx = x - w / 2 + ((i + 0.5) * w) / panes;
      b.add(base, gx, y + 0.16, 0.1, w / panes - 0.3, 2.3, 0.08, pick(rand() < 0.6 ? LIT_GLASS : DAY_GLASS));
      b.add(base, gx, y + 0.16, 0.16, 0.06, 2.3, 0.06, M.frame);
    }
    b.add(base, x, y - 0.16, 0.75, w + 0.1, 0.34, 1.5, M.cream);
    b.add(base, x, y - 0.21, 1.46, w, 0.06, 0.08, M.glow);
    b.add(base, x, y + 2.78, 0.7, w, 0.06, 1.35, M.soffit);
    b.add(base, x, y + 0.18, 1.46, w, 0.95, 0.04, M.rail);
    b.add(base, x, y + 1.13, 1.46, w, 0.07, 0.09, M.frame);
    for (let k = 0; k < 3; k++) {
      if (rand() > 0.3) continue;
      const px = x + (rand() - 0.5) * (w - 1);
      b.add(base, px, y + 0.18, 1.1, 0.34, 0.34, 0.34, M.screen);
      b.add(base, px, y + 0.52, 1.1, 0.45, 0.45 + rand() * 0.5, 0.4, M.leafy);
    }
  }
}

/**
 * One open stretch of wall. A flat's balcony face reads, from the far end to its neighbour:
 * wide beige pier, dark window bay, slim pier, broad balcony, slim pier.
 */
function wall(b, rect, side, [from, to], balconyAt) {
  const [x1, y1, x2, y2] = rect;
  const horizontal = side === 'n' || side === 's';
  const fixed = { n: y1, s: y2, w: x1, e: x2 }[side];
  const [cx, cz] = horizontal ? site((from + to) / 2, fixed) : site(fixed, (from + to) / 2);
  const base = at(cx, 0, cz, FACING[side]);
  const length = Math.abs(site(to, 0)[0] - site(from, 0)[0]);
  // Position along this wall, seen from outside: left to right.
  const flip = side === 'n' || side === 'e' ? -1 : 1;
  const local = (p) => (flip * (p - (from + to) / 2) * length) / (to - from);
  const half = length / 2;
  const balcony = balconyAt !== undefined && balconyAt > from && balconyAt < to && length > 8;

  if (balcony) {
    const near = local(balconyAt) >= 0 ? 1 : -1; // the end next to the neighbouring flat
    const screen = side === 's' ? 1.1 : 0; // golden strip at the far end of the road frontage
    const wide = 1.9;
    const bay = Math.min(3.6, length * 0.28);
    const slim = 0.36;
    const span = length - screen - wide - bay - 2 * slim;
    let edge = half;
    const take = (width) => {
      const centre = near * (edge - width / 2);
      edge -= width;
      return centre;
    };
    const first = take(slim);
    pier(b, base, first, slim, 1.6);
    const bx = take(span);
    balconyColumn(b, base, bx, span);
    const second = take(slim);
    pier(b, base, second, slim, 1.6);
    // thin blades standing above the roof, as on the brochure's skyline
    for (const [x, rise] of [[first, 4.6], [second, 3.8]]) b.add(base, x, TOP - 2 * FLOOR, 1.25, 0.22, 2 * FLOOR + rise, 1.0, M.pier);
    const wx = take(bay);
    windowColumn(b, base, wx, bay);
    pier(b, base, take(wide), wide, 1.15);
    if (screen) jaali(b, base, take(screen), screen - 0.1, GROUND, TOWER.floors * FLOOR + 4.2);
    louvreBox(b, base, bx - near * span * 0.24, span * 0.5);
    louvreBox(b, base, wx, bay * 0.92);
    b.add(base, bx + near * span * 0.25, TOP + 2.3, 0.7, span * 0.5, 0.2, 1.5, M.cream); // open pergola
    crownTerrace({ b, M }, base, 0, length - 0.8, TOP - 2 * FLOOR, rand);
  } else {
    const wide = length > 6 ? 1.5 : 0.45;
    for (const s of [-1, 1]) pier(b, base, s * (half - wide / 2), wide, s > 0 ? 1.0 : 0.8);
    let a = -half + wide;
    const z = half - wide;
    if (z - a > 6.5) {
      jaali(b, base, (a + z) / 2, 1.2, GROUND, TOWER.floors * FLOOR + 3.8);
      windowColumn(b, base, (a + (a + z) / 2 - 0.6) / 2, (z - a) / 2 - 0.7);
      windowColumn(b, base, ((a + z) / 2 + 0.6 + z) / 2, (z - a) / 2 - 0.7);
    } else if (z - a > 1.8) windowColumn(b, base, (a + z) / 2, z - a - 0.2);
  }
  parapet({ b, M }, base, length, TOP + 0.3);
  // The light line where the tower meets the podium.
  b.add(base, 0, GROUND + 0.05, 0.6, length - 0.6, 0.06, 0.1, M.glow);
}

function tower(b, { flats, core }) {
  const fill = ([x1, y1, x2, y2], y, h, material, grow = 0) => {
    const [ax, az] = site(x1, y1);
    const [bx, bz] = site(x2, y2);
    b.add(at(0, 0, 0), (ax + bx) / 2, y, (az + bz) / 2, bx - ax + grow, h, bz - az + grow, material);
  };
  for (const rect of [...flats.map((f) => f.rect), core]) {
    fill(rect, GROUND, TOP - GROUND, M.infill);
    fill(rect, TOP, 0.3, M.cream, 0.4);
    fill(rect, TOP + 0.3, 0.03, M.roofTiles, -0.2);
    for (const side of ['n', 'e', 's', 'w']) {
      const f = flats.find((item) => item.rect === rect);
      for (const run of openRuns(rect, side)) wall(b, rect, side, run, f?.balcony === side ? f.along : undefined);
    }
  }
  stairHead({ b, M, origin: at(0, 0, 0) }, core, TOP + 0.3);
}

// ---------- greenery, vehicles, people ----------
const GLOWING = []; // foliage with a lamp under it
function instances(parent, geometry, material, list) {
  if (!list.length) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  list.forEach(({ matrix, color }, i) => {
    mesh.setMatrixAt(i, matrix);
    if (color) mesh.setColorAt(i, color);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

function place(x, y, z, sx, sy, sz, rotY = 0, rotX = 0, rotZ = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(rotX, rotY, rotZ, 'YXZ');
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

const TREES = treeModels();
const TREE_SKIN = treeMaterials();
const UPLIT_LEAF = TREE_SKIN.leaf.clone(); // foliage with a lamp under it
UPLIT_LEAF.onBeforeCompile = TREE_SKIN.leaf.onBeforeCompile;
GLOWING.push(UPLIT_LEAF);

/** Little five-petalled flowers dotted over the top of a unit bush. */
function flowers(rand) {
  const map = canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(32 + Math.cos(a) * 15, 32 + Math.sin(a) * 15, 15, 10, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#d9b02c';
    ctx.beginPath();
    ctx.arc(32, 32, 7, 0, Math.PI * 2);
    ctx.fill();
  });
  const at = new THREE.Vector3();
  const flat = new THREE.PlaneGeometry(0.15, 0.15);
  const parts = [];
  for (let i = 0; i < 40; i++) {
    at.set(rand() * 2 - 1, rand() * 1.1 - 0.1, rand() * 2 - 1).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), at);
    parts.push(flat.clone().applyQuaternion(turn).translate(at.x * 1.04, at.y * 1.04, at.z * 1.04));
  }
  return { geometry: mergeGeometries(parts), material: new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }) };
}

function planting(parent) {
  const trunks = [];
  const leaves = [];
  const fronds = [];
  const blooms = [];
  const stands = new Map(); // tree model -> instances of it
  const grow = (kind, x, z, y, s, hue, light, lit = false) => {
    const model = TREES[kind][Math.floor(rand() * TREES[kind].length)];
    const key = lit ? `${kind}-lit` : kind;
    const id = `${key}-${TREES[kind].indexOf(model)}`;
    if (!stands.has(id)) stands.set(id, { model, lit, list: [] });
    stands.get(id).list.push({
      matrix: place(x, y, z, s, s * (0.9 + rand() * 0.2), s, rand() * 6.28),
      color: new THREE.Color().setHSL(hue + rand() * 0.04, 0.62, light + rand() * light * 0.5),
    });
  };
  return {
    tree(x, z, s = 1, y = 0) {
      grow('round', x, z, y, s, 0.21 + rand() * 0.09, 0.05 + rand() * 0.055);
    },
    palm(x, z, h = 6) {
      trunks.push({ matrix: place(x, h / 2, z, 0.2, h, 0.2) });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + rand() * 0.3;
        fronds.push({
          matrix: place(x, h, z, 3, 3, 2.6 + rand() * 0.8, a, -0.5 + rand() * 0.6),
          color: new THREE.Color().setHSL(0.26, 0.5, 0.09 + rand() * 0.08),
        });
      }
    },
    /** Tiers of boughs narrowing to a point; the terrace ones are lit from below. */
    conifer(x, z, y, s, lit = false) {
      grow('conifer', x, z, y, s, lit ? 0.19 : 0.27, lit ? 0.22 : 0.09, lit);
    },
    /** Low, wide crown on leaning stems, like the frangipani in the brochure. */
    spreading(x, z, s = 1) {
      grow('spreading', x, z, 0, s, 0.26, 0.11);
    },
    shrub(x, z, s = 0.5, y = 0) {
      const matrix = place(x, y + s * 0.62, z, s, s * 0.8, s, rand() * 6);
      leaves.push({ matrix, color: new THREE.Color().setHSL(0.22 + rand() * 0.08, 0.6, 0.06 + rand() * 0.09) });
      // some are in flower: small blooms over the green, one colour to a bush
      if (rand() < 0.14) blooms.push({ matrix, color: new THREE.Color(['#d8508c', '#e0669a', '#f4efe2', '#e8a33c'][Math.floor(rand() * 4)]) });
    },
    build() {
      instances(parent, new THREE.CylinderGeometry(0.7, 1, 1, 7), std('#6b5138'), trunks);
      for (const { model, lit, list } of stands.values()) {
        instances(parent, model.wood, TREE_SKIN.bark, list.map(({ matrix }) => ({ matrix })));
        const crown = instances(parent, model.leaves, lit ? UPLIT_LEAF : TREE_SKIN.leaf, list);
        crown.userData.noAO = true; // cut-out leaves would shade as solid squares
      }
      const clump = foliage(rand);
      const palm = frond();
      for (const [shape, list] of [[clump, leaves], [flowers(rand), blooms], [palm, fronds]]) {
        const mesh = instances(parent, shape.geometry, shape.material, list);
        if (mesh) mesh.userData.noAO = true;
      }
    },
  };
}

const CAR_COLOURS = ['#f2f2f0', '#f2f2f0', '#b8bcc2', '#2c2f34', '#8c1f24', '#1f3f6b', '#6e737a'];
const CARS = carModels();
const CAR_SKIN = carMaterials();

function traffic(parent) {
  const fleets = CARS.map(() => []);
  return {
    car(x, z, heading) {
      const color = new THREE.Color(pick(CAR_COLOURS));
      fleets[Math.floor(rand() * CARS.length)].push({ matrix: at(x, 0, z, heading), color });
    },
    build() {
      fleets.forEach((list, i) => {
        for (const [part, geometry] of Object.entries(CARS[i])) {
          instances(parent, geometry, CAR_SKIN[part], part === 'paint' ? list : list.map(({ matrix }) => ({ matrix })));
        }
      });
    },
  };
}

// ---------- the project ----------
/** Laid out from the brochure's ground floor plan. North is -z; roads run along the west and south. */
let indoor = []; // materials of the rooms you can look into
export function buildProject(makeLabel) {
  seed = 7;
  const group = new THREE.Group();
  const labels = new THREE.Group();
  const b = boxBatch();
  const green = planting(group);
  const life = traffic(group);
  const origin = at(0, 0, 0);
  /** Box given by plan pixels, standing on height y. */
  const block = ([x1, y1, x2, y2], y, h, material) => {
    const [ax, az] = site(x1, y1);
    const [bx, bz] = site(x2, y2);
    b.add(origin, (ax + bx) / 2, y, (az + bz) / 2, bx - ax, h, bz - az, material);
  };

  const [minX, minZ] = site(119, 148);
  const [maxX, maxZ] = site(1143, 950);
  const plot = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, 0.2, maxZ - minZ), surface(std('#d8d2c8'), 'rectangular_paving', 2.4));
  plot.position.set((minX + maxX) / 2, 0.05, (minZ + maxZ) / 2);
  plot.receiveShadow = true;
  group.add(plot);

  buildPaving({ block: (...args) => block(...args), group });
  TOWERS.forEach((t) => tower(b, t));
  for (const t of TOWERS) {
    const [x, z] = site((t.core[0] + t.core[2]) / 2, (t.core[1] + t.core[3]) / 2);
    const tag = makeLabel(t.name, { height: 3 });
    tag.position.set(x, TOP + 11, z);
    labels.add(tag);
  }

  // Shop podium: shops 1-9 face the west road, shops 10-24 the south road.
  const west = [184, 237, 501, 737];
  const south = [184, 737, 1052, 885];
  // The dark band is notched like the solid part below, or it would cut through Tower A's lobby and stair.
  for (const rect of [[184, 237, 436, 737], [436, 237, 501, 306], [436, 447, 501, 670], south]) block(rect, 3.45, 1.0, M.dark);
  for (const rect of [west, south]) block(rect, 4.45, 0.15, M.grey); // open terrace over the shops, tiled below
  // Behind the shops the podium is solid; the strip along each road is left hollow for their interiors.
  // (notched where the lifts and stairs of Towers A and B stand)
  for (const rect of [[232, 237, 436, 737], [436, 237, 501, 306], [436, 479, 501, 640]]) block(rect, 0, 3.45, M.dark);
  block([232, 737, 1052, 838], 0, 3.45, M.dark);
  block([184, 237, 232, 238.5], 0, 3.45, M.dark); // end walls
  block([1050.5, 838, 1052, 885], 0, 3.45, M.dark);
  const shops = shopFitter({ b, group });
  podiumTerrace({ b, M, origin, green, tiles: M.roofTiles }, 4.6);
  openTerraces(group, { deck: M.deck, wall: M.cream, coping: M.dark, lamp: M.clubLight }, green, 4.64);
  // Lit conifers and round bushes alternate along the terrace.
  const terracePlant = (px, py, i, low = false) => {
    const [x, z] = site(px, py);
    const tub = low ? 0.3 : 0.5;
    b.add(origin, x, 4.6, z, low ? 0.6 : 1.2, tub, low ? 0.6 : 1.2, M.screen);
    if (i % 2) for (const [dx, dz] of [[-0.35, 0], [0.4, 0.15], [0, -0.3]]) green.shrub(x + dx * (low ? 0.5 : 1), z + dz * (low ? 0.5 : 1), low ? 0.38 : 0.75, 4.6 + tub - (low ? 0.05 : 0.1));
    else green.conifer(x, z, 4.6 + tub, low ? 0.55 : 1, true);
  };
  for (let px = 250, i = 0; px <= 1030; px += 65, i++) terracePlant(px, 866, i, px < 290);
  for (let py = 260, i = 0; py <= 730; py += 58, i++) terracePlant(203, py, i, true);

  /** A shop front, with its interior unless a neighbour's room already lies behind the glass. */
  const shopFront = (px, py, width, heading, i, inside = true) => {
    const [x, z] = site(px, py);
    const base = at(x, 0, z, heading);
    const glass = width - 0.5;
    // Raised shop floor reached by dark steps.
    for (const [depth, top] of [[0.45, 0.55], [0.75, 0.42], [1.05, 0.3], [1.35, 0.2]]) b.add(base, 0, 0.1, depth / 2, width, top - 0.05, depth, M.step);
    if (inside) shops.fit(base, heading, width, 3.2, TRADES[i % TRADES.length], i);
    // Clear glazing in slim dark frames, with a pair of long door handles.
    b.add(base, 0, 0.55, 0.06, glass, 2.8, 0.02, shops.clear);
    for (const k of [-glass / 2, -0.75, 0, 0.75, glass / 2]) b.add(base, k, 0.55, 0.1, 0.035, 2.8, 0.04, M.frame);
    b.add(base, 0, 2.75, 0.1, glass, 0.05, 0.04, M.frame);
    for (const k of [-0.1, 0.1]) b.add(base, k, 1.45, 0.14, 0.035, 0.7, 0.04, shops.handle);
    b.add(base, 0, 0.55, 0.1, glass, 0.07, 0.05, M.frame);
    b.add(base, -width / 2, 0.1, 0.22, 0.46, 3.3, 0.45, M.column);
    b.add(base, width / 2, 0.1, 0.18, 0.2, 3.3, 0.35, M.column);
    // Sign board with a warm light under it.
    b.add(base, 0, 3.35, 0.22, width, 1.05, 0.3, M.band);
    b.add(base, 0, 3.32, 0.4, width - 0.3, 0.06, 0.08, M.glow);
    // Terrace parapet: close timber slats, lit from behind, in a grey frame.
    b.add(base, 0, 4.5, 0.02, width, 1.2, 0.06, M.backlight);
    for (let k = -width / 2 + 0.12; k < width / 2; k += 0.17) b.add(base, k, 4.5, 0.22, 0.065, 1.2, 0.12, M.louvre);
    for (const y of [4.38, 5.7]) b.add(base, 0, y, 0.24, width, 0.13, 0.4, M.column);
    b.add(base, -width / 2, 3.35, 0.3, 0.18, 2.48, 0.45, M.column);
    const texture = sign(SHOPS[i % SHOPS.length], '#4a4542', '#fdf6e8', 512, 112, '500 60px Georgia, serif');
    plane(group, texture, Math.min(width - 0.5, 3.6), 0.68, x + Math.sin(heading) * 0.39, 3.9, z + Math.cos(heading) * 0.39, heading);
  };
  // Where each shop starts and ends along its road, read off the ground floor plan.
  const along = (edges, place) => edges.slice(1).forEach((end, i) => place((edges[i] + end) / 2, (end - edges[i]) / SCALE, i));
  along([237, 303, 352, 404, 456, 505, 572, 639, 689, 737], (py, width, i) => shopFront(184, py, width, -Math.PI / 2, i));
  shopFront(184, 811, 148 / SCALE, -Math.PI / 2, 12); // the corner shop
  shopFront(208, 885, 48 / SCALE, 0, 1, false); // its second window
  along([232, 305, 375, 425, 476, 527, 575, 621, 669, 717, 763, 811, 862, 913, 961, 1006, 1052], (px, width, i) => shopFront(px, 885, width, 0, i + 2));

  // Hollow plinth: columns with parking under the parts of the towers that have no shops below.
  for (const [x1, y1, x2, y2] of [[501, 237, 640, 586], [768, 486, 1062, 672]]) {
    for (let px = x1 + 6; px <= x2; px += (x2 - x1 - 12) / 3) {
      for (let py = y1 + 6; py <= y2; py += (y2 - y1 - 12) / 3) {
        // No column stands inside a lobby.
        const indoors = [[437, 377, 606, 444], [818, 620, 952, 736]].some(([a, c, d, e]) => px > a && px < d && py > c && py < e);
        if (indoors) continue;
        block([px - 3, py - 3, px + 3, py + 3], 0, 4.6, M.grey);
        block([px - 3.6, py - 3.6, px + 3.6, py + 3.6], 0, 0.95, M.dark); // stone guard at car height
        block([px - 3.8, py - 3.8, px + 3.8, py + 3.8], 0.95, 0.07, M.cream);
      }
    }
    // A plastered soffit with lines of light, so that the parking does not look up into bare dark slab.
    block([x1, y1, x2, y2], 4.5, 0.06, M.white);
    for (let px = x1 + 24; px < x2 - 10; px += 45) {
      for (let py = y1 + 20; py < y2 - 30; py += 62) block([px - 1, py, px + 1, py + 22], 4.47, 0.03, M.glow);
    }
  }
  for (const [px, py] of [[592, 255], [592, 290], [585, 323], [585, 478], [590, 543], [800, 537], [835, 537], [868, 537], [962, 537], [995, 537], [1026, 537], [812, 592], [1015, 590], [1015, 640]]) {
    life.car(...site(px, py), px > 700 && py < 560 ? 0 : Math.PI / 2);
  }

  buildClubhouse({ b, origin, block, group, green, plane, sign, M });
  for (let px = 300; px <= 1110; px += 62) if (px < 750 || px > 1050) green.tree(...site(px, 153), 0.8);
  for (let py = 190; py <= 640; py += 58) green.tree(...site(1139, py), 0.8);

  // Frontage: parking bays nose to the steps, with a tree in a planter between each pair.
  const streetTree = (px, py, i) => {
    const [x, z] = site(px, py);
    b.add(origin, x, 0.12, z, 1, 0.14, 1, M.kerb);
    green.shrub(x, z, 0.35, 0.2);
    if (i % 2) green.conifer(x, z, 0.2, 1.35, true); // uplit, as in the evening render
    else green.spreading(x, z, 1);
  };
  const bay = (px, py, heading) => {
    const [x, z] = site(px, py);
    if (rand() < 0.75) life.car(x, z, heading + (rand() < 0.5 ? 0 : Math.PI));
  };
  for (let px = 265, i = 0; px <= 1020; px += 84, i++) {
    streetTree(px, 922, i);
    for (const d of [28, 56]) if (px + d < 1035) bay(px + d, 932, 0);
  }
  for (let py = 270, i = 1; py <= 790; py += 84, i++) {
    if (py > 300) streetTree(146, py, i); // none in front of the gate and shop 1, as in the render
    for (const d of [28, 56]) bay(137, py + d, Math.PI / 2);
  }

  // Compound wall on the north and east; the gates, cabins, name walls and foyers.
  block([212, 144, 1145, 148], 0, 2.2, M.grey);
  block([1143, 144, 1147, 857], 0, 2.2, M.grey);
  // After dusk: light spilling from the shop windows, and pools under the frontage trees and name walls.
  const spill = [];
  for (let px = 215; px <= 1035; px += 34) spill.push([...site(px, 897), 4.2, 3.6]);
  for (let py = 260; py <= 860; py += 34) spill.push([...site(172, py), 3.6, 4.2]);
  lightPools(group, spill, 0.19, '#ffb968', 0.85);
  const trees = [];
  for (let px = 265; px <= 1020; px += 84) trees.push([...site(px, 922), 2.8, 2.8]);
  for (let py = 354; py <= 790; py += 84) trees.push([...site(146, py), 2.8, 2.8]);
  lightPools(group, trees, 0.2, '#e8d27a', 0.75);
  lightPools(group, [[...site(170, 160), 8, 5], [...site(1128, 902), 5, 8], [...site(162, 916), 9, 5]], 0.21, '#ffc37a', 0.6);
  indoor = [...shops.materials, ...buildEntrance({ b, origin, block, group, green }), ...buildRooms({ b, origin, block, group })];
  // Planter with the project name at the road corner.
  const [kx, kz] = site(150, 928);
  const corner = at(kx, 0, kz, -Math.PI / 4);
  b.add(corner, 0, 0, -0.1, 7.4, 0.8, 1.8, M.dark);
  b.add(corner, 0, 0, 0.82, 7, 1.55, 0.3, M.dark); // the name stands on its own wall, clear of the planting
  for (let k = -3; k <= 3; k += 0.7) green.shrub(kx + k * 0.7 + 0.15, kz + k * 0.7 - 0.15, 0.65, 0.7);
  plane(group, sign('GREEN LEGACY', '#34312f', '#e8c67c', 768, 128, '700 84px Georgia, serif'), 6.8, 1.15, kx - 0.71, 0.82, kz + 0.71, -Math.PI / 4);

  // Hedged medians and crossings on the two roads (their centres are 9 m outside the plot).
  const midZ = maxZ + 9;
  const midX = minX - 9;
  for (let x = minX + 8; x < maxX + 60; x += 2.4) {
    b.add(origin, x - 0.6, 0.06, midZ, 1.2, 0.3, 1.1, M.white2);
    b.add(origin, x + 0.6, 0.06, midZ, 1.2, 0.3, 1.1, M.step);
    b.add(origin, x, 0.36, midZ, 2.2, 0.45, 0.6, M.leafy);
    for (const side of [-0.45, 0.45]) {
      for (const y of [0.6, 1.1]) b.add(origin, x, y, midZ + side, 2.4, 0.06, 0.05, M.rails);
      for (let k = -1.2; k < 1.2; k += 0.3) b.add(origin, x + k, 0.36, midZ + side, 0.04, 0.8, 0.04, M.rails);
    }
  }
  for (let z = minZ - 40; z < maxZ - 8; z += 2.4) {
    b.add(origin, midX, 0.06, z - 0.6, 1.1, 0.3, 1.2, M.white2);
    b.add(origin, midX, 0.06, z + 0.6, 1.1, 0.3, 1.2, M.step);
    b.add(origin, midX, 0.36, z, 0.6, 0.45, 2.2, M.leafy);
    for (const side of [-0.45, 0.45]) {
      for (const y of [0.6, 1.1]) b.add(origin, midX + side, y, z, 0.05, 0.06, 2.4, M.rails);
      for (let k = -1.2; k < 1.2; k += 0.3) b.add(origin, midX + side, 0.36, z + k, 0.04, 0.8, 0.04, M.rails);
    }
  }
  for (let k = -7.5; k <= 7.5; k += 1.5) {
    b.add(origin, minX + 3, 0.085, midZ + k, 3, 0.02, 0.7, M.white2);
    b.add(origin, midX + k, 0.085, maxZ - 3, 0.7, 0.02, 3, M.white2);
  }
  green.palm(...site(1158, 952), 6.5);
  green.palm(...site(126, 137), 6.5);

  b.build(group);
  green.build();
  life.build();

  // The developer's picture of the neighbourhood, kept apart so the real map can replace it.
  const setting = new THREE.Group();
  const scenery = { b: boxBatch(), green: planting(setting), life: traffic(setting) };
  buildSetting({ ...scenery, origin, group: setting, M });
  scenery.b.build(setting);
  scenery.green.build();
  scenery.life.build();
  group.add(setting);
  roofDetails(group, TOP + 0.33, M.clubLight);
  const [toE, toW, toS, toN] = [Math.PI / 2, -Math.PI / 2, 0, Math.PI];
  cameras(group, [
    [272, 175, 2.55, toW], [1119, 806, 2.5, toS], // the two gates
    [214, 150, 2.5, toS], [1140, 150, 2.5, toW], [1140, 850, 2.5, toN], // compound wall
    [187, 884, 3.7, toW], [640, 887, 3.7, toS], [186, 520, 3.7, toW], // shop frontages
    [608, 383, 3.3, toE], [520, 671, 3.4, toN], [816, 622, 3.4, toW], // tower entrances
  ]);
  const basement = buildBasement({ traffic });
  cameras(basement, [[153, 546, 3, toE], [1030, 312, 3, toW], [700, 912, 3, toN]]);
  group.add(basement);
  return { group, labels, setting, basement };
}

// ---------- streets and neighbourhood ----------
function distanceToSegment(px, pz, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

const windowsTexture = () => canvasTexture(64, 64, (ctx) => {
  ctx.fillStyle = '#d8d0c2';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#5d6f80';
  ctx.fillRect(14, 14, 36, 34);
  ctx.fillStyle = '#b4a998';
  ctx.fillRect(0, 60, 64, 4);
}, [1 / 3.4, 1 / 3]);

/**
 * Add roads, water, parks and mapped buildings, then greenery, lights and traffic around them.
 * `shapes` are OpenStreetMap ways already converted to local metres.
 */
export function buildSurroundings(shapes, complex) {
  seed = 23;
  const group = new THREE.Group();
  const b = boxBatch();
  const green = planting(group);
  const life = traffic(group);
  const origin = at(0, 0, 0);
  const asphalt = surface(std('#a3a5a8'), 'asphalt_02', 5);
  const water = std('#3f7f9e', 0.05, { metalness: 0.75 });
  const park = std('#6f9a4a', 1);
  const windows = std('#ffffff', 0.8, { map: windowsTexture() });
  const roof = std('#a79f92', 0.95);
  const segments = [];
  const blocked = [];

  const flat = (pts, y, material, height) => {
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geometry = height
      ? new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
      : new THREE.ShapeGeometry(shape);
    const mesh = new THREE.Mesh(geometry, height ? [roof, material] : material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.castShadow = !!height;
    mesh.receiveShadow = true;
    group.add(mesh);
    const xs = pts.map((p) => p[0]);
    const zs = pts.map((p) => p[1]);
    blocked.push([Math.min(...xs) - 3, Math.min(...zs) - 3, Math.max(...xs) + 3, Math.max(...zs) + 3]);
  };

  const plotX = complex.position.x;
  const plotZ = complex.position.z;
  let roadIndex = 0;
  for (const { tags, pts } of shapes) {
    if (tags.highway && pts.length > 1) {
      // The two roads along the plot are 18 m wide on the brochure plan.
      const frontage = tags.highway === 'residential' && pts.some((p, i) => i && distanceToSegment(plotX, plotZ, pts[i - 1], p) < 60);
      const width = frontage ? 18 : ROAD_WIDTH[tags.highway] ?? 3;
      const y = 0.03 + (roadIndex++ % 7) * 0.004; // separate heights stop crossings flickering
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1];
        const [bx, bz] = pts[i];
        const length = Math.hypot(bx - ax, bz - az);
        if (!length) continue;
        const heading = -Math.atan2(bz - az, bx - ax);
        const mx = (ax + bx) / 2;
        const mz = (az + bz) / 2;
        b.add(origin, mx, y, mz, length + width * 0.4, 0.04, width, asphalt, heading);
        segments.push({ a: pts[i - 1], b: pts[i], width });
        if (width < 7) continue;
        const ux = (bx - ax) / length;
        const uz = (bz - az) / length;
        for (let s = 2; s < length - 2; s += 7) b.add(origin, ax + ux * s, y + 0.045, az + uz * s, 3, 0.01, 0.16, M.white2, heading);
        if (Math.hypot(mx - plotX, mz - plotZ) > 350) continue;
        // Kerbs, street lamps and moving cars near the project.
        for (const side of [-1, 1]) {
          b.add(origin, mx - uz * side * (width / 2 + 0.3), 0, mz + ux * side * (width / 2 + 0.3), Math.max(0, length - width), 0.22, 0.4, M.kerb, heading);
        }
        for (let s = 14; s < length; s += 30) {
          const x = ax + ux * s - uz * (width / 2 + 1);
          const z = az + uz * s + ux * (width / 2 + 1);
          b.add(origin, x, 0, z, 0.18, 7, 0.18, M.pole);
          b.add(origin, x + uz * 0.8, 6.9, z - ux * 0.8, 0.18, 0.14, 1.8, M.pole, heading);
          b.add(origin, x + uz * 1.6, 6.8, z - ux * 1.6, 0.5, 0.14, 0.5, M.lamp, heading);
        }
        for (let s = 10; s < length - 5; s += 22 + rand() * 40) {
          const lane = rand() < 0.5 ? 1 : -1;
          const cx = ax + ux * s - uz * lane * width * 0.22;
          const cz = az + uz * s + ux * lane * width * 0.22;
          // No car right in front of the street-view camera (see siteView).
          const eye = complex.rotation.y - 0.5;
          if (Math.hypot(cx - plotX - Math.sin(eye) * 112, cz - plotZ - Math.cos(eye) * 112) < 35) continue;
          life.car(cx, cz, Math.atan2(ux * lane, uz * lane));
        }
      }
    } else if (tags.natural === 'water' && pts.length > 2) {
      flat(pts, 0.12, water);
    } else if (tags.building && pts.length > 2 && !pts.some(([x, z]) => Math.hypot(x - plotX, z - plotZ) < 48)) {
      const levels = Number.parseInt(tags['building:levels'], 10);
      flat(pts, 0, windows, levels > 0 ? levels * FLOOR : 10);
    } else if (tags.leisure && pts.length > 2) {
      flat(pts, 0.07, park);
    }
  }

  // Scattered vegetation is decoration, not surveyed; it keeps clear of roads and buildings.
  const sin = Math.sin(complex.rotation.y);
  const cos = Math.cos(complex.rotation.y);
  // Keep the view from the front open: no scatter in the strip the street camera looks across.
  const inView = (x, z) => {
    const across = (x - plotX) * cos - (z - plotZ) * sin;
    const ahead = (x - plotX) * sin + (z - plotZ) * cos;
    return ahead > 0 && ahead < 130 && Math.abs(across) < 80;
  };
  const free = (x, z) => Math.hypot(x - plotX, z - plotZ) > 62 && !inView(x, z)
    && !blocked.some(([x1, z1, x2, z2]) => x > x1 && x < x2 && z > z1 && z < z2)
    && !segments.some((s) => distanceToSegment(x, z, s.a, s.b) < s.width / 2 + 3.5);
  for (let i = 0; i < 260; i++) {
    const cx = plotX + (rand() - 0.5) * 900;
    const cz = plotZ + (rand() - 0.5) * 900;
    for (let j = 0; j < 7; j++) {
      const x = cx + (rand() - 0.5) * 34;
      const z = cz + (rand() - 0.5) * 34;
      if (free(x, z)) (j < 4 ? green.tree(x, z, 0.7 + rand() * 0.7) : green.shrub(x, z, 0.7 + rand()));
    }
  }

  b.build(group);
  green.build();
  life.build();
  return group;
}

// ---------- ground, sky and light ----------
let duskSky = null;
/** Overcast blue dusk, as in the developer's evening renders. */
function blueDusk() {
  if (duskSky) return duskSky;
  let n = 5;
  const chance = () => (n = (n * 16807) % 2147483647) / 2147483647;
  duskSky = canvasTexture(2048, 1024, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    for (const [stop, colour] of [[0, '#1c3566'], [0.3, '#2f548c'], [0.45, '#587fb0'], [0.5, '#86a0c4'], [0.52, '#4a5568'], [1, '#2c323d']]) g.addColorStop(stop, colour);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 520; i++) {
      const x = chance() * 2048;
      const y = 150 + chance() * 340;
      const r = 30 + chance() * 100;
      const puff = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      const tone = chance() < 0.55 ? '48,70,108' : '150,172,205';
      puff.addColorStop(0, `rgba(${tone},${0.1 + chance() * 0.18})`);
      puff.addColorStop(1, `rgba(${tone},0)`);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(2.6, 0.7);
      ctx.fillStyle = puff;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, 7);
      ctx.fill();
      ctx.restore();
    }
  });
  duskSky.mapping = THREE.EquirectangularReflectionMapping;
  return duskSky;
}
export function buildEnvironment(renderer, scene, onError) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4800, 4800), surface(std('#b4c6a6'), 'aerial_grass_rock', 22));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;

  const sun = new THREE.DirectionalLight('#ffffff', 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 2;
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 500 });
  scene.add(ground, sun, sun.target);
  scene.background = new THREE.Color('#bfd0e2');
  scene.fog = new THREE.Fog('#c3ccd6', 300, 2000);
  let wanted = 'day';

  /** `facing` is the angle of the project's front, so the sun lights it. */
  function setTime(time, centre, facing) {
    const evening = time === 'evening';
    wanted = time;
    for (const g of NIGHT) g.visible = evening;
    // A damp, reflective road after dusk, as the render draws it.
    if (M.road) {
      Object.assign(M.road, { roughness: evening ? 0.45 : 1, metalness: evening ? 0.2 : 0 });
      M.road.color.set(evening ? '#4e474a' : '#8b8d92');
    }
    const azimuth = facing + (evening ? 1.1 : -0.85); // by day from the side, to model the facade

    const aim = (elevation) => {
      const direction = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - elevation, azimuth);
      sun.position.copy(direction).multiplyScalar(220).add(centre);
      sun.target.position.copy(centre);
    };
    aim(THREE.MathUtils.degToRad(evening ? 24 : 42));
    sun.color.set(evening ? '#9db4e0' : '#ffe6c2');
    sun.intensity = evening ? 1.6 : 4.4;
    scene.fog.color.set(evening ? '#8298b5' : '#c3ccd6');

    if (evening) {
      scene.background = scene.environment = blueDusk();
      scene.environmentIntensity = 1.7;
      scene.backgroundIntensity = 1.1;
    } else {
      loadSky(time).then((sky) => {
        if (wanted !== time) return;
        scene.background = sky.texture;
        scene.environment = sky.texture;
        scene.backgroundRotation.set(0, azimuth - sky.azimuth, 0);
        scene.environmentRotation.set(0, azimuth - sky.azimuth, 0);
        scene.environmentIntensity = 0.8; // less fill from the sky, so shade reads as shade
        scene.backgroundIntensity = 1;
        // no higher than a mid-morning sun, whose shadows are long enough to see
        aim(THREE.MathUtils.clamp(sky.elevation, THREE.MathUtils.degToRad(8), THREE.MathUtils.degToRad(36)));
      }).catch(onError);
    }

    const lamp = (material, colour, strength, map = null) => {
      material.emissive.set(evening ? colour : '#000000');
      material.emissiveIntensity = strength;
      if (material.emissiveMap !== (evening ? map : null)) {
        material.emissiveMap = evening ? map : null;
        material.needsUpdate = true;
      }
    };
    for (const m of LIT_GLASS) {
      lamp(m, '#ffe2b8', 1.05, LAMPLIT[LIT_GLASS.indexOf(m)]);
      m.metalness = evening ? 0.1 : 0.55;
    }
    lamp(M.pier, '#cf8450', 1.05, washTexture);
    lamp(M.louvre, '#ff9f4a', 0.6);
    lamp(M.mesh, '#e8a45c', 0.45);
    lamp(M.soffit, '#ff8c3a', 0.9);
    lamp(M.glow, '#ffc37a', 4);
    lamp(M.shop, '#ffd294', 1.3);
    for (const m of GLOWING) lamp(m, '#a4b53a', 0.28);
    CAR_SKIN.head.emissiveIntensity = evening ? 2.2 : 0;
    CAR_SKIN.tail.emissiveIntensity = evening ? 1.4 : 0;
    lamp(M.backlight, '#ffab55', 1.3);
    // the material's own colour or picture glows faintly, so the pattern is kept
    for (const { material, strength } of DUSK_FILL) lamp(material, material.map ? '#ffd2a1' : `#${material.color.getHexString()}`, strength, material.map);
    for (const m of indoor) m.emissiveIntensity = m.userData.glow * (evening ? 2.1 : 1);
    lamp(M.clubLight, '#ffc478', 2.4);
    lamp(M.farLit, '#ffc98a', 1.3);
    lamp(M.lawn, '#2c4a16', 0.45);
    if (M.verge) lamp(M.verge, '#2a4a18', 0.5);
    lamp(M.lamp, '#ffdf9e', 3);
    for (const m of signs) lamp(m, '#ffffff', 0.9, m.map);
    return evening ? 1.15 : 1.05; // exposure
  }

  return { setTime };
}
