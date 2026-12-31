// What makes a roof look like one: the china mosaic of the brochure's specification, and the everyday
// services on it. The pipes and drains are typical fittings, not drawn by the developer.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TOWERS, site } from './units.js';
import { drawn } from './indoor.js';
import { lightPools } from './night.js';

/** Metres of roof that one copy of the mosaic covers. */
const SPAN = 2.4;

/** Broken off-white tile, set in grey mortar. */
function mosaic() {
  const map = drawn(512, 512, (ctx) => {
    let n = 53;
    const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
    ctx.fillStyle = '#6e695f';
    ctx.fillRect(0, 0, 512, 512);
    const cell = 32;
    // corners are shared between neighbouring pieces, and repeat at the edges
    const corners = Array.from({ length: 17 }, (_, i) => Array.from({ length: 17 }, (_, j) => (
      [i * cell + (i % 16 ? (rand() - 0.5) * 18 : 0), j * cell + (j % 16 ? (rand() - 0.5) * 18 : 0)])));
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 16; j++) {
        const quad = [corners[i][j], corners[i + 1][j], corners[i + 1][j + 1], corners[i][j + 1]];
        const mid = [0, 1].map((k) => quad.reduce((sum, p) => sum + p[k], 0) / 4);
        const shade = 138 + Math.floor(rand() * 40);
        ctx.fillStyle = `rgb(${shade + 4}, ${shade + 1}, ${shade - 8})`;
        ctx.beginPath();
        for (const [x, y] of quad) ctx.lineTo(x + Math.sign(mid[0] - x) * 1.5, y + Math.sign(mid[1] - y) * 1.5);
        ctx.fill();
      }
    }
    // the dust and rain marks of a roof in use
    for (let i = 0; i < 40; i++) {
      const [x, y, r] = [60 + rand() * 390, 60 + rand() * 390, 18 + rand() * 40];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(96,82,60,0.13)');
      g.addColorStop(1, 'rgba(96,82,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
}

/** `top` is the finished roof level; `lamp` is the building's own material that glows after dusk. */
export function roofDetails(parent, top, lamp) {
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const materials = {
    mosaic: mosaic(), pipe: std('#d8d8d2', 0.5), steel: std('#777c80', 0.4, { metalness: 0.7 }),
    drain: std('#2f2e2c', 0.7), block: std('#8f8b84', 0.95), lamp,
  };
  const parts = new Map();
  const glows = []; // after dusk: [x, z, width, depth] of the light each lamp throws on the roof
  const add = (name, geometry, x, y, z) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.translate(x, y, z);
    if (!parts.has(name)) parts.set(name, []);
    parts.get(name).push(g);
  };
  const box = (name, x, y, z, w, h, d) => add(name, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z);
  const rod = (name, x, y, z, r, h) => add(name, new THREE.CylinderGeometry(r, r, h, 16), x, y + h / 2, z);
  /** A pipe lying on blocks from one point to another, along one axis. */
  const pipe = (x1, z1, x2, z2, r = 0.05) => {
    const long = Math.hypot(x2 - x1, z2 - z1);
    const g = new THREE.CylinderGeometry(r, r, long, 10).rotateZ(Math.PI / 2).rotateY(-Math.atan2(z2 - z1, x2 - x1));
    add('pipe', g, (x1 + x2) / 2, top + 0.14, (z1 + z2) / 2);
    for (let t = 0.6; t < long; t += 1.6) box('block', x1 + ((x2 - x1) * t) / long, top, z1 + ((z2 - z1) * t) / long, 0.2, 0.1, 0.2);
  };

  for (const { flats, core } of TOWERS) {
    for (const rect of [...flats.map((f) => f.rect), core]) {
      const [x1, z1] = site(rect[0], rect[1]);
      const [x2, z2] = site(rect[2], rect[3]);
      const [w, d, mx, mz] = [x2 - x1 - 0.1, z2 - z1 - 0.1, (x1 + x2) / 2, (z1 + z2) / 2];
      const floor = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
      const uv = floor.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / SPAN), uv.getY(i) * (d / SPAN));
      add('mosaic', floor, mx, top + 0.008, mz);
    }
    for (const { rect } of flats) {
      const [x1, z1] = site(rect[0], rect[1]);
      const [x2, z2] = site(rect[2], rect[3]);
      // rainwater outlets in two corners, and the supply pipe running to them
      for (const [x, z] of [[x1 + 0.55, z1 + 0.55], [x2 - 0.55, z2 - 0.55]]) {
        box('drain', x, top + 0.01, z, 0.3, 0.015, 0.3);
        for (let k = -0.1; k <= 0.11; k += 0.05) box('steel', x + k, top + 0.022, z, 0.012, 0.006, 0.26);
      }
      pipe(x1 + 0.85, z1 + 0.85, x2 - 0.85, z1 + 0.85);
      pipe(x2 - 0.85, z1 + 0.85, x2 - 0.85, z2 - 1.0);
      // bulkhead lamps on short posts in the other two corners
      for (const [x, z] of [[x2 - 0.55, z1 + 0.55], [x1 + 0.55, z2 - 0.55]]) {
        rod('steel', x, top, z, 0.03, 0.8);
        box('lamp', x, top + 0.8, z, 0.18, 0.12, 0.18);
        box('steel', x, top + 0.92, z, 0.22, 0.03, 0.22);
        glows.push([x, z, 3.4, 3.4]);
      }
    }

    // On the stair and lift heads, laid out as `stairHead` in roof.js builds them.
    const [x1, z1] = site(core[0], core[1]);
    const [x2, z2] = site(core[2], core[3]);
    const [cx, cz, w, d] = [(x1 + x2) / 2, (z1 + z2) / 2, x2 - x1, z2 - z1];
    const along = w >= d;
    const [long, short] = [along ? w : d, (along ? d : w) - 0.6];
    const at = (a, s) => (along ? [cx + a, cz + s] : [cx + s, cz + a]);
    // a lamp over the stair door
    const [lx, lz] = at(long * 0.02, short * 0.425 + 0.14);
    box('lamp', lx, top + 2.55, lz, along ? 0.4 : 0.12, 0.1, along ? 0.12 : 0.4);
    glows.push([...at(long * 0.02, short * 0.425 + 1.1), 3, 3]);
  }

  lightPools(parent, glows, top + 0.03, '#ffbe72', 0.75);

  for (const [name, list] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(list), materials[name]);
    mesh.castShadow = name !== 'mosaic';
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
}
