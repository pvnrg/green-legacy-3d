// Furniture, fittings and lamps for a unit plan, placed in that plan's pixels (see flat.js).
// Positions follow the published plan; styles and finishes are matched by eye to the brochure's two interiors.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { surface, tiled } from './realism.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import * as fit from './fittings.js';
import * as soft from './furniture.js';
import * as joinery from './casework.js';
import { addDoors } from './doors.js';

const CEILING = 2.95;
let seed = 11;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function drawn(size, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
  }
  return t;
}

const weave = (color) => drawn(128, (ctx, n) => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < n; i += 2) {
    ctx.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,255,255'},${0.04 + rand() * 0.08})`;
    ctx.fillRect(i, 0, 1, n);
    ctx.fillRect(0, i, n, 1);
  }
}, 3);

const std = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
let weaveBumps;
const fabric = (color) => tiled(new THREE.MeshPhysicalMaterial({
  color: '#ffffff', roughness: 0.95, map: weave(color),
  normalMap: (weaveBumps ||= soft.weaveNormals()), normalScale: new THREE.Vector2(0.55, 0.55),
  sheen: 0.5, sheenRoughness: 0.8, sheenColor: new THREE.Color(color),
}), 0.4);
const wood = (color) => surface(std(color), 'wood_planks', 1.1, { relief: 0.25 });
const glow = (color, strength) => std(color, 0.5, { emissive: color, emissiveIntensity: strength });

