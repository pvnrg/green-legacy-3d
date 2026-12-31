// What the walls of a flat are dressed with: paint over plaster, a tile skirting and the switch plates.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { surface } from './realism.js';
import { hingeAt } from './units.js';

/** Warm greige paint over fine plaster, a touch darker where a wall meets the floor and the ceiling. */
export function wallPaint(ceiling) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ddd7cd';
  ctx.fillRect(0, 0, 512, 512);
  let n = 71;
  const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5000; i++) { // the roller's stipple
    ctx.fillStyle = rand() < 0.5 ? 'rgba(90,80,66,0.035)' : 'rgba(255,252,244,0.06)';
    ctx.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 1 + rand() * 3);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, 512); // one copy is exactly floor to ceiling
  shade.addColorStop(0, 'rgba(70,56,40,0.13)');
  shade.addColorStop(0.09, 'rgba(70,56,40,0)');
  shade.addColorStop(0.88, 'rgba(70,56,40,0)');
  shade.addColorStop(1, 'rgba(70,56,40,0.16)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 512, 512);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  const material = surface(new THREE.MeshStandardMaterial({ color: '#ffffff', map }), 'plastered_wall_04', ceiling, { colour: false, relief: 0.22 });
  material.roughnessMap = null; // matt paint, evenly so
  material.roughness = 0.92;
  return material;
}

/** A switch plate on the wall beside each inside door, on the side its handle is. */
export function addSwitches(parent, plan) {
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const [plate, rocker, pilot] = [std('#f2f0ea', 0.3), std('#e4e1d9', 0.22), std('#3a1a10', 0.4, { emissive: '#ff6a3a', emissiveIntensity: 0.7 })];
  const solid = (x, y) => plan.walls.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
  for (const [x1, y1, x2, y2] of plan.doors) {
    const wide = x2 - x1 >= y2 - y1;
    if (Math.max(x2 - x1, y2 - y1) > 2 * plan.ppm) continue; // the glass sliding door
    // the latch side is the end away from the nearest leaf's hinge
    const leaf = [...plan.leaves].sort((a, b) => Math.hypot(a[0] - x1, a[1] - y1) - Math.hypot(b[0] - x1, b[1] - y1))[0];
    const hinged = hingeAt(leaf, [[x1, y1, x2, y2]]) < 0 ? [leaf[0], leaf[1]] : [leaf[2], leaf[3]];
    const far = wide ? Math.abs(hinged[0] - x1) < Math.abs(hinged[0] - x2) : Math.abs(hinged[1] - y1) < Math.abs(hinged[1] - y2);
    const past = (far ? 1 : -1) * 0.19 * plan.ppm;
    const along = (wide ? (far ? x2 : x1) : (far ? y2 : y1)) + past;
    for (const face of [-1, 1]) {
      const across = wide ? (face < 0 ? y1 : y2) : (face < 0 ? x1 : x2);
      const inside = wide ? [along, across - face * 2] : [across - face * 2, along];
      if (!solid(...inside)) continue; // no wall there to fix it to
      const group = new THREE.Group();
      const [x, z] = plan.toM(wide ? along : across, wide ? across : along);
      group.position.set(x, 1.15, z);
      group.rotation.y = wide ? (face < 0 ? Math.PI : 0) : (face < 0 ? -Math.PI / 2 : Math.PI / 2); // local +z out of the wall
      parent.add(group);
      const add = (material, w, h, d, px, py, pz) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
        mesh.position.set(px, py, pz);
        group.add(mesh);
      };
      add(plate, 0.15, 0.09, 0.01, 0, 0, 0.006);
      for (const k of [-0.042, 0, 0.042]) add(rocker, 0.034, 0.056, 0.008, k, 0, 0.012);
      add(pilot, 0.006, 0.006, 0.004, 0.042, 0.018, 0.017);
    }
  }
}

/** What a lived-in bedroom has beyond its furniture: a split air conditioner (the specification gives the point)
 *  over the bed, a switch plate at each side of it and a pair of slippers. */
