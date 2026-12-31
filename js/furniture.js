// Soft furnishings for the brochure-style walkthrough: stuffed cushions, draped linen and shaped seats
// in place of plain rounded blocks. Pieces are built with their backs towards -z (see fittings.js).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { piece } from './fittings.js';

/** A woven-cloth bump map, so fabric catches the light as cloth does. */
export function weaveNormals() {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d');
  const data = ctx.createImageData(n, n);
  let seed = 41;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const over = (Math.floor(x / 4) + Math.floor(y / 4)) % 2;
      const slope = Math.sin(((over ? x : y) / 4) * Math.PI * 2) * 38 + (rand() - 0.5) * 34;
      data.data.set([128 + (over ? slope : 0), 128 + (over ? 0 : slope), 235, 255], (y * n + x) * 4);
    }
  }
  ctx.putImageData(data, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Texture coordinates in metres, taken from the positions. */
function planarUv(geometry) {
  const p = geometry.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv.set([p.getX(i) + p.getZ(i), p.getY(i) + p.getZ(i)], i * 2);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/**
 * A stuffed shape w across, h thick and d deep: rounded edges, a swelling middle, creases, and for
 * pillows (`pinch`) corners drawn thin.
 */
export function softGeometry(w, h, d, { round = 0.05, puff = 0.12, pinch = 0, crease = 0.002 } = {}) {
  const cuts = (length) => Math.max(6, Math.min(28, Math.round(length / 0.028)));
  let g = new THREE.BoxGeometry(w, h, d, cuts(w), cuts(h), cuts(d));
  const half = [w / 2, h / 2, d / 2];
  const r = Math.min(round, ...half);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const inner = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    inner.set(...[v.x, v.y, v.z].map((c, k) => THREE.MathUtils.clamp(c, r - half[k], half[k] - r)));
    v.sub(inner);
    if (v.lengthSq() > 0) v.setLength(r);
    v.add(inner);
    const u = v.x / half[0];
    const t = v.z / half[2];
    const swell = (Math.max(0, 1 - u * u) * Math.max(0, 1 - t * t)) ** 0.6;
    let y = v.y * (1 + 2 * puff * swell);
    if (pinch) y *= 1 - pinch * Math.max(u * u, t * t) ** 2;
    y += crease * Math.sin(v.x * 31 + v.z * 9) * Math.sin(v.z * 23 - v.x * 13) * swell;
    p.setXYZ(i, v.x, y, v.z);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g);
  g.computeVertexNormals();
  planarUv(g);
  return g;
}

/** Stitched piping round a cushion's widest edge. */
function piping(p, material, w, d, x, y, z, round) {
  const points = [];
  const r = Math.min(round, w / 2, d / 2);
  for (const [cx, cz, from] of [[w / 2 - r, d / 2 - r, 0], [r - w / 2, d / 2 - r, 1], [r - w / 2, r - d / 2, 2], [w / 2 - r, r - d / 2, 3]]) {
    for (let k = 0; k <= 4; k++) {
      const a = ((from + k / 4) * Math.PI) / 2;
      points.push(new THREE.Vector3(x + cx + Math.cos(a) * r * 1.01, y, z + cz + Math.sin(a) * r * 1.01));
    }
  }
  p.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true, 'catmullrom', 0.1), 120, 0.006, 6, true), material, 0, 0, 0);
}

/** A scatter cushion standing on its edge, leaning back by `lean`. */
function throwPillow(p, material, x, y, z, size, turn, lean = 0.28) {
  const mesh = p.add(softGeometry(size, 0.14, size * 0.92, { round: 0.06, puff: 0.14, pinch: 0.62, crease: 0.004 }), material, x, y, z);
  mesh.rotation.set(Math.PI / 2 - lean, 0, turn, 'YXZ');
  return mesh;
}

/**
 * Cloth laid over a bed: flat on top with creases, rolling over the sides and, with `foot`, the end,
 * and hanging in folds.
 */
function drape(width, from, to, top, drop, foot, material) {
  const r = 0.055;
  const long = width + 2 * drop;
  const run = to - from + (foot ? drop : 0);
  const g = new THREE.PlaneGeometry(long, run, Math.round(long / 0.03), Math.max(4, Math.round(run / 0.03)));
  const p = g.attributes.position;
  /** How far out and down the cloth goes, `over` metres past an edge. */
  const fall = (over) => {
    if (over <= 0) return [0, 0];
    const bend = (r * Math.PI) / 2;
    if (over < bend) return [r * Math.sin(over / r), r * (1 - Math.cos(over / r))];
    return [r, r + over - bend];
  };
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i);
    const b = from - p.getY(i) + run / 2; // along the bed, head to foot
    const overX = Math.abs(a) - width / 2;
    const overZ = foot ? b - to : 0;
    const [outX, downX] = fall(overX);
    const [outZ, downZ] = fall(overZ);
    const down = Math.max(downX, downZ);
    const hang = Math.min(1, down / 0.2);
    let x = Math.sign(a) * (Math.min(Math.abs(a), width / 2) + outX);
    let z = Math.min(b, foot ? to : b) + outZ;
    if (overX > 0) x += Math.sign(a) * hang * (0.016 + 0.014 * Math.sin(b * 24) + 0.008 * Math.sin(b * 51 + 1));
    if (overZ > 0) z += hang * (0.016 + 0.014 * Math.sin(a * 22) + 0.008 * Math.sin(a * 47));
    const flat = 1 - hang;
    // broad soft swells, with a few sharper creases running across the bed
    const crease = 0.016 * Math.sin(a * 7 + b * 4) * Math.sin(b * 8 - a * 3) + 0.014 * Math.max(0, Math.sin(b * 13 + 2.5 * Math.sin(a * 4))) ** 6 + 0.005 * Math.sin(a * 23 - b * 17);
    const y = top - down + flat * crease;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  planarUv(g);
  material.side = THREE.DoubleSide;
  return new THREE.Mesh(g, material);
}

