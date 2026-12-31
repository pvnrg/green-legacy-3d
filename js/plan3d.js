// The brochure's unit plan stood up in 3D: the drawn floor, with walls and furniture raised from the same
// traced rectangles and kept in the plan page's colours. Heights are illustrative; the brochure gives none.
import * as THREE from 'three';
import { drawSheet } from './plansheet.js';

const PX = 190; // sheet pixels to the metre
const WALL = 1.1; // walls are cut low so the rooms can be seen
const PEACH = '#eed9c8';
const TAN = '#d0a586';
const CREAM = '#f4f0dc';
const WHITE = '#ffffff';
const GREY = '#c9caca';

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const materials = new Map();
function paint(colour, opacity = 1) {
  const key = colour + opacity;
  if (!materials.has(key)) materials.set(key, new THREE.MeshLambertMaterial({ color: colour, opacity, transparent: opacity < 1 }));
  return materials.get(key);
}

function solid(parent, geometry, colour, opacity = 1) {
  const mesh = new THREE.Mesh(geometry, paint(colour, opacity));
  mesh.castShadow = mesh.receiveShadow = opacity === 1;
  parent.add(mesh);
  return mesh;
}

function words(name, dims) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '600 40px Avenir Next Condensed, Arial Narrow, sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(Math.max(ctx.measureText(name).width, ctx.measureText(dims).width)) + 24;
  canvas.height = 96;
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.roundRect(0, 0, canvas.width, canvas.height, 10);
  ctx.fill();
  ctx.font = font;
  ctx.fillStyle = '#3f4042';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, canvas.width / 2, 27);
  ctx.fillText(dims, canvas.width / 2, 69);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set((0.46 * canvas.width) / canvas.height, 0.46, 1);
  return sprite;
}