/** What a mirror shows: the warm room opposite, softly. With no real reflection it would read as a black disc. */
function reflected() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [at, colour] of [[0, '#d8cdbb'], [0.2, '#b7a48c'], [0.62, '#8d7a66'], [0.64, '#4a423b'], [1, '#2e2a27']]) sky.addColorStop(at, colour);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 256);
  ctx.filter = 'blur(5px)';
  for (const [x, y, w, h, colour] of [[22, 62, 46, 112, '#6b4a34'], [150, 55, 62, 96, '#e9e4d8'], [178, 55, 5, 96, '#3a302a'], [78, 128, 66, 34, '#b9a084'], [104, 18, 4, 46, '#3a302a'], [96, 60, 20, 14, '#ffe6bd']]) {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Polished stone with drifting veins, two joints per repeat. */
export function stoneTexture(base, vein, seedValue, mottle = 1) {
  let n = seedValue * 977;
  const chance = () => (n = (n * 16807) % 2147483647) / 2147483647;
  return drawn(1024, (ctx, size) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 260; i++) {
      const x = chance() * size;
      const y = chance() * size;
      const r = 30 + chance() * 130;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tone = chance() < 0.5 ? '0,0,0' : '255,255,255';
      g.addColorStop(0, `rgba(${tone},${0.06 * mottle})`);
      g.addColorStop(1, `rgba(${tone},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.strokeStyle = vein;
    for (let i = 0; i < 46; i++) {
      let x = chance() * size;
      let y = chance() * size;
      let a = chance() * 6.28;
      ctx.globalAlpha = 0.08 + chance() * (i < 8 ? 0.55 : 0.22);
      ctx.lineWidth = 0.6 + chance() * (i < 8 ? 2.6 : 1.2);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 40; k++) {
        a += (chance() - 0.5) * 1.1;
        x += Math.cos(a) * 14;
        y += Math.sin(a) * 14;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000';
    for (const k of [0, size / 2]) {
      ctx.fillRect(k, 0, 2, size);
      ctx.fillRect(0, k, size, 2);
    }
    ctx.globalAlpha = 1;
  }, 1);
}

/** Grout lines over a stone picture 1.2 m across: tiles 1200 wide and 600 high, each with a caught edge. */
function grouted(texture, colour) {
  const ctx = texture.image.getContext('2d');
  const size = texture.image.width;
  for (const k of [0, size / 2, size]) {
    ctx.fillStyle = colour;
    ctx.fillRect(0, k - 2, size, 4);
    ctx.fillRect(k - 2, 0, k === size / 2 ? 0 : 4, size);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, k + 2, size, 2);
  }
  return texture;
}

/** Glossy brick-bond tiles for the kitchen wall. */
function subwayTexture() {
  return drawn(512, (ctx, n) => {
    ctx.fillStyle = '#bdb6aa';
    ctx.fillRect(0, 0, n, n);
    for (let row = 0; row < 8; row++) {
      for (let col = -1; col < 4; col++) {
        ctx.fillStyle = ['#eeeae2', '#e9e4db', '#f1ede6'][(row + col + 3) % 3];
        ctx.fillRect(col * 128 + (row % 2) * 64 + 2, row * 64 + 2, 124, 60);
      }
    }
  }, 1);
}

/** The grey-and-white tile of nested diamonds on the brochure's balcony. */
export function diamondTexture() {
  return drawn(512, (ctx, n) => {
    ctx.fillStyle = '#efebe3';
    ctx.fillRect(0, 0, n, n);
    ctx.strokeStyle = '#77736e';
    ctx.lineWidth = 17;
    ctx.lineJoin = 'miter';
    // Nested diamonds round the middle and round each corner, so that tiles lock together.
    for (const [cx, cy] of [[n / 2, n / 2], [0, 0], [n, 0], [0, n], [n, n]]) {
      for (let r = 24; r < n / 2; r += 38) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.stroke();
      }
    }
  }, 1);
}

export function furnish(plan) {
  const { ppm: PX_PER_M, toM } = plan;
  seed = 11;
  const items = new THREE.Group(); // stands on the floor or hangs on walls
  const overhead = new THREE.Group(); // ceiling fixtures and anything that would block the layout view
  const lamps = new THREE.Group();

  const M = {
    oak: wood('#d9ae86'), walnut: wood('#8f6a50'), teak: wood('#ffd9b4'),
    chevron: std('#ffffff', 0.95, {
      map: drawn(128, (ctx, n) => {
        ctx.fillStyle = '#e4ded3';
        ctx.fillRect(0, 0, n, n);
        ctx.strokeStyle = '#3a3836';
        ctx.lineWidth = 7;
        for (let y = -16; y < n + 16; y += 20) {
          ctx.beginPath();
          for (let x = 0; x <= n; x += 16) ctx.lineTo(x, y + (x % 32 ? 14 : 0));
          ctx.stroke();
        }
      }),
    }),
    lacquer: std('#efece6', 0.35), white: std('#fbfaf7', 0.25), ceramic: std('#ffffff', 0.08),
    steel: std('#c9ccd1', 0.25, { metalness: 0.9 }), black: std('#141518', 0.3, { metalness: 0.4 }),
    screen: std('#07080a', 0.06, { metalness: 0.6 }), mirror: std('#dfe7ea', 0.02, { metalness: 1, emissive: '#ffffff', emissiveMap: reflected(), emissiveIntensity: 0.75 }),
    glass: std('#cfe6ee', 0.03, { metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false }),
    granite: std('#ffffff', 0.15, {
      map: drawn(256, (ctx, n) => {
        ctx.fillStyle = '#2d2e31';
        ctx.fillRect(0, 0, n, n);
        for (let i = 0; i < 2600; i++) {
          ctx.fillStyle = ['#56585e', '#1a1b1d', '#8d8f94', '#6b5f55'][Math.floor(rand() * 4)];
          ctx.fillRect(rand() * n, rand() * n, 1 + rand() * 2.5, 1 + rand() * 2.5);
        }
      }),
    }),
    sofa: fabric('#d3c5b4'), hide: std('#b08a66', 0.5), slat: std('#c08a55', 0.42), slatBack: std('#6b4628', 0.6), cushion: fabric('#a9552e'), cushion2: fabric('#5f5a53'),
    mattress: fabric('#f4f1ea'), duvet: fabric('#d8cdbd'), upholstery: fabric('#c9b8a2'), taupe: fabric('#8b6f62'), green: fabric('#2f6b4f'),
    curtain: fabric('#b7ac9d'), sheer: std('#fbf8f2', 0.9, { transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }),
    leather: std('#a9825f', 0.45), copper: std('#b9744a', 0.25, { metalness: 0.9 }), greige: std('#cfc6ba', 0.55),
    marbleTop: std('#ffffff', 0.08, { map: stoneTexture('#e8e3da', '#8d8478', 5) }), sage: std('#7e8f70', 0.8),
    crystal: std('#ffffff', 0.02, { metalness: 0.4, transparent: true, opacity: 0.35, depthWrite: false }), bulb: glow('#ffd59a', 3.5), leaf: std('#3f6b32', 0.8), pot: std('#b7653f', 0.8), brass: std('#c9a467', 0.3, { metalness: 0.9 }),
    // Glazed tiles to lintel height and a vitrified kitchen slab, as the brochure specifies.
    tile: tiled(std('#ffffff', 0.12, { map: grouted(stoneTexture('#ddd5c8', '#b5a996', 7, 0.3), '#8f877b') }), 1.2),
    darkTile: tiled(std('#ffffff', 0.1, { map: grouted(stoneTexture('#4a4542', '#cfc4b4', 9, 0.45), '#1d1b1a') }), 1.2),
    slab: tiled(std('#ffffff', 0.06, { map: stoneTexture('#e9e5de', '#9a9086', 11) }), 2),
    flute: std('#8a7666', 0.08, { metalness: 0.5, transparent: true, opacity: 0.45, depthWrite: false }),
    subway: tiled(std('#ffffff', 0.12, { map: subwayTexture() }), 0.6),
    towel: fabric('#e9e2d5'), amber: std('#8a4b1e', 0.15), basinSteel: std('#8d9196', 0.35, { metalness: 0.9 }),
    chilli: std('#a8321f', 0.4), turmeric: std('#d79a1e', 0.45), lentil: std('#b06a3c', 0.6),
    gloss: new THREE.MeshPhysicalMaterial({ color: '#e4dbcd', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.12 }),
    glazed: new THREE.MeshPhysicalMaterial({ color: '#05070a', roughness: 0.04, metalness: 0.2, clearcoat: 1 }),
    stone: std('#ffffff', 0.12, { map: stoneTexture('#ebe6dd', '#8d8478', 17, 0.35) }), smoke: std('#6e655c', 0.4),
    lampshade: glow('#ffd9a0', 0.8), led: glow('#ffe7c2', 2.4), cove: glow('#ffcf8f', 2.2),
    duskGlow: std('#2a2622', 0.5, { emissive: '#ffbc6e', emissiveIntensity: 0 }), // strips switched on after dusk
  };
  M.chevron.map.wrapS = M.chevron.map.wrapT = THREE.RepeatWrapping;
  M.chevron.map.repeat.set(5, 5); // the soft shapes are textured in metres
  // `plain` is the walkthrough furnished from the unit plan pages: their colours, and only what they draw.
  const plain = plan.style === 'plan';
  if (plain) {
    const peach = std('#eed9c8', 0.7);
    const tan = fabric('#d0a586');
    const cream = fabric('#f4f0dc');
    const white = std('#f7f6f3', 0.45);
    Object.assign(M, {
      teak: peach, oak: peach, marbleTop: peach, slat: peach, slatBack: peach, hide: peach, walnut: std('#c9b39c', 0.6),
      sofa: tan, cushion: tan, cushion2: tan, green: tan, chevron: cream, duvet: cream, taupe: peach,
      upholstery: fabric('#eed9c8'), leather: white, greige: white, curtain: fabric('#e9e4d6'),
      slab: std('#c9caca', 0.3), tile: std('#e6e3df', 0.2), darkTile: std('#dcd8d3', 0.2), pot: std('#cfcabb', 0.8), leaf: std('#6f8757', 0.8),
    });
  }
  M.case = plain ? std('#f7f6f3', 0.45) : M.teak; // wardrobes and kitchen units are white on the plans
  // upright walnut veneer on the kitchen units, from a photograph
  M.kitchenFront = tiled(surface(std('#f0b48a', 1), 'american_walnut_veneer', 1.1, { relief: 0.15 }), 1.1, true);

  const geometries = new Map();
  const rounded = (w, h, d, r) => {
    const key = [w, h, d, r].map((v) => v.toFixed(3)).join();
    if (!geometries.has(key)) {
      geometries.set(key, r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d));
    }
    return geometries.get(key);
  };

  function add(parent, geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  /** Box of w x h x d metres standing at height `base`, centred on plan pixel (px, py). */
  function box(material, px, py, w, h, d, base = 0, r = 0.012, parent = items) {
    const [x, z] = toM(px, py);
    return add(parent, rounded(w, h, d, r), material, x, base + h / 2, z);
  }
  function cyl(material, px, py, top, bottom, h, base = 0, parent = items) {
    const [x, z] = toM(px, py);
    return add(parent, new THREE.CylinderGeometry(top, bottom, h, 28), material, x, base + h / 2, z);
  }
  const m = (px) => px / PX_PER_M;
  const kit = { toM, items, overhead, ppm: PX_PER_M };
  const duskSpots = {}; // where the drawing room and balcony lamps go after dusk

  const shadowMap = drawn(128, (ctx, n) => {
    const g = ctx.createRadialGradient(n / 2, n / 2, n * 0.2, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
  });
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });
  /** Soft darkening where a piece meets the floor. */
  function contact(px, py, w, d) {
    const [x, z] = toM(px, py);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.35, d * 1.35), shadowMaterial);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.006, z);
    items.add(mesh);
  }

  function legs(material, px, py, w, d, h, size = 0.045) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        box(material, px + sx * ((w / 2 - size) * PX_PER_M), py + sz * ((d / 2 - size) * PX_PER_M), size, h, size);
      }
    }
  }

  M.art = std('#ffffff', 0.8, {
    map: drawn(256, (ctx, n) => {
      ctx.fillStyle = '#f1ece2';
      ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = '#b79b86';
      ctx.beginPath();
      ctx.roundRect(40, 46, 150, 40, 20);
      ctx.fill();
      ctx.fillStyle = '#d8cfc2';
      ctx.beginPath();
      ctx.arc(120, 180, 48, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#35312d';
      ctx.fillRect(56, 90, 8, 60);
      ctx.fillRect(74, 90, 5, 34);
    }),
  });
  const rugs = new Map();
  /** A flecked, close-woven rug in the given colour. */
  function rugOf(color) {
    if (!rugs.has(color)) {
      const map = drawn(256, (ctx, n) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, n, n);
        for (let i = 0; i < 9000; i++) {
          ctx.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,255,255'},${0.08 + rand() * 0.2})`;
          ctx.fillRect(rand() * n, rand() * n, 1 + rand() * 6, 1.5);
        }
      });
      rugs.set(color, std('#ffffff', 1, { map }));
    }
    return rugs.get(color);
  }

  // Which way each direction letter points, in plan pixels.
  const AXIS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  /** Build a piece in its own frame: `across` its width, `back` towards its headboard or wall. */
  function frame([x1, y1, x2, y2], dir) {
    const px = (x1 + x2) / 2;
    const py = (y1 + y2) / 2;
    const [ax, ay] = AXIS[dir];
    const sideways = dir === 'e' || dir === 'w';
    const width = sideways ? m(y2 - y1) : m(x2 - x1);
    const depth = sideways ? m(x2 - x1) : m(y2 - y1);
    const spot = (across, back) => [px + (ax * back - ay * across) * PX_PER_M, py + (ay * back + ax * across) * PX_PER_M];
    return {
      px, py, width, depth, spot,
      part(material, across, back, w, h, d, base, r, parent) {
        const [x, y] = spot(across, back);
        return box(material, x, y, sideways ? d : w, h, sideways ? w : d, base, r, parent);
      },
    };
  }

  // ---------- bedrooms ----------
  function bed([rect, dir]) {
    const f = frame(rect, dir);
    const { width: w, depth: d } = f;
    contact(f.px, f.py, m(rect[2] - rect[0]), m(rect[3] - rect[1]));
    // grey-green rug under the foot of the bed
    if (!plain) f.part(rugOf('#8f9b93'), 0, -d * 0.28, w + 0.7, 0.012, d * 0.75, 0, 0);
    if (!plain) soft.bed(kit, [f.px, f.py], dir, w, d, M);
    else {
    f.part(M.upholstery, 0, 0, w + 0.08, 0.3, d + 0.04, 0.03, 0.05);
    f.part(M.mattress, 0, 0, w - 0.06, 0.18, d - 0.1, 0.32, 0.08);
    f.part(M.duvet, 0, -d * 0.14, w - 0.01, 0.08, d * 0.7, 0.45, 0.04);
    f.part(M.taupe, 0, -d * 0.29, w + 0.01, 0.022, 0.55, 0.52, 0.01); // throw
    f.part(M.taupe, w / 2 + 0.012, -d * 0.29, 0.016, 0.34, 0.5, 0.2, 0.006); // hanging over the side
    f.part(M.cushion, -w * 0.18, -d * 0.36, w * 0.55, 0.02, 0.3, 0.541, 0.008);
    // pillows, then a row of smaller cushions in front of them
    f.part(M.cushion, w / 2 + 0.024, -d * 0.36, 0.014, 0.26, 0.3, 0.3, 0.006);
    for (const s of [-1, 1]) f.part(M.cushion2, s * w * 0.23, d / 2 - 0.2, w * 0.42, 0.42, 0.14, 0.48, 0.07).rotation.z = 0;
    for (const s of [-1, 1]) f.part(M.mattress, s * w * 0.24, d / 2 - 0.34, w * 0.36, 0.34, 0.13, 0.49, 0.065);
    f.part(M.upholstery, 0, d / 2 + 0.01, w + 0.4, 1.02, 0.09, 0, 0.04);
    }
    if (plain) return;
    // a line of light round the foot of the bed, on after dusk
    for (const s of [-1, 1]) f.part(M.duskGlow, s * (w / 2 + 0.02), -0.12, 0.012, 0.012, d - 0.3, 0.035, 0);
    f.part(M.duskGlow, 0, -d / 2 - 0.02, w - 0.1, 0.012, 0.012, 0.035, 0);
    // painted panel, framed print and a warm line of light on the wall behind
    f.part(M.sage, -(w / 2 + 0.02), d / 2 + 0.014, 0.3, 2.9, 0.012, 0, 0, overhead);
    f.part(M.black, -w * 0.08, d / 2 + 0.006, 0.66, 0.86, 0.02, 1.25, 0.004, overhead);
    f.part(M.art, -w * 0.08, d / 2 - 0.008, 0.62, 0.82, 0.012, 1.27, 0, overhead);
    f.part(M.cove, 0, d / 2 - 0.006, w + 0.3, 0.02, 0.03, 2.72, 0, overhead);
    // hanging cone lamp beside the bed
    const [lx, ly] = f.spot(w / 2 + 0.16, d / 2 - 0.45);
    cyl(M.black, lx, ly, 0.008, 0.008, 1.45, CEILING - 1.45, overhead);
    cyl(M.lampshade, lx, ly, 0.04, 0.14, 0.32, CEILING - 1.74, overhead);
    const [hx, hz] = toM(lx, ly);
    const hoop = add(overhead, new THREE.TorusGeometry(0.2, 0.008, 8, 32, Math.PI * 1.4), M.black, hx, CEILING - 1.56, hz);
    hoop.rotation.set(0, dir === 'n' || dir === 's' ? 0 : Math.PI / 2, -Math.PI * 0.7);
  }
  function sideTable([x1, y1, x2, y2]) {
    const px = (x1 + x2) / 2;
    const py = (y1 + y2) / 2;
    const w = Math.min(m(x2 - x1), 0.55);
    const d = Math.min(m(y2 - y1), 0.55);
    if (!plain) { // drawers face the way the nearest bed's foot points
      const near = [...plan.beds].sort(([a], [b]) => Math.hypot((a[0] + a[2]) / 2 - px, (a[1] + a[3]) / 2 - py) - Math.hypot((b[0] + b[2]) / 2 - px, (b[1] + b[3]) / 2 - py))[0];
      const turned = near && (near[1] === 'e' || near[1] === 'w');
      return joinery.nightstand(kit, [px, py], turned ? d : w, turned ? w : d, near?.[1] ?? 'n', M);
    }
    box(M.teak, px, py, w, 0.42, d, 0.06, 0.11);
    box(M.black, px, py, w + 0.006, 0.008, d - 0.2, 0.27, 0);
    box(M.black, px, py, w - 0.2, 0.008, d + 0.006, 0.27, 0);
    box(M.marbleTop, px, py, w - 0.04, 0.025, d - 0.04, 0.48, 0.008);
    box(M.black, px, py, w - 0.12, 0.08, d - 0.12, 0, 0.02);
    cyl(M.ceramic, px, py, 0.025, 0.055, 0.13, 0.485);
    for (let i = 0; i < (plain ? 0 : 9); i++) {
      const stem = box(M.duvet, px + (rand() - 0.5) * 0.1 * PX_PER_M, py + (rand() - 0.5) * 0.1 * PX_PER_M, 0.018, 0.22 + rand() * 0.12, 0.018, 0.59, 0.008);
      stem.rotation.set((rand() - 0.5) * 0.7, 0, (rand() - 0.5) * 0.7);
    }
  }
  function wardrobe([rect, dir]) {
    const f = frame(rect, dir);
    if (!plain) return joinery.wardrobe(kit, [f.px, f.py], dir, f.width, f.depth, M);
    f.part(M.case, 0, 0, f.width, 2.3, f.depth, 0);
    f.part(M.case, 0, 0, f.width, 0.64, f.depth, 2.3, 0.006, overhead);
    const doors = Math.max(2, Math.round(f.width / 0.5));
    const each = (f.width - 0.08) / doors;
    for (let i = 0; i < doors; i++) {
      const across = -f.width / 2 + 0.04 + each * (i + 0.5);
      f.part(M.greige, across, -f.depth / 2 - 0.008, each - 0.008, 2.2, 0.02, 0.06, 0.003);
      f.part(M.greige, across, -f.depth / 2 - 0.008, each - 0.008, 0.6, 0.02, 2.29, 0.003, overhead);
      f.part(M.black, across + (i % 2 ? -1 : 1) * (each / 2 - 0.025), -f.depth / 2 - 0.024, 0.018, 1.35, 0.016, 0.72, 0.004);
    }
  }
  function dresser([rect, dir]) { // rounded walnut unit with the television on it
    const f = frame(rect, dir);
    if (!plain) {
      f.part(M.duskGlow, 0, -f.depth / 2 + 0.09, f.width - 0.2, 0.012, 0.012, 0.03, 0); // under the television unit
      return joinery.dresser(kit, [f.px, f.py], dir, f.width, f.depth, M);
    }
    f.part(M.teak, 0, 0, f.width, 0.46, f.depth, 0.1, 0.11);
    f.part(M.greige, 0.04, -f.depth / 2 - 0.003, f.width - 0.3, 0.36, 0.012, 0.15, 0.004);
    for (const s of [-1, 1]) f.part(M.black, s * (f.width / 2 - 0.14), 0, 0.04, 0.1, f.depth - 0.08, 0);
    f.part(M.black, 0, 0, 0.22, 0.05, 0.12, 0.56, 0.01);
    f.part(M.screen, 0, 0.02, Math.min(f.width * 0.85, 1), 0.56, 0.035, 0.62, 0.008);
    cyl(M.copper, ...f.spot(f.width / 2 - 0.1, -0.04), 0.035, 0.035, 0.18, 0.56);
  }
  plan.beds.forEach(bed);
  plan.sideTables.forEach(sideTable);
  plan.wardrobes.forEach(wardrobe);
  plan.dressers.forEach(dresser);

  // ---------- drawing room ----------
  function sofa([rect, dir], cushions) {
    const f = frame(rect, dir);
    const { width: length, depth } = f;
    contact(f.px, f.py, m(rect[2] - rect[0]), m(rect[3] - rect[1]));
    if (!plain) return soft.sofa(kit, [f.px, f.py], dir, length, depth, [...cushions, M.cushion2, M.chevron], M);
    f.part(M.hide, 0, 0, length, 0.2, depth, 0.1, 0.04);
    f.part(M.hide, 0, depth / 2 - 0.07, length, 0.46, 0.14, 0.28, 0.06);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.part(M.walnut, sx * (length / 2 - 0.08), sz * (depth / 2 - 0.08), 0.05, 0.1, 0.05, 0);
    const seats = Math.max(2, Math.round(length / 0.65));
    const each = (length - 0.16) / seats;
    for (let i = 0; i < seats; i++) {
      const across = -length / 2 + 0.08 + each * (i + 0.5);
      f.part(M.sofa, across, -0.06, each - 0.012, 0.14, depth - 0.14, 0.3, 0.065);
      f.part(M.sofa, across, depth / 2 - 0.19, each - 0.03, 0.34, 0.15, 0.42, 0.075);
    }
    for (const s of [-1, 1]) f.part(M.sofa, s * (length / 2 - 0.05), -0.02, 0.1, 0.32, depth - 0.05, 0.28, 0.045);
    cushions.forEach((material, i) => f.part(material, (i ? 1 : -1) * (length / 2 - 0.3), depth / 2 - 0.3, 0.34, 0.32, 0.11, 0.45, 0.055));
  }
  (() => {
    const [x1, y1, x2, y2] = plan.coffee;
    const px = (x1 + x2) / 2;
    const py = (y1 + y2) / 2;
    const r = Math.min(m(x2 - x1), m(y2 - y1)) / 2 + 0.06;
    if (plain) { // the plans draw a rectangular table
      const [w, d] = [m(x2 - x1), m(y2 - y1)];
      box(M.marbleTop, px, py, w, 0.05, d, 0.33, 0.012);
      legs(M.walnut, px, py, w - 0.06, d - 0.06, 0.33);
      return;
    }
    box(rugOf('#9a9289'), px, py, 1.9, 0.012, 1.55, 0, 0);
    joinery.coffeeTable(kit, [px, py], r, M);
  })();
  plan.sofas.forEach((s) => sofa(s, [M.cushion, M.mattress]));
  if (plan.chaise) { // chaise with a rust throw, at the balcony end
    const [x1, y1, x2, y2] = plan.chaise;
    const px = (x1 + x2) / 2;
    const py = (y1 + y2) / 2;
    const w = m(x2 - x1);
    const d = m(y2 - y1);
    contact(px, py, w, d);
    if (!plain) soft.chaise(kit, [px, py], w, d, M);
    else {
    box(M.hide, px, py, w, 0.2, d, 0.1, 0.04);
    box(M.sofa, px, py, w - 0.03, 0.15, d - 0.03, 0.29, 0.07);
    box(M.cushion, px, py - d * 0.1 * PX_PER_M, w + 0.02, 0.025, 0.42, 0.44, 0.012).rotation.y = 0.18;
    }
  }

  function plant(px, py, s = 1, parent = items) {
    cyl(M.pot, px, py, 0.14 * s, 0.1 * s, 0.3 * s, 0, parent);
    const [x, z] = toM(px, py);
    const blade = soft.leafGeometry();
    const skin = M.leaf.clone();
    skin.side = THREE.DoubleSide;
    for (let i = 0; i < 34; i++) {
      const leaf = add(parent, blade, skin, x + (rand() - 0.5) * 0.1 * s, (0.28 + (i / 34) * 0.55) * s, z + (rand() - 0.5) * 0.1 * s);
      leaf.scale.setScalar((0.2 + rand() * 0.14) * s);
      leaf.rotation.set(-0.2 - (i / 34) * 0.9, i * 2.4 + rand(), (rand() - 0.5) * 0.6, 'YXZ');
    }
  }
  if (plain) {
    const f = frame(...plan.tv);
    f.part(M.teak, 0, 0, f.width, 0.45, f.depth, 0.05, 0.01);
    f.part(M.screen, 0, f.depth / 2 - 0.05, Math.min(1.28, f.width - 0.15), 0.72, 0.04, 0.8, 0.008);
  } else { // television wall: fine timber slats to the ceiling and a floating unit
    const f = frame(...plan.tv);
    const length = f.width;
    f.part(M.slatBack, 0, f.depth / 2 - 0.012, length, 2.82, 0.012, 0.05, 0, overhead);
    for (let across = -length / 2 + 0.02; across < length / 2; across += 0.055) f.part(M.slat, across, f.depth / 2 - 0.03, 0.03, 2.82, 0.03, 0.05, 0.005, overhead);
    joinery.mediaWall(kit, [f.px, f.py], plan.tv[1], length, f.depth, M);
    plant(...f.spot(-length / 2 + 0.05, -0.3), 0.7);
    // lines of light up the ends of the slats and along the floor under the unit, on after dusk
    for (const s of [-1, 1]) f.part(M.duskGlow, s * (length / 2 - 0.008), f.depth / 2 - 0.05, 0.014, 2.76, 0.012, 0.07, 0, overhead);
    f.part(M.duskGlow, 0, f.depth / 2 - 0.05, length - 0.08, 0.012, 0.012, 0.056, 0);
    /** A lamp `out` metres in front of the slats. */
    const before = (across, out, height, colour, strength, reach) => {
      const [x, z] = toM(...f.spot(across, f.depth / 2 - out));
      return [x, height, z, colour, strength, reach];
    };
    duskSpots.Drawing = [
      before(-length * 0.3, 0.3, 2.4, '#ffb76a', 0.7, 2.6), // washing down the slats
      before(length * 0.3, 0.3, 2.4, '#ffb76a', 0.7, 2.6),
      before(0, 0.3, 0.2, '#ffa955', 0.3, 1.6), // under the floating unit
    ];
  }
  if (plan.feature) { // a gilded disc in a moulded panel, on the wall behind the last sofa
    const [rect, dir] = plan.feature;
    const f = frame(rect, dir);
    const back = f.depth / 2 - 0.015;
    for (const s of [-1, 1]) f.part(M.greige, s * 0.62, back, 0.035, 1.3, 0.02, 1, 0.006, overhead);
    for (const base of [1, 2.265]) f.part(M.greige, 0, back, 1.275, 0.035, 0.02, base, 0.006, overhead);
    const [x, z] = toM(...f.spot(0, f.depth / 2 - 0.04));
    const gold = std('#e6bd62', 0.38, { metalness: 0.6, emissive: new THREE.Color('#4a3410'), map: drawn(256, (ctx, n) => {
      ctx.fillStyle = '#d8b566';
      ctx.fillRect(0, 0, n, n);
      for (let i = 0; i < 420; i++) {
        ctx.strokeStyle = rand() < 0.5 ? '#fbe3a4' : '#9c7a35';
        ctx.beginPath();
        ctx.moveTo(n * 0.72, n * 0.3);
        const a = rand() * 6.28;
        ctx.lineTo(n / 2 + Math.cos(a) * n, n / 2 + Math.sin(a) * n);
        ctx.stroke();
      }
    }) });
    const disc = add(overhead, new THREE.CylinderGeometry(0.4, 0.4, 0.05, 48), gold, x, 1.65, z);
    disc.rotation.set(Math.PI / 2, 0, 0);
    disc.rotation.y = 0;
    if (dir === 'e' || dir === 'w') disc.rotation.set(0, 0, Math.PI / 2);
  }

  // ---------- dining ----------
  /** Rounded leather chair on thin black legs. */
  function chair(px, py, backX, backY, material = M.leather) {
    if (!plain) return soft.chair(kit, [px, py], backX, backY, material, M);
    cyl(material, px, py, 0.23, 0.22, 0.09, 0.41);
    const [x, z] = toM(px, py);
    const centre = Math.atan2(backX, backY);
    const shell = add(items, new THREE.CylinderGeometry(0.25, 0.24, 0.3, 24, 1, true, centre - 1.9, 3.8), material, x, 0.64, z);
    shell.material = material.clone();
    shell.material.side = THREE.DoubleSide;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(M.black, px + sx * 0.15 * PX_PER_M, py + sz * 0.15 * PX_PER_M, 0.02, 0.42, 0.02, 0, 0.006);
  }
  (() => {
    const [[x1, y1, x2, y2], end] = plan.dining;
    const px = (x1 + x2) / 2;
    const py = (y1 + y2) / 2;
    const w = m(x2 - x1);
    const d = m(y2 - y1);
    contact(px, py, w, d);
    if (!plain) joinery.diningTable(kit, [px, py], w, d, [-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx * 0.32, sz * (d / 2 - 0.19)])), M);
    else {
      box(M.marbleTop, px, py, w, 0.035, d, 0.74, 0.008);
      box(M.oak, px, py, w - 0.1, 0.06, d - 0.1, 0.68, 0.008);
      legs(M.oak, px, py, w - 0.08, d - 0.08, 0.68, 0.06);
    }
    for (const s of [-1, 1]) {
      chair(px + s * 0.32 * PX_PER_M, y1 - 0.02 * PX_PER_M, 0, -1);
      chair(px + s * 0.32 * PX_PER_M, y2 + 0.02 * PX_PER_M, 0, 1);
    }
    const out = end === 'e' ? 1 : -1;
    if (!plain) chair(out > 0 ? x2 + 0.05 * PX_PER_M : x1 - 0.05 * PX_PER_M, py, out, 0);
    if (plain) return;
    // cluster of glass pendants over the table
    for (let i = 0; i < 9; i++) {
      const gx = px + ((i - 4) * (w / 10) + (rand() - 0.5) * 0.06) * PX_PER_M;
      const gy = py + (rand() - 0.5) * 0.3 * PX_PER_M;
      const height = 1.65 + rand() * 0.55;
      cyl(M.black, gx, gy, 0.003, 0.003, CEILING - height, height, overhead).castShadow = false;
      const [x, z] = toM(gx, gy);
      add(overhead, new THREE.SphereGeometry(0.065, 20, 14), M.crystal, x, height, z);
      add(overhead, new THREE.SphereGeometry(0.018, 10, 8), M.bulb, x, height, z).castShadow = false;
    }
  })();

  // ---------- kitchen ----------
  plan.counters.forEach(([rect, dir], i) => {
    const f = frame(rect, dir);
    if (i > 0 && plain) { // the store: a platform with four jars on it
      f.part(M.case, 0, 0, f.width - 0.02, 0.86, f.depth - 0.04, 0, 0.008);
      f.part(M.slab, 0, 0, f.width, 0.045, f.depth, 0.86, 0.006);
      const r = Math.min(f.depth * 0.3, f.width / 10);
      for (let k = 0; k < 4; k++) cyl(M.white, ...f.spot((k - 1.5) * (f.width / 4), 0), r, r, 0.32, 0.905);
      return;
    }
    if (i > 0) return crockery(f);
    // honey-timber base units with a pale slab platform
    const front = plain ? M.case : M.kitchenFront;
    f.part(front, 0, 0.04, f.width - 0.02, 0.82, f.depth - 0.1, 0.06, 0.008);
    f.part(M.black, 0, 0.08, f.width - 0.04, 0.06, f.depth - 0.16, 0, 0);
    f.part(M.slab, 0, 0, f.width, 0.045, f.depth, 0.88, 0.006);
    f.part(M.tile, 0, f.depth / 2 - 0.008, f.width, 1.18, 0.012, 0.92, 0, overhead); // tiles to the lintel
    const units = Math.max(1, Math.round(f.width / 0.56));
    const each = f.width / units;
    for (let k = 0; k < units; k++) {
      const across = -f.width / 2 + each * (k + 0.5);
      f.part(front, across, -f.depth / 2 + 0.08, each - 0.012, 0.74, 0.02, 0.1, 0.004);
      f.part(M.black, across, -f.depth / 2 + 0.062, each * 0.55, 0.014, 0.016, 0.76, 0);
      // cream wall cabinets, with a line of light under them
      f.part(M.greige, across, f.depth / 2 - 0.19, each - 0.01, 0.72, 0.34, 1.6, 0.006, overhead);
      f.part(M.black, across + (k % 2 ? -1 : 1) * (each / 2 - 0.04), f.depth / 2 - 0.368, 0.016, 0.42, 0.012, 1.68, 0.003, overhead);
      f.part(M.greige, across, f.depth / 2 - 0.19, each - 0.01, 0.6, 0.34, 2.33, 0.006, overhead);
    }
    f.part(M.cove, 0, f.depth / 2 - 0.19, f.width - 0.08, 0.012, 0.03, 1.585, 0, overhead);
    f.part(M.duskGlow, 0, -f.depth / 2 + 0.1, f.width - 0.06, 0.012, 0.012, 0.046, 0); // along the foot of the units
  });
  /** A tall dark-framed unit with fluted glass and lit shelves, as beside the dining table in the render. */
  function crockery(f) {
    const w = f.width - 0.02;
    const d = Math.min(f.depth, 0.45);
    const back = f.depth / 2 - d / 2;
    f.part(M.teak, 0, back, w, 0.12, d, 0, 0.004);
    f.part(M.slatBack, 0, f.depth / 2 - 0.012, w, 2.4, 0.015, 0.12, 0, overhead);
    for (const s of [-1, 1]) f.part(M.black, s * (w / 2 - 0.015), back, 0.03, 2.4, d, 0.12, 0.004, overhead);
    for (let level = 0; level <= 5; level++) {
      const h = 0.12 + level * 0.47;
      f.part(M.black, 0, back, w, 0.025, d, h, 0.003, overhead);
      if (level === 5) break;
      f.part(M.led, 0, back - d / 2 + 0.06, w - 0.1, 0.008, 0.012, h + 0.45, 0, overhead);
      for (let k = 0; k < 4; k++) {
        const [x, y] = f.spot((k - 1.5) * (w / 4.6), back + 0.05);
        const tall = 0.1 + rand() * 0.18;
        cyl(k % 2 ? M.ceramic : M.copper, x, y, 0.04, 0.05, tall, h + 0.025, overhead);
      }
    }
    for (let across = -w / 2 + 0.05; across < w / 2 - 0.03; across += 0.045) f.part(M.flute, across, back - d / 2 + 0.01, 0.028, 2.32, 0.016, 0.15, 0.006, overhead);
    f.part(M.black, 0, back - d / 2 - 0.005, 0.03, 2.35, 0.02, 0.14, 0.003, overhead);
  }
  if (!plain) {
    fit.kitchen(kit, plan, M);
    fit.fridge(kit, plan.fridge, M);
  } else { // sink, tap, hob and chimney, along the main counter
    const [, dir] = plan.counters[0];
    const around = ([px, py]) => frame([px - 1, py - 1, px + 1, py + 1], dir);
    const sink = around(plan.sink);
    sink.part(M.steel, 0, 0, 0.56, 0.012, 0.44, 0.92, 0.005);
    sink.part(M.black, 0, 0, 0.44, 0.006, 0.34, 0.933, 0.002);
    cyl(M.steel, ...sink.spot(0, 0.24), 0.015, 0.02, 0.28, 0.92);
    sink.part(M.steel, 0, 0.16, 0.025, 0.025, 0.18, 1.18, 0.008);
    const hob = around(plan.hob);
    hob.part(M.screen, 0, 0, 0.72, 0.02, 0.44, 0.92, 0.006);
    for (const s of [-0.2, 0.2]) {
      cyl(M.steel, ...hob.spot(s, 0), 0.09, 0.09, 0.02, 0.94);
      cyl(M.black, ...hob.spot(s, 0), 0.05, 0.05, 0.035, 0.94);
    }
    hob.part(M.black, 0, 0.02, 0.74, 0.07, 0.5, 1.53, 0.012, overhead); // chimney hood
    hob.part(M.steel, 0, 0.1, 0.26, 0.9, 0.24, 1.6, 0.01, overhead);
    const fridge = frame(...plan.fridge);
    fridge.part(M.case, 0, 0, Math.min(fridge.width, 0.75), 1.8, Math.min(fridge.depth, 0.65), 0, 0.05);
    fridge.part(M.black, 0, -Math.min(fridge.depth, 0.65) / 2 - 0.002, Math.min(fridge.width, 0.75) - 0.02, 0.008, 0.008, 1.18, 0);
    for (const [h, base] of [[0.4, 1.28], [0.55, 0.55]]) fridge.part(M.black, -0.22, -Math.min(fridge.depth, 0.65) / 2 - 0.02, 0.025, h, 0.02, base, 0.008);
  }

  /** White counter, bowl basin, round lit mirror and a slatted panel: the render's wash corner. */
  function vanity(f, width, deep, wood) {
    const back = f.depth / 2;
    if (!plain) f.part(M.slatBack, 0, back - 0.006, width, 2.5, 0.008, 0, 0, overhead);
    for (let across = -width / 2 + 0.03; !plain && across < width / 2 - 0.01; across += 0.065) {
      f.part(M.lacquer, across, back - 0.018, 0.04, 2.5, 0.02, 0, 0.006, overhead);
    }
    for (const s of plain ? [] : [-0.3, 0.3]) f.part(M.copper, s * width, back - 0.032, 0.012, 2.5, 0.012, 0, 0.002, overhead);
    const front = back - deep / 2 - 0.02;
    f.part(wood, 0, front, width - 0.04, 0.3, deep - 0.04, 0.52, 0.012);
    f.part(M.black, 0, back - deep - 0.004, width * 0.4, 0.014, 0.014, 0.76, 0);
    f.part(M.slab, 0, front, width, 0.045, deep, 0.82, 0.008);
    f.part(M.cove, 0, front, width - 0.1, 0.008, deep - 0.12, 0.505, 0);
    const bowl = f.spot(0, front - 0.01);
    cyl(M.ceramic, ...bowl, 0.2, 0.15, 0.12, 0.865);
    cyl(M.brass, ...f.spot(0, back - 0.07), 0.012, 0.015, 0.24, 0.865);
    f.part(M.brass, 0, back - 0.12, 0.018, 0.018, 0.12, 1.09, 0.006);
    const turn = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 }[f.dir];
    const radius = Math.min(0.32, width / 2 - 0.02);
    for (const [r, material, lift] of [[radius + 0.035, M.cove, 0.04], [radius, M.mirror, 0.05]]) {
      const [x, z] = toM(...f.spot(0, back - lift));
      add(overhead, new THREE.CircleGeometry(r, 48), material, x, 1.55, z).rotation.y = turn;
    }
    f.part(M.black, 0, back - 0.07, radius * 2.1, 0.012, 0.06, 1.24, 0.002, overhead);
  }
  {
    const [rect, dir] = plan.cabinet;
    const f = Object.assign(frame(rect, dir), { dir });
    if (plain) f.part(M.case, 0, 0, f.width - 0.04, 0.86, f.depth - 0.04, 0, 0.01); // a white unit beside the fridge
    else vanity(f, f.width - 0.04, Math.min(f.depth - 0.04, 0.45), M.slatBack);
  }

  // ---------- toilets and wash ----------
  const at = (px, py, dir) => frame([px - 1, py - 1, px + 1, py + 1], dir);
  // Tiles on every wall of the toilets and wash, dark on the shower wall, stopping at door openings.
  for (const room of plan.rooms.filter((r) => /toilet|Wash/i.test(r.name))) {
    const [x1, y1, x2, y2] = room.area;
    const shower = plan.showers.find(([px, py]) => px > x1 && px < x2 && py > y1 && py < y2);
    const skin = 0.012 * PX_PER_M;
    for (const [wall, a, b, line] of [['n', x1, x2, y1], ['s', x1, x2, y2], ['w', y1, y2, x1], ['e', y1, y2, x2]]) {
      const flat = wall === 'n' || wall === 's';
      const gaps = [...plan.doors, ...plan.windows]
        .map(([dx1, dy1, dx2, dy2]) => (flat ? [dx1, dx2, dy1, dy2] : [dy1, dy2, dx1, dx2]))
        .filter(([, , near, far]) => line > near - 12 && line < far + 12)
        .sort((p, q) => p[0] - q[0]);
      let from = a;
      for (const [start, end] of [...gaps, [b, b]]) {
        const to = Math.min(start, b);
        if (to - from > 4) {
          const inward = wall === 'n' || wall === 'w' ? 1 : -1;
          const [c, across] = [(from + to) / 2, line + (inward * skin) / 2];
          box(shower && shower[2] === wall ? M.darkTile : M.tile, flat ? c : across, flat ? across : c,
            flat ? m(to - from) : 0.012, 2.15, flat ? 0.012 : m(to - from), 0, 0, overhead);
        }
        from = Math.max(from, end);
      }
    }
  }
  if (!plain) {
    for (const spot of plan.toilets) fit.toilet(kit, plan, spot, M);
    for (const spot of plan.basins) fit.basin(kit, plan, spot, M);
    for (const spot of plan.showers) fit.shower(kit, plan, spot, M);
    fit.washer(kit, plan.washer, M);
  } else {
    plan.toilets.forEach(([px, py, dir]) => {
      const f = at(px, py, dir);
      cyl(M.ceramic, ...f.spot(0, -0.07), 0.17, 0.12, 0.38);
      const seat = cyl(M.ceramic, ...f.spot(0, -0.07), 0.19, 0.19, 0.035, 0.38);
      seat.scale[dir === 'e' || dir === 'w' ? 'x' : 'z'] = 1.25;
      f.part(M.ceramic, 0, 0.22, 0.42, 0.42, 0.17, 0.34, 0.05);
      f.part(M.brass, 0, 0.12, 0.18, 0.1, 0.012, 0.95, 0.004); // flush plate
    });
    plan.basins.forEach(([px, py, dir]) => vanity(Object.assign(at(px, py, dir), { dir, depth: 0.4 }), 0.6, 0.36, M.teak));
    plan.showers.forEach(([px, py, dir]) => {
      const f = at(px, py, dir);
      f.part(M.brass, 0, 0.02, 0.022, 1.0, 0.022, 1.1, 0.008);
      f.part(M.brass, 0, -0.13, 0.022, 0.022, 0.3, 2.1, 0.008);
      cyl(M.brass, ...f.spot(0, -0.28), 0.11, 0.11, 0.025, 2.07);
      f.part(M.brass, 0.12, 0.02, 0.07, 0.07, 0.03, 1.1, 0.02);
    });
    {
      const [px, py, dir] = plan.washer;
      const f = at(px, py, dir);
      f.part(M.white, 0, 0, 0.58, 0.85, 0.56, 0, 0.04);
      const [x, z] = toM(...f.spot(0, -0.29));
      const turn = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 }[dir];
      add(items, new THREE.TorusGeometry(0.17, 0.035, 12, 32), M.steel, x, 0.42, z).rotation.y = turn;
      const [gx, gz] = toM(...f.spot(0, -0.285));
      add(items, new THREE.CircleGeometry(0.16, 32), M.screen, gx, 0.42, gz).rotation.y = turn;
    }
  }

  // ---------- balcony, doors, curtains ----------
  const area = (name) => plan.rooms.find((r) => r.name === name).area;
  if (!plain) balcony(); // the plans leave the balcony clear
  /** As in the brochure's render: two rope-weave lounge chairs round a low table, monsteras, timber ceiling. */
  function balcony() {
    const rope = std('#8d877d', 0.85);
    const print = std('#ffffff', 0.95, {
      map: drawn(256, (ctx, n) => {
        ctx.fillStyle = '#e8e2d6';
        ctx.fillRect(0, 0, n, n);
        ctx.strokeStyle = '#26241f';
        ctx.lineWidth = 11;
        for (const [cx, cy] of [[70, 80], [190, 190]]) {
          for (let r = 16; r <= 76; r += 22) {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0.3, 5.2);
            ctx.stroke();
          }
        }
      }),
    });
    print.map.wrapS = print.map.wrapT = THREE.RepeatWrapping;
    print.map.repeat.set(3, 3);
    /** A lounge chair at plan pixel (px, py); `turn` 0 puts its back towards +y. */
    function lounger(px, py, turn) {
      const chairGroup = new THREE.Group();
      const [x, z] = toM(px, py);
      chairGroup.position.set(x, 0, z);
      chairGroup.rotation.y = turn;
      items.add(chairGroup);
      const part = (material, lx, ly, lz, w, h, d, r = 0.008) => add(chairGroup, rounded(w, h, d, r), material, lx, ly, lz);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const leg = add(chairGroup, new THREE.CylinderGeometry(0.026, 0.017, 0.27, 12), M.teak, sx * 0.27, 0.135, sz * 0.26);
        leg.rotation.set(-sz * 0.1, 0, sx * 0.1);
      }
      add(chairGroup, soft.softGeometry(0.66, 0.05, 0.62, { round: 0.02, puff: 0, crease: 0 }), M.teak, 0, 0.28, 0);
      add(chairGroup, soft.softGeometry(0.56, 0.11, 0.56, { round: 0.05, puff: 0.14, crease: 0.004 }), M.upholstery, 0, 0.36, -0.03);
      add(chairGroup, soft.softGeometry(0.5, 0.12, 0.32, { round: 0.055, puff: 0.2, crease: 0.005 }), M.upholstery, 0, 0.57, 0.2).rotation.x = -Math.PI / 2 + 0.2;
      add(chairGroup, soft.softGeometry(0.3, 0.1, 0.28, { round: 0.045, puff: 0.15, pinch: 0.55 }), print, 0.1, 0.52, 0.1).rotation.set(-Math.PI / 2 + 0.22, -0.25, 0.1, 'YXZ');
      // a curved frame wound with rope: low at the front of the arms, rising to the back
      const shape = (t) => { // t from one arm's front (-1), round the back, to the other's (1)
        const a = t * 2.1;
        const rise = Math.max(0, Math.cos(t * 1.45)) ** 1.5;
        return [new THREE.Vector3(Math.sin(a) * 0.35, 0.56 + 0.22 * rise, Math.cos(a) * 0.34), new THREE.Vector3(Math.sin(a) * 0.31, 0.3, Math.cos(a) * 0.3)];
      };
      const rail = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => shape(i / 12 - 1)[0]));
      add(chairGroup, new THREE.TubeGeometry(rail, 72, 0.02, 10), M.teak, 0, 0, 0);
      for (let i = 0; i <= 54; i++) {
        const [top, foot] = shape(i / 27 - 1);
        const span = top.clone().sub(foot);
        const strand = add(chairGroup, new THREE.CylinderGeometry(0.0055, 0.0055, span.length(), 6), rope, ...foot.clone().addScaledVector(span, 0.5).toArray());
        strand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize());
      }
    }
    const leafShape = new THREE.Shape(); // a broad monstera leaf with a few narrow splits
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.12, -0.04, 0.16, 0.07);
    for (const [x, y] of [[0.05, 0.1], [0.165, 0.12], [0.15, 0.17], [0.04, 0.16], [0.13, 0.22]]) leafShape.lineTo(x, y);
    leafShape.quadraticCurveTo(0.08, 0.28, 0, 0.3);
    leafShape.quadraticCurveTo(-0.08, 0.28, -0.13, 0.22);
    for (const [x, y] of [[-0.04, 0.16], [-0.15, 0.17], [-0.165, 0.12], [-0.05, 0.1], [-0.16, 0.07]]) leafShape.lineTo(x, y);
    leafShape.quadraticCurveTo(-0.12, -0.04, 0, 0);
    const leafGeometry = new THREE.ShapeGeometry(leafShape, 10);
    const leafPoints = leafGeometry.attributes.position;
    for (let i = 0; i < leafPoints.count; i++) { // the tip droops and the halves fold up from the midrib
      leafPoints.setZ(i, 0.9 * leafPoints.getY(i) ** 2 - 0.22 * Math.abs(leafPoints.getX(i)));
    }
    leafGeometry.computeVertexNormals();
    const leafSkins = ['#2e5a2b', '#3b6b31', '#264c27'].map((c) => std(c, 0.42, { side: THREE.DoubleSide }));
    const stalk = std('#4c6b33', 0.7);
    function monstera(px, py, s) {
      cyl(M.copper, px, py, 0.16 * s, 0.11 * s, 0.36 * s);
      cyl(M.copper, px, py, 0.17 * s, 0.17 * s, 0.025, 0.36 * s - 0.02); // rim
      cyl(M.walnut, px, py, 0.145 * s, 0.145 * s, 0.012, 0.362 * s); // soil
      const [x, z] = toM(px, py);
      for (let i = 0; i < 17; i++) { // every leaf on its own arching stem, the young ones upright in the middle
        const around = i * 2.4 + rand() * 0.6;
        const age = 1 - i / 17;
        const reach = (0.05 + age * 0.1 + rand() * 0.04) * s;
        const height = (0.55 + (1 - age) * 0.45 + rand() * 0.14) * s;
        const out = (d, y) => new THREE.Vector3(x + Math.sin(around) * d, y, z + Math.cos(around) * d);
        const stem = new THREE.CatmullRomCurve3([out(0.02 * s, 0.36 * s), out(reach * 0.45, height * 0.82), out(reach, height)]);
        add(items, new THREE.TubeGeometry(stem, 14, 0.0055 * s, 5), stalk, 0, 0, 0);
        const leaf = add(items, leafGeometry, leafSkins[i % 3], ...out(reach, height).toArray());
        leaf.scale.setScalar((0.6 + age * 0.45 + rand() * 0.15) * s);
        leaf.rotation.set(0.7 + age * 0.9 + rand() * 0.25, around, (rand() - 0.5) * 0.5, 'YXZ');
      }
    }

    const [x1, y1, x2, y2] = area('Balcony');
    const px = (x1 + x2) / 2; // the railing is on the x1 side
    const py = (y1 + y2) / 2;
    lounger(px + 0.06 * PX_PER_M, py - 0.86 * PX_PER_M, Math.PI - 0.5);
    lounger(px + 0.06 * PX_PER_M, py + 0.86 * PX_PER_M, 0.5);
    monstera(x1 + 0.22 * PX_PER_M, y1 + 0.2 * PX_PER_M, 0.9);
    monstera(x1 + 0.22 * PX_PER_M, y2 - 0.2 * PX_PER_M, 1);
    // daylight coming over the railing
    panel('#fff1dc', 3, m(y2 - y1) - 0.2, 1.7, [toM(x1 + 0.05 * PX_PER_M, py)[0], 1.9, toM(px, py)[1]], [toM(x2, py)[0], 0.3, toM(px, py)[1]]);
    // after dusk, the balcony's own warm light takes over
    panel('#ffb76b', 0, m(y2 - y1) * 0.6, 0.35, [toM(px, py)[0], CEILING - 0.06, toM(px, py)[1]], [toM(px, py)[0], 0, toM(px, py)[1]], 'dusk');
    // a timber slat screen on one end wall, and a lantern on the other
    for (let x = x1 + 0.16 * PX_PER_M; x < x2 - 0.06 * PX_PER_M; x += 0.075 * PX_PER_M) box(M.walnut, x, y1 + 0.035 * PX_PER_M, 0.045, CEILING - 0.05, 0.035, 0, 0.008, overhead);
    box(M.black, px, y2 - 0.035 * PX_PER_M, 0.11, 0.24, 0.05, 1.62, 0.01, overhead);
    box(M.lampshade, px, y2 - 0.07 * PX_PER_M, 0.07, 0.18, 0.04, 1.65, 0.012, overhead);
    // round jute rug and a low table with a dark stone top on a brass frame
    const tx = px - 0.05 * PX_PER_M;
    cyl(rugOf('#d6c9ae'), tx, py, 0.52, 0.52, 0.01);
    cyl(std('#3b3b3e', 0.08, { map: stoneTexture('#3b3b3e', '#cfc8bd', 13) }), tx, py, 0.31, 0.31, 0.025, 0.42);
    cyl(M.brass, tx, py, 0.315, 0.315, 0.018, 0.405);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) box(M.brass, tx + dx * 0.24 * PX_PER_M, py + dy * 0.24 * PX_PER_M, 0.02, 0.4, 0.02, 0.01, 0.004);
    cyl(M.steel, tx - 0.1 * PX_PER_M, py - 0.06 * PX_PER_M, 0.045, 0.06, 0.18, 0.445); // jug and cups
    for (const [dx, dy] of [[-0.14, 0.12], [0.02, -0.18]]) cyl(M.black, tx + dx * PX_PER_M, py + dy * PX_PER_M, 0.03, 0.028, 0.07, 0.445);
    box(M.mattress, tx + 0.09 * PX_PER_M, py + 0.06 * PX_PER_M, 0.19, 0.018, 0.25, 0.445, 0.004).rotation.y = 0.35; // open book
    // a candle lantern on the table, and lines of light at the foot of the screen and the railing
    cyl(M.duskGlow, tx + 0.13 * PX_PER_M, py - 0.08 * PX_PER_M, 0.022, 0.022, 0.07, 0.447).castShadow = false;
    cyl(M.glass, tx + 0.13 * PX_PER_M, py - 0.08 * PX_PER_M, 0.045, 0.045, 0.13, 0.445).castShadow = false;
    box(M.duskGlow, px, y1 + 0.065 * PX_PER_M, m(x2 - x1) - 0.14, 0.014, 0.014, 0.012, 0);
    box(M.duskGlow, x1 + 0.1 * PX_PER_M, py, 0.014, 0.014, m(y2 - y1) - 0.1, 0.012, 0);
    const at = (x, y, height, colour, strength, reach) => {
      const [wx, wz] = toM(x, y);
      return [wx, height, wz, colour, strength, reach];
    };
    duskSpots.Balcony = [
      at(px, y2 - 0.2 * PX_PER_M, 1.72, '#ffb15e', 1.1, 2.4), // the wall lantern
      at(tx + 0.13 * PX_PER_M, py - 0.08 * PX_PER_M, 0.66, '#ff9a3c', 0.18, 1.2), // the candle
      at(px, y1 + 0.3 * PX_PER_M, 0.3, '#ffa955', 0.3, 1.4), // the foot of the screen
    ];
    // timber ceiling with a cream edge beam, as above the render's balcony
    const deep = m(x2 - x1);
    for (let y = y1 + 0.05 * PX_PER_M; y < y2; y += 0.11 * PX_PER_M) box(M.walnut, px, y, deep, 0.03, 0.09, CEILING - 0.035, 0.004, overhead).castShadow = false;
    box(M.greige, x1 + 0.08 * PX_PER_M, py, 0.14, 0.2, m(y2 - y1), CEILING - 0.23, 0.006, overhead).castShadow = false;
    for (const s of [-1, 1]) cyl(M.led, px, py + s * 0.9 * PX_PER_M, 0.05, 0.05, 0.012, CEILING - 0.048, overhead).castShadow = false;
  }

  addDoors(items, plan, plain ? M.walnut : null);
  // Curtains on the room side of bedroom windows and the drawing room's sliding door.
  const dressed = plan.rooms.filter((r) => /^(Bedroom|Drawing)/.test(r.name));
  for (const [x1, y1, x2, y2] of [...plan.windows, ...plan.doors]) {
    const sideways = y2 - y1 > x2 - x1;
    const length = m(sideways ? y2 - y1 : x2 - x1);
    const isWindow = plan.windows.some((w) => w[0] === x1 && w[1] === y1);
    if (!isWindow && length < 2) continue; // ordinary doors
    const reach = 0.15 * PX_PER_M;
    for (const side of [-1, 1]) {
      const px = (x1 + x2) / 2 + (sideways ? side * reach : 0);
      const py = (y1 + y2) / 2 + (sideways ? 0 : side * reach);
      if (!dressed.some(({ area: [a, b, c, d] }) => px > a && px < c && py > b && py < d)) continue;
      const step = 0.09;
      for (const end of [-1, 1]) {
        if (!plain) {
          const at = end * (length / 2 + 0.025) * PX_PER_M;
          soft.curtain(kit, sideways ? [px, py + at] : [px + at, py], sideways, 0.36, M.curtain);
          continue;
        }
        for (let i = 0; i < 4; i++) {
          const along = end * (length / 2 + 0.16 - i * step);
          const wave = (i % 2) * 0.035;
          const [x, z] = toM(px + (sideways ? side * wave * PX_PER_M : along * PX_PER_M), py + (sideways ? along * PX_PER_M : side * wave * PX_PER_M));
          add(overhead, rounded(0.075, 2.72, 0.075, 0.035), M.curtain, x, 1.38, z);
        }
      }
      box(M.brass, px, py, sideways ? 0.03 : length + 0.5, 0.03, sideways ? length + 0.5 : 0.03, 2.75, 0.01, overhead);
      // sheers drawn back to the sides, leaving the view clear
      const panel = length * 0.14;
      for (const end of [-1, 1]) {
        const along = end * (length / 2 - panel / 2 - 0.1) * PX_PER_M;
        box(M.sheer, px + (sideways ? 0 : along), py + (sideways ? along : 0), sideways ? 0.008 : panel, 2.68, sideways ? panel : 0.008, 0.04, 0, overhead);
      }
    }
  }

  // ---------- ceiling: lights and fans ----------
  function light(px, py, strength, reach, shadows, kind) {
    const [x, z] = toM(px, py);
    const lamp = new THREE.PointLight(plain ? '#ffe2bd' : '#ffd7a6', strength, reach, 2);
    Object.assign(lamp.userData, { kind, strength, color: '#ffd7a6' });
    lamp.position.set(x, CEILING - 0.35, z);
    if (shadows) {
      lamp.castShadow = true;
      // drawn once, so finer costs no time while walking; a phone has less memory to hold them
      lamp.shadow.mapSize.setScalar(globalThis.matchMedia?.('(pointer: coarse)').matches ? 512 : 1024);
      lamp.shadow.bias = -0.003;
      lamp.shadow.radius = 4;
    }
    lamps.add(lamp);
    return lamp;
  }
  function downlight(px, py) {
    cyl(M.led, px, py, 0.07, 0.07, 0.015, CEILING - 0.02, overhead).castShadow = false;
  }
  /** False-ceiling border with a hidden warm strip along its inner edge. */
  function cove([x1, y1, x2, y2]) {
    const border = 0.26;
    const inset = border * PX_PER_M;
    const w = m(x2 - x1);
    const d = m(y2 - y1);
    for (const [y, dir] of [[y1 + inset / 2, 1], [y2 - inset / 2, -1]]) {
      box(M.lacquer, (x1 + x2) / 2, y, w, 0.12, border, CEILING - 0.12, 0, overhead).castShadow = false;
      box(M.cove, (x1 + x2) / 2, y + dir * (inset / 2 + 0.012 * PX_PER_M), w - 2 * border, 0.018, 0.02, CEILING - 0.06, 0, overhead).castShadow = false;
    }
    for (const [x, dir] of [[x1 + inset / 2, 1], [x2 - inset / 2, -1]]) {
      box(M.lacquer, x, (y1 + y2) / 2, border, 0.12, d - 2 * border, CEILING - 0.12, 0, overhead).castShadow = false;
      box(M.cove, x + dir * (inset / 2 + 0.012 * PX_PER_M), (y1 + y2) / 2, 0.02, 0.018, d - 2 * border, CEILING - 0.06, 0, overhead).castShadow = false;
    }
  }
  /** Linear brass chandelier: crossing rods with a light at each end. */
  function chandelier(px, py) {
    cyl(M.brass, px, py, 0.01, 0.01, 0.35, CEILING - 0.35, overhead);
    for (const [dx, dy, w, d, h] of [[0, -0.12, 0.75, 0.018, 2.6], [0, 0.14, 0.55, 0.018, 2.52], [-0.14, 0, 0.018, 0.6, 2.56], [0.18, 0.04, 0.018, 0.5, 2.48]]) {
      const x = px + dx * PX_PER_M;
      const y = py + dy * PX_PER_M;
      box(M.brass, x, y, w, 0.018, d, h, 0.004, overhead);
      for (const s of [-1, 1]) box(M.bulb, x + s * (w > d ? w / 2 : 0) * PX_PER_M, y + s * (w > d ? 0 : d / 2) * PX_PER_M, 0.03, 0.07, 0.03, h - 0.03, 0.01, overhead).castShadow = false;
    }
    cyl(M.brass, px, py, 0.008, 0.008, 0.1, CEILING - 0.45, overhead);
  }
  function track(px, py, length, turned) {
    const size = (long, thin, h, short) => (turned ? [short, h, long] : [long, h, short]);
    box(M.black, px, py, ...size(length, 0, 0.03, 0.04), CEILING - 0.035, 0.004, overhead);
    for (const k of [-0.35, 0, 0.35]) {
      const shift = k * length * PX_PER_M;
      box(M.led, px + (turned ? 0 : shift), py + (turned ? shift : 0), ...size(0.14, 0, 0.008, 0.02), CEILING - 0.043, 0, overhead).castShadow = false;
    }
  }
  /** A warm cone from a ceiling fitting: it leaves a soft pool on what is below. */
  function pool(px, py, strength, angle = 0.62, height = CEILING - 0.06) {
    const [x, z] = toM(px, py);
    const lamp = new THREE.SpotLight('#ffc78a', strength, 4.5, angle, 0.85, 2);
    lamp.position.set(x, height, z);
    lamp.target.position.set(x, 0, z);
    lamps.add(lamp, lamp.target);
  }
  /** A glowing rectangle that lights the room, facing from `at` towards `to` (both in metres). */
  function panel(color, strength, width, height, at, to, kind = 'daylight') {
    const lamp = new THREE.RectAreaLight(color, strength, width, height);
    lamp.position.set(...at);
    Object.assign(lamp.userData, { width, kind, color, strength });
    lamps.add(lamp);
    lamp.lookAt(...to);
  }
  if (!plain) {
    RectAreaLightUniformsLib.init();
    // Daylight falls in through the balcony door and bedroom windows.
    const rooms = plan.rooms.filter((r) => /^(Bedroom|Drawing)/.test(r.name));
    for (const [x1, y1, x2, y2] of [...plan.windows, ...plan.doors]) {
      const sideways = y2 - y1 > x2 - x1;
      const length = m(sideways ? y2 - y1 : x2 - x1);
      const isWindow = plan.windows.some((w) => w[0] === x1 && w[1] === y1);
      if (!isWindow && length < 2) continue;
      for (const side of [-1, 1]) {
        const reach = side * 0.22 * PX_PER_M;
        const px = (x1 + x2) / 2 + (sideways ? reach : 0);
        const py = (y1 + y2) / 2 + (sideways ? 0 : reach);
        if (!rooms.some(({ area: [a, b, c, d] }) => px > a && px < c && py > b && py < d)) continue;
        const [x, z] = toM(px, py);
        panel('#eaf0ff', 3.6, Math.max(0.6, length - 0.2), 2.1, [x, 1.3, z], [x + (sideways ? side : 0), 1.05, z + (sideways ? 0 : side)]);
      }
    }
    // light strip under the kitchen's wall cabinets
    const [rect, dir] = plan.counters[0];
    const f = frame(rect, dir);
    const [x, z] = toM(...f.spot(0, f.depth / 2 - 0.22));
    const strip = new THREE.RectAreaLight('#ffd8a6', 7, f.width - 0.1, 0.07);
    strip.position.set(x, 1.55, z);
    strip.rotation.set(-Math.PI / 2, 0, dir === 'e' || dir === 'w' ? Math.PI / 2 : 0);
    Object.assign(strip.userData, { width: f.width - 0.1, kind: 'cook', color: '#ffd8a6', strength: 7 });
    lamps.add(strip);
    const [[tx1, ty1, tx2, ty2]] = plan.dining;
    pool((tx1 + tx2) / 2, (ty1 + ty2) / 2, 11, 0.7, 1.75);
    for (const [bed, head] of plan.beds) { // reading light over the pillows
      const b = frame(bed, head);
      pool(...b.spot(0, b.depth / 2 - 0.45), 11);
    }
  }
  // Less even fill than the plan style, so that the daylight and lamps give the rooms some depth.
  const fill = plain ? 1 : 0.55;
  for (const { name, area } of plan.rooms) {
    const [x1, y1, x2, y2] = area;
    const px = (x1 + x2) / 2;
    const py = (y1 + y2) / 2;
    const [qx, qy] = [(x2 - x1) * 0.28, (y2 - y1) * 0.28];
    if (name === 'Drawing room') {
      const main = light(px, py, 5.2 * fill, 7, true, plain ? undefined : 'bath');
      cove(area);
      if (!plain) {
        chandelier(px, py);
        // This lamp sits among the chandelier's rods, whose shadows a ray trace throws, enlarged, across
        // walls and ceiling; the photo lights the room from small panels under and over them instead.
        main.userData.photoPanel = { drop: 0.5, rise: 0.12, size: 0.6 };
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        downlight(px + sx * qx, py + sy * qy);
        if (!plain) pool(px + sx * qx * 1.25, py + sy * qy * 1.5, 11);
      }
    } else if (/^Bedroom/.test(name)) {
      light(px, py, 6 * fill, 5.5, true, plain ? undefined : 'sleep');
      cove(area);
      // across the line of sight of the brochure's view in the master bedroom
      const view = plan.views?.[name];
      const turned = view && Math.abs(Math.sin(view.yaw)) > 0.5;
      const length = Math.min(1.8, m(turned ? y2 - y1 : x2 - x1) * 0.6);
      for (const s of [-1, 1]) track(turned ? px + s * qx * 0.7 : px, turned ? py : py + s * qy * 0.7, length, turned);
    } else if (/^Kitchen/.test(name)) {
      light(px, py, 6.2 * fill, 5.5, true, plain ? undefined : 'bath');
      cove(area);
      downlight(px - qx, py - qy);
      downlight(px + qx, py + qy);
    } else if (/toilet|Wash/i.test(name)) {
      light(px, py, plain ? 1.5 : 2.6, 2.6, false, plain ? undefined : 'bath');
      downlight(px, py);
    }
  }

  return { items, overhead, lamps, baths: plain ? [] : bathLamps(), duskGlow: M.duskGlow };

  /** For the rooms with evening lamps of their own: where its evening lamps go, as [x, height, z, colour, strength, reach]. */
  function bathLamps() {
    return plan.rooms.map(({ name, area: [x1, y1, x2, y2] }) => {
      const here = (spots) => spots.find(([px, py]) => px > x1 && px < x2 && py > y1 && py < y2);
      /** A lamp `out` metres in front of a fitting that backs onto the wall on side `dir`. */
      const before = ([px, py, dir], out, height, colour, strength, reach) => {
        const [bx, by] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[dir];
        const [x, z] = toM(px - bx * out * PX_PER_M, py - by * out * PX_PER_M);
        return [x, height, z, colour, strength, reach];
      };
      const [x, z] = toM((x1 + x2) / 2, (y1 + y2) / 2);
      let spots;
      if (/^Bedroom/.test(name)) {
        const bed = plan.beds.find(([[bx1, by1, bx2, by2]]) => here([[(bx1 + bx2) / 2, (by1 + by2) / 2]]));
        const f = frame(...bed);
        const at = (across, back, height, colour, strength, reach) => {
          const [wx, wz] = toM(...f.spot(across, back));
          return [wx, height, wz, colour, strength, reach];
        };
        spots = [
          at(f.width / 2 + 0.16, f.depth / 2 - 0.45, CEILING - 1.8, '#ffab55', 1.8, 2.8), // the hanging bedside lamp
          at(-f.width / 4, f.depth / 2 - 0.16, 1.45, '#ff9c45', 1.0, 2.0), // washing the wall over the headboard
          at(0, -f.depth / 2 - 0.25, 0.14, '#ff9438', 0.3, 1.3), // on the floor at the foot
        ];
      } else if (/Drawing|Balcony/.test(name)) {
        spots = duskSpots[name.split(' ')[0]];
      } else if (/Kitchen/.test(name)) {
        const [[cx1, cy1, cx2, cy2], dir] = plan.counters[0];
        const deep = m(dir === 'e' || dir === 'w' ? cx2 - cx1 : cy2 - cy1);
        spots = [
          before([...plan.sink, dir], 0.08, 1.42, '#ffc284', 0.45, 1.5), // under the wall cabinets
          before([...plan.hob, dir], 0.08, 1.42, '#ffc284', 0.45, 1.5),
          before([(cx1 + cx2) / 2, (cy1 + cy2) / 2, dir], deep / 2 + 0.3, 0.25, '#ffac5c', 0.08, 1.4), // a faint wash on the floor
        ];
      } else if (/Wash/.test(name)) {
        spots = [
          before(plan.washer, 0.14, 1.34, '#ffc488', 0.7, 1.8), // under the detergent shelf
          before(plan.washer, 0.45, 0.35, '#ffb469', 0.25, 1.3),
          [x, CEILING - 0.5, z, '#ffd7a6', 0.6, 2.4],
        ];
      } else {
        const basin = here(plan.basins);
        const shower = here(plan.showers) ?? basin;
        spots = [
          before(basin, 0.14, 1.55, '#ffc98c', 0.5, 1.6), // the mirror's glow
          before(basin, 0.16, 0.34, '#ffac5c', 0.35, 1.3), // under the vanity
          before(shower, 0.3, 2.2, '#ffd2a0', 1.2, 2.2),
        ];
      }
      const [ax, az] = toM(x1, y1);
      const [bx, bz] = toM(x2, y2);
      return { name, x, z, rect: [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)], spots };
    });
  }
}