export function addBedroomThings(parent, plan) {
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const [white, dark, lit, felt] = [std('#f4f5f6', 0.28), std('#15171a', 0.3), std('#10251a', 0.3, { emissive: '#6dffb0', emissiveIntensity: 0.8 }), std('#b9a58a', 0.95)];
  for (const [bed, head] of plan.beds) {
    const [x1, y1, x2, y2] = bed;
    const [cx, cy] = [(x1 + x2) / 2, (y1 + y2) / 2];
    const room = plan.rooms.find((r) => /^Bedroom/.test(r.name) && cx >= r.area[0] && cx <= r.area[2] && cy >= r.area[1] && cy <= r.area[3]);
    if (!room) continue;
    const [a, b, c, d] = room.area;
    const [px, py] = { n: [cx, b], s: [cx, d], w: [a, cy], e: [c, cy] }[head];
    const group = new THREE.Group(); // at the wall behind the bed, its +z out into the room
    const [x, z] = plan.toM(px, py);
    group.position.set(x, 0, z);
    group.rotation.y = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[head];
    parent.add(group);
    const add = (material, w, h, deep, lx, y, lz, round = 0.006) => {
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, deep, 2, Math.min(round, w / 2.2, h / 2.2, deep / 2.2)), material);
      mesh.position.set(lx, y, lz);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    };
    add(white, 0.92, 0.29, 0.2, 0, 2.5, 0.11, 0.06); // the indoor unit
    add(dark, 0.8, 0.035, 0.012, 0, 2.385, 0.207, 0.004); // its outlet and flap
    add(white, 0.82, 0.012, 0.07, 0, 2.362, 0.19, 0.004);
    add(lit, 0.035, 0.014, 0.004, 0.36, 2.45, 0.212, 0.001);
    const half = (head === 'n' || head === 's' ? x2 - x1 : y2 - y1) / plan.ppm / 2;
    for (const s of [-1, 1]) {
      add(white, 0.14, 0.085, 0.01, s * (half + 0.2), 0.78, 0.016, 0.004);
      for (const k of [-0.03, 0.03]) add(dark, 0.022, 0.028, 0.004, s * (half + 0.2) + k, 0.78, 0.022, 0.001);
    }
    // slippers beside the bed, where there is floor for them
    for (const s of [1, -1]) {
      const across = s * (half + 0.17);
      const along = 1.35;
      const [wx, wz] = [x + Math.cos(group.rotation.y) * across + Math.sin(group.rotation.y) * along, z - Math.sin(group.rotation.y) * across + Math.cos(group.rotation.y) * along];
      const [ox, oy] = plan.toM(0, 0);
      if (!plan.canStand((wx - ox) * plan.ppm, (wz - oy) * plan.ppm, 0.14)) continue;
      for (const k of [-0.065, 0.065]) {
        add(felt, 0.095, 0.022, 0.25, across + k, 0.011, along, 0.011);
        add(felt, 0.1, 0.035, 0.09, across + k, 0.035, along + 0.055, 0.017);
      }
      break;
    }
  }
}


/** An abstract print in the render's colours: a few soft shapes on linen. `turn` varies the arrangement. */
function print(turn) {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e9e1d3';
  ctx.fillRect(0, 0, 384, 512);
  const shape = (colour, draw) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    draw();
    ctx.fill();
  };
  if (turn) {
    shape('#b86f48', () => ctx.arc(150, 190, 92, Math.PI, 0));
    shape('#2f4a39', () => ctx.rect(58, 190, 184, 190));
    shape('#d3b277', () => ctx.arc(268, 330, 66, 0, Math.PI * 2));
  } else {
    shape('#2f4a39', () => ctx.arc(236, 150, 74, 0, Math.PI * 2));
    shape('#d3b277', () => ctx.rect(70, 190, 130, 230));
    shape('#b86f48', () => ctx.arc(236, 420, 90, Math.PI, 0));
  }
  ctx.strokeStyle = '#26241f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(40, turn ? 440 : 110);
  ctx.bezierCurveTo(130, turn ? 360 : 200, 250, turn ? 500 : 40, 345, turn ? 420 : 250);
  ctx.stroke();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** The living room's long wall behind the sofa, dressed as the render dresses its walls: moulded panels, framed
 *  prints and the air conditioner (the specification gives the point), with a lamp table at the sofa's end. */