export function buildPlan3d(type) {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  const { spec, around, at, X, Y, M, facing, store, foyer, planters, ducts, labels, width, height } = drawSheet(canvas, type, { floorOnly: true });
  const [left, top, right, bottom] = [X(Math.min(...spec.walls.map((w) => w[0]), foyer[0])), 0, X(Math.max(...spec.walls.map((w) => w[2]), foyer[2])), height];
  const cx = (left + right) / 2;
  const cz = (190 + bottom) / 2; // below the heading space
  const wx = (px) => (px - cx) / PX;
  const wz = (py) => (py - cz) / PX;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width / PX, height / PX).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: texture }));
  floor.position.set(wx(width / 2), 0, wz(top + height / 2));
  floor.receiveShadow = true;
  group.add(floor);

  /** A traced rectangle as [x, z, width, depth] in metres, centre first. */
  const rect = ([x1, y1, x2, y2]) => [wx((X(x1) + X(x2)) / 2), wz((Y(y1) + Y(y2)) / 2), Math.abs(X(x2) - X(x1)) / PX, Math.abs(Y(y2) - Y(y1)) / PX];
  const block = (x, z, w, d, y, h, colour, opacity) => {
    const mesh = solid(group, unitBox, colour, opacity);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y + h / 2, z);
    return mesh;
  };
  const raise = (r, y, h, colour, opacity) => block(...rect(r), y, h, colour, opacity);
  const rod = (x, z, radius, y, h, colour) => {
    const mesh = solid(group, new THREE.CylinderGeometry(radius, radius, h, 20), colour);
    mesh.position.set(x, y + h / 2, z);
    return mesh;
  };
  /** A box inside a footprint, measured from the piece's own back: `from`..`to` deep, `a`..`b` across. */
  const part = ([x, z, w, d], back, [a, b], [from, to], y, h, colour) => {
    const flat = back === 'n' || back === 's';
    const [across, deep] = flat ? [w, d] : [d, w];
    const u = ((a + b) / 2 - 0.5) * across;
    const v = (0.5 - (from + to) / 2) * deep * (back === 'n' || back === 'w' ? -1 : 1);
    const [pw, pd] = [(b - a) * across, (to - from) * deep];
    return flat ? block(x + u, z + v, pw, pd, y, h, colour) : block(x + v, z + u, pd, pw, y, h, colour);
  };

  for (const w of spec.walls) raise(w, 0, WALL, '#a3a4a6');
  for (const w of spec.windows) {
    raise(w, 0, 0.45, WHITE);
    raise(w, 0.45, WALL - 0.5, '#bcd4e2', 0.45);
    raise(w, WALL - 0.05, 0.05, WHITE);
  }
  for (const r of spec.rails) {
    raise(r, 0, 0.08, GREY);
    raise(r, 0.08, 0.7, '#bcd4e2', 0.3);
    raise(r, 0.78, 0.04, '#6f7072');
  }
  for (const d of spec.doors) {
    const [x, z, w, depth] = rect(d);
    if (Math.max(w, depth) < 2) continue;
    block(x, z, w, depth, 0, WALL, '#bcd4e2', 0.28); // the sliding glass doors to the balcony
  }
  // Hinged door leaves stand open, as the plan draws them.
  for (const leaf of spec.leaves) raise(leaf, 0, WALL - 0.05, '#c9b39c');

  for (const [r] of spec.counters) {
    raise(r, 0, 0.82, GREY);
    raise(r, 0.82, 0.05, '#e3e3e1');
  }
  {
    const [x, z] = [wx(X(spec.sink[0])), wz(Y(spec.sink[1]))];
    block(x, z, 0.46, 0.74, 0.87, 0.015, WHITE);
    block(x, z + 0.14, 0.34, 0.32, 0.885, 0.006, '#b9bcbd');
    rod(x + 0.2, z + 0.14, 0.02, 0.87, 0.2, '#8e8f91');
    const [hx, hz] = [wx(X(spec.hob[0])), wz(Y(spec.hob[1]))];
    block(hx, hz, 0.44, 0.8, 0.87, 0.02, WHITE);
    for (const dz of [-0.2, 0.2]) {
      rod(hx, hz + dz, 0.14, 0.89, 0.02, '#55565a');
      rod(hx, hz + dz, 0.07, 0.91, 0.02, '#d9d9d7');
    }
  }
  raise(spec.fridge[0], 0, 1.5, WHITE);
  raise(spec.cabinet[0], 0, 0.82, WHITE);
  {
    const [x, z, w, d] = rect(store);
    const along = w > d;
    raise(store, 0, 0.06, GREY);
    const radius = Math.min(Math.min(w, d) * 0.3, Math.max(w, d) / 9);
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4 - 0.5;
      const [jx, jz] = along ? [x + t * w, z] : [x, z + t * d];
      rod(jx, jz, radius, 0.06, 0.34, WHITE);
      rod(jx, jz, radius * 0.55, 0.4, 0.05, TAN);
    }
  }

  const turned = (px, py, direction) => {
    const piece = new THREE.Group();
    piece.position.set(wx(X(px)), 0, wz(Y(py)));
    piece.rotation.y = { n: 0, e: -Math.PI / 2, s: Math.PI, w: Math.PI / 2 }[facing(direction)];
    group.add(piece);
    return piece;
  };
  const fit = (parent, x, y, z, w, h, d, colour) => {
    const mesh = solid(parent, unitBox, colour);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y + h / 2, z);
  };
  for (const [px, py, d] of spec.toilets) {
    const piece = turned(px, py, d);
    fit(piece, 0, 0, -0.245, 0.4, 0.75, 0.17, WHITE);
    const bowl = solid(piece, new THREE.CylinderGeometry(0.17, 0.12, 0.4, 24), WHITE);
    bowl.position.set(0, 0.2, 0.08);
    bowl.scale.z = 1.45;
    const seat = solid(piece, new THREE.CylinderGeometry(0.12, 0.12, 0.02, 24), '#d5d8d9');
    seat.position.set(0, 0.41, 0.09);
    seat.scale.z = 1.45;
  }
  for (const [px, py, d] of spec.basins) {
    const piece = turned(px, py, d);
    fit(piece, 0, 0, -0.04, 0.3, 0.66, 0.22, '#dcdcda');
    fit(piece, 0, 0.66, 0, 0.46, 0.14, 0.38, WHITE);
    fit(piece, 0, 0.8, 0.02, 0.32, 0.008, 0.22, '#cfd6d9');
    fit(piece, 0, 0.8, -0.13, 0.04, 0.12, 0.04, '#8e8f91');
  }
  for (const [px, py, d] of spec.showers) {
    const piece = turned(px, py, d);
    fit(piece, 0, 0, -0.15, 0.04, WALL, 0.04, '#8e8f91');
    fit(piece, 0, WALL - 0.04, -0.03, 0.05, 0.03, 0.28, '#8e8f91');
    fit(piece, 0, WALL - 0.08, 0.1, 0.16, 0.04, 0.16, '#b4b5b7');
  }
  {
    const [x, z] = [wx(X(spec.washer[0])), wz(Y(spec.washer[1]))];
    block(x, z, 0.6, 0.6, 0, 0.82, WHITE);
    rod(x, z, 0.19, 0.82, 0.015, '#aeb6ba');
  }

  for (const r of spec.sideTables) {
    raise(r, 0, 0.45, PEACH);
    const [x, z] = rect(r);
    rod(x, z, 0.06, 0.45, 0.14, WHITE);
  }
  for (const [r, d] of spec.dressers) {
    raise(r, 0, 0.5, PEACH);
    part(rect(r), facing(d), [0.2, 0.8], [0.15, 0.35], 0.5, 0.42, '#3f4042'); // television
  }
  for (const [r, d] of spec.wardrobes) {
    const footprint = rect(r);
    const back = facing(d);
    part(footprint, back, [0, 1], [0, 1], 0, WALL + 0.25, WHITE);
    for (const t of [0.25, 0.5, 0.75]) part(footprint, back, [t - 0.004, t + 0.004], [0.97, 1.01], 0.04, WALL + 0.17, '#b9b4ac');
  }
  for (const [r, d] of spec.beds) {
    const footprint = rect(r);
    const back = facing(d);
    part(footprint, back, [0, 1], [0, 1], 0, 0.22, '#c9b39c');
    part(footprint, back, [0.02, 0.98], [0.02, 0.98], 0.22, 0.2, WHITE);
    part(footprint, back, [0.01, 0.99], [0.3, 0.99], 0.23, 0.22, CREAM);
    part(footprint, back, [0, 1], [0, 0.04], 0, 0.85, PEACH);
    for (const [a, b] of [[0.13, 0.43], [0.57, 0.87]]) part(footprint, back, [a, b], [0.07, 0.23], 0.42, 0.11, TAN);
    part(footprint, back, [0.72, 0.99], [0.3, 0.46], 0.45, 0.02, PEACH); // the turned-back corner
  }
  for (const [r, d] of spec.sofas) {
    const footprint = rect(r);
    const back = facing(d);
    const long = back === 'n' || back === 's' ? footprint[2] : footprint[3];
    const seats = Math.max(1, Math.round(long / 0.62));
    const arm = 0.1 / long;
    part(footprint, back, [0, 1], [0, 1], 0.04, 0.22, PEACH);
    part(footprint, back, [0, 1], [0, 0.2], 0.26, 0.5, PEACH);
    for (const [a, b] of [[0, arm], [1 - arm, 1]]) part(footprint, back, [a, b], [0.2, 1], 0.26, 0.28, PEACH);
    const step = (1 - arm * 2) / seats;
    for (let i = 0; i < seats; i++) {
      const across = [arm + i * step + 0.004, arm + (i + 1) * step - 0.004];
      part(footprint, back, across, [0.2, 0.98], 0.26, 0.16, TAN);
      part(footprint, back, across, [0.18, 0.34], 0.42, 0.3, TAN);
    }
  }
  raise(spec.coffee, 0.26, 0.07, PEACH);
  {
    const [x, z, w, d] = rect(spec.coffee);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) block(x + a * (w / 2 - 0.06), z + b * (d / 2 - 0.06), 0.05, 0.05, 0, 0.26, '#8e6f5a');
  }
  {
    const [r, d] = spec.tv;
    raise(r, 0, 0.42, PEACH);
    part(rect(r), facing(d), [0.14, 0.86], [0.1, 0.3], 0.55, 0.55, '#3f4042');
  }
  {
    const [x, z, w, d] = rect(spec.dining[0]);
    block(x, z, w, d, 0.7, 0.06, PEACH);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) block(x + a * (w / 2 - 0.08), z + b * (d / 2 - 0.08), 0.07, 0.07, 0, 0.7, '#8e6f5a');
    for (const t of [-0.23, 0.23]) {
      for (const side of [-1, 1]) {
        const cz2 = z + side * (d / 2 + 0.08);
        block(x + t * w, cz2, 0.4, 0.4, 0.42, 0.06, WHITE);
        block(x + t * w, cz2 + side * 0.18, 0.4, 0.05, 0.48, 0.4, WHITE);
        for (const leg of [-0.16, 0.16]) block(x + t * w + leg, cz2, 0.04, 0.3, 0, 0.42, '#8e6f5a');
      }
    }
  }

  // Planters with their shrubs, and the closed service ducts.
  for (const r of planters) raise(r, 0, 0.14, '#dfe4dd');
  for (const r of ducts) raise(r, 0, 0.3, WHITE);
  const leaves = new THREE.IcosahedronGeometry(1, 1);
  for (const [px, py] of around.plants) {
    const [x, z] = [wx(X(at(px, py)[0])), wz(Y(at(px, py)[1]))];
    block(x, z, 0.3, 0.3, 0.14, 0.14, '#cfcabb');
    for (let i = 0; i < 9; i++) {
      const ball = solid(group, leaves, i % 2 ? '#7d9462' : '#5f7a4d');
      ball.scale.setScalar(0.09);
      ball.position.set(x + Math.cos(i * 2.4) * 0.018 * i, 0.34 + (i % 3) * 0.05, z + Math.sin(i * 2.4) * 0.018 * i);
    }
  }

  for (const { name, dims, x, y } of labels) {
    const tag = words(name, dims);
    tag.position.set(wx(x), 1.25, wz(y));
    group.add(tag);
  }
  return group;
}