function laid(p, group, mesh) {
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}

/** A low modular sofa: leather-look plinth, deep seat cushions, leaning back cushions and scatter cushions. */
export function sofa(kit, centre, dir, length, depth, scatter, M) {
  const p = piece(kit, kit.items, centre, dir, M);
  p.add(softGeometry(length, 0.17, depth, { round: 0.04, puff: 0, crease: 0 }), M.hide, 0, 0.195, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.can(M.brass, 0.022, 0.014, 0.11, sx * (length / 2 - 0.09), 0, sz * (depth / 2 - 0.09));
  p.add(softGeometry(length, 0.5, 0.13, { round: 0.06, puff: 0, crease: 0 }), M.hide, 0, 0.52, -depth / 2 + 0.065);
  for (const s of [-1, 1]) p.add(softGeometry(0.15, 0.34, depth - 0.02, { round: 0.07, puff: 0.02 }), M.sofa, s * (length / 2 - 0.07), 0.44, 0);
  const seats = Math.max(2, Math.round(length / 0.72));
  const each = (length - 0.3) / seats;
  const deep = depth - 0.15;
  for (let i = 0; i < seats; i++) {
    const x = -length / 2 + 0.15 + each * (i + 0.5);
    p.add(softGeometry(each - 0.006, 0.16, deep, { round: 0.06, puff: 0.09, crease: 0.0035 }), M.sofa, x, 0.36, 0.07);
    piping(p, M.sofa, each - 0.006, deep, x, 0.392, 0.07, 0.06);
    const back = p.add(softGeometry(each - 0.02, 0.19, 0.4, { round: 0.085, puff: 0.2, crease: 0.005 }), M.sofa, x, 0.64, -depth / 2 + 0.25);
    back.rotation.x = Math.PI / 2 - 0.2;
  }
  scatter.forEach((material, i) => {
    const side = i % 2 ? 1 : -1;
    const inset = 0.36 + Math.floor(i / 2) * 0.27;
    throwPillow(p, material, side * (length / 2 - inset), 0.625, -depth / 2 + 0.39 + Math.floor(i / 2) * 0.05, i < 2 ? 0.4 : 0.32, -side * 0.22);
  });
}

/** The chaise end, with a throw folded over it. */
export function chaise(kit, centre, w, d, M) {
  const p = piece(kit, kit.items, centre, 'n', M);
  p.add(softGeometry(w, 0.17, d, { round: 0.04, puff: 0, crease: 0 }), M.hide, 0, 0.195, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.can(M.brass, 0.022, 0.014, 0.11, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08));
  p.add(softGeometry(w - 0.02, 0.17, d - 0.02, { round: 0.07, puff: 0.08, crease: 0.004 }), M.sofa, 0, 0.36, 0);
  piping(p, M.sofa, w - 0.02, d - 0.02, 0, 0.395, 0, 0.07);
  const cloth = drape(w + 0.005, -0.24, 0.16, 0.47, 0.2, false, M.cushion);
  cloth.rotation.y = 0.1;
  laid(p, kit.items.children.at(-1), cloth);
}

/** Upholstered bed with a channelled headboard, draped duvet and runner, and plumped pillows. */
export function bed(kit, centre, dir, w, d, M) {
  const p = piece(kit, kit.items, centre, dir, M);
  const group = kit.items.children.at(-1);
  p.add(softGeometry(w + 0.08, 0.24, d + 0.02, { round: 0.04, puff: 0, crease: 0 }), M.upholstery, 0, 0.16, 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.can(M.teak, 0.03, 0.022, 0.05, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.08));
  p.add(softGeometry(w - 0.04, 0.2, d - 0.08, { round: 0.07, puff: 0.02, crease: 0 }), M.mattress, 0, 0.38, 0);
  const channels = Math.max(5, Math.round((w + 0.4) / 0.24));
  const each = (w + 0.4) / channels;
  for (let i = 0; i < channels; i++) {
    const pad = p.add(softGeometry(each - 0.003, 0.09, 1, { round: 0.04, puff: 0.22, crease: 0 }), M.upholstery, -(w + 0.4) / 2 + each * (i + 0.5), 0.55, -d / 2 - 0.02);
    pad.rotation.x = Math.PI / 2;
  }
  laid(p, group, drape(w - 0.02, -d / 2 + 0.56, d / 2 - 0.04, 0.53, 0.27, true, M.duvet));
  // the sheet turned back over the duvet
  p.add(softGeometry(w - 0.01, 0.05, 0.17, { round: 0.025, puff: 0.12, crease: 0.005 }), M.mattress, 0, 0.535, -d / 2 + 0.62);
  laid(p, group, drape(w + 0.012, d * 0.17, d * 0.17 + 0.5, 0.548, 0.3, false, M.taupe));
  for (const s of [-1, 1]) {
    throwPillow(p, M.cushion2, s * w * 0.23, 0.7, -d / 2 + 0.15, Math.min(0.62, w * 0.42), 0, 0.2);
    const pillow = p.add(softGeometry(w * 0.4, 0.17, 0.38, { round: 0.08, puff: 0.2, pinch: 0.45, crease: 0.006 }), M.mattress, s * w * 0.23, 0.65, -d / 2 + 0.31);
    pillow.rotation.x = Math.PI / 2 - 0.55;
  }
  [M.chevron, M.green, M.chevron].forEach((cloth, i) => throwPillow(p, cloth, (i - 1) * 0.3, 0.66, -d / 2 + 0.47 + (i === 1 ? 0.04 : 0), 0.32, (1 - i) * 0.12, 0.34));
}

/** Dining chair: a padded seat and curved, thick back on splayed tapering legs. */
export function chair(kit, centre, backX, backY, material, M) {
  const p = piece(kit, kit.items, centre, 'n', M);
  const group = kit.items.children.at(-1);
  group.rotation.y = Math.atan2(-backX, -backY);
  const seat = [[0, 0], [0.2, 0], [0.232, 0.015], [0.24, 0.045], [0.222, 0.075], [0.15, 0.092], [0, 0.098]];
  p.turned(material, seat, 0, 0.4, 0);
  const span = 1.75;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.262, -Math.PI / 2 - span, -Math.PI / 2 + span, false);
  shape.absarc(0, 0, 0.218, -Math.PI / 2 + span, -Math.PI / 2 - span, true);
  const shell = new THREE.ExtrudeGeometry(shape, { depth: 0.25, curveSegments: 32, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.018, bevelSegments: 4 });
  p.add(shell.rotateX(Math.PI / 2), material, 0, 0.795, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = p.can(M.black, 0.017, 0.01, 0.43, sx * 0.165, 0, sz * 0.165);
    leg.rotation.set(-sz * 0.09, 0, sx * 0.09);
    p.can(M.brass, 0.0185, 0.0185, 0.035, sx * 0.165, 0.37, sz * 0.165).rotation.copy(leg.rotation); // collar under the seat
    p.can(M.brass, 0.0115, 0.0105, 0.022, sx * 0.184, 0, sz * 0.184); // foot cap
  }
  for (const sx of [-1, 1]) p.pipe(M.black, [[sx * 0.176, 0.17, -0.176], [sx * 0.176, 0.17, 0.176]], 0.007); // side rails
  // piped seams round the seat and along the top of the back
  p.ring(material, 0.232, 0.006, 0, 0.452, 0).rotation.x = Math.PI / 2;
  const seam = Array.from({ length: 25 }, (_, i) => {
    const a = -span + (i / 24) * span * 2;
    return [Math.sin(a) * 0.262, 0.795, -Math.cos(a) * 0.262];
  });
  p.pipe(material, seam, 0.008);
  group.rotation.y += Math.sin(centre[0] * 12.9 + centre[1] * 78.2) * 0.09; // never quite squared to the table
}

/** A full-height curtain gathered into deep folds. */
export function curtain(kit, centre, alongZ, width, material) {
  const height = 2.72;
  const g = new THREE.PlaneGeometry(width, height, 72, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const down = 0.5 - p.getY(i) / height;
    const wave = (x / width) * Math.PI * 2 * 4.5;
    p.setXYZ(i, x * (1 + 0.08 * down), p.getY(i), Math.sin(wave + 0.5 * Math.sin(x * 17)) * (0.022 + 0.022 * down));
  }
  g.computeVertexNormals();
  planarUv(g);
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(g, material);
  const [x, z] = kit.toM(...centre);
  mesh.position.set(x, height / 2 + 0.02, z);
  mesh.rotation.y = alongZ ? Math.PI / 2 : 0;
  mesh.castShadow = mesh.receiveShadow = true;
  kit.overhead.add(mesh);
}

/** A pointed leaf, cupped along its midrib and drooping at the tip. */
export function leafGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 6, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const t = p.getY(i) + 0.5;
    const half = 0.5 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)) ** 0.8 * (1 - t * 0.25);
    p.setXYZ(i, u * half * 0.5, 0.16 * u * u * half - 0.3 * t * t, t);
  }
  g.computeVertexNormals();
  return g;
}