export function addLivingThings(parent, plan) {
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const M = {
    trim: std('#d6cfc3', 0.6), frame: std('#b8955c', 0.3, { metalness: 0.9 }), white: std('#f4f5f6', 0.28), dark: std('#15171a', 0.3),
    lit: std('#10251a', 0.3, { emissive: '#6dffb0', emissiveIntensity: 0.8 }), wood: std('#5a3a27', 0.35), stone: std('#e9e5de', 0.12),
    shade: std('#f1e6d2', 0.8, { emissive: '#ffcf93', emissiveIntensity: 0.55, side: THREE.DoubleSide }), book: std('#2f4a39', 0.7),
  };
  const [rect, back] = [...plan.sofas].sort(([a], [b]) => Math.max(b[2] - b[0], b[3] - b[1]) - Math.max(a[2] - a[0], a[3] - a[1]))[0];
  const room = plan.rooms.find((r) => r.name === 'Drawing room').area;
  const upright = back === 'w' || back === 'e'; // the wall runs north to south
  const [cx, cy] = [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2];
  const face = { n: room[1], s: room[3], w: room[0], e: room[2] }[back];
  const out = back === 'n' || back === 'w' ? 1 : -1;
  const long = (upright ? rect[3] - rect[1] : rect[2] - rect[0]) / plan.ppm;
  const group = new THREE.Group(); // on the wall at the sofa's middle, +z into the room
  const [x, z] = plan.toM(upright ? face : cx, upright ? cy : face);
  group.position.set(x, 0, z);
  group.rotation.y = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[back];
  parent.add(group);
  const add = (material, w, h, deep, lx, y, lz, round = 0.004) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, deep, 2, Math.min(round, w / 2.2, h / 2.2, deep / 2.2)), material);
    mesh.position.set(lx, y, lz);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const rectangle = (lx, y, w, h) => { // a moulding
    for (const s of [-1, 1]) {
      add(M.trim, 0.03, h, 0.018, lx + (s * (w - 0.03)) / 2, y, 0.022, 0.008);
      add(M.trim, w, 0.03, 0.018, lx, y + (s * (h - 0.03)) / 2, 0.022, 0.008);
    }
  };
  const wide = long + 0.1;
  const panel = wide / 2 - 0.05;
  for (const [i, s] of [-1, 1].entries()) {
    const lx = s * (panel / 2 + 0.04);
    rectangle(lx, 1.55, panel, 1.42);
    const [w, h] = [Math.min(0.56, panel - 0.22), Math.min(0.74, (panel - 0.22) * 1.33)];
    add(M.frame, w + 0.04, h + 0.04, 0.024, lx, 1.6, 0.026);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std('#ffffff', 0.85, { map: print(i) }));
    art.position.set(lx, 1.6, 0.04);
    group.add(art);
  }
  add(M.white, 1.0, 0.3, 0.2, 0, 2.52, 0.11, 0.06); // the air conditioner
  add(M.dark, 0.88, 0.035, 0.012, 0, 2.4, 0.207);
  add(M.white, 0.9, 0.012, 0.07, 0, 2.377, 0.19);
  add(M.lit, 0.035, 0.014, 0.004, 0.4, 2.47, 0.212, 0.001);

  // a round side table and lamp beyond one end of the sofa, wherever there is floor for it
  for (const s of [1, -1]) {
    const lx = s * (long / 2 + 0.27);
    const along = group.position.clone().add(new THREE.Vector3(lx, 0, 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), group.rotation.y));
    const [ox, oy] = plan.toM(0, 0);
    if (!plan.canStand((along.x - ox) * plan.ppm, (along.z - oy) * plan.ppm, 0.2)) continue;
    const round = (material, top, bottom, h, y) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, h, 32, 1, material === M.shade), material);
      mesh.position.set(lx, y + h / 2, 0.3);
      mesh.castShadow = material !== M.shade;
      group.add(mesh);
    };
    round(M.wood, 0.15, 0.17, 0.025, 0);
    round(M.frame, 0.018, 0.018, 0.52, 0.025);
    round(M.stone, 0.21, 0.21, 0.03, 0.545);
    add(M.book, 0.19, 0.028, 0.14, lx + 0.05, 0.59, 0.37);
    round(M.frame, 0.06, 0.075, 0.02, 0.575);
    round(M.frame, 0.008, 0.008, 0.3, 0.595);
    round(M.shade, 0.1, 0.15, 0.2, 0.86);
    break;
  }
}
