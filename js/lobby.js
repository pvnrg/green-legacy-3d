// The lift lobby on a typical floor of each tower, laid out as the brochure's typical floor plan
// draws it: two lifts, the stair, and a private entry foyer before each flat. It draws with the
// site's renderer, over a sheet that takes the pointer, so the rest of the page is not involved.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createReflection } from './reflect.js';
import { leafGeometry } from './furniture.js';
import { drawn, std } from './indoor.js';
import { TOWER, unit } from './units.js';

const PPM = 23.4; // pixels per metre on the plan page, from the lobby sizes printed on it
const HIGH = 2.85;
const EYE = 1.55;
const PHONE = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;

// In plan pixels. `lifts` and each foyer's door say which side of its rectangle they are on.
const PLANS = [
  {
    hall: [681, 588, 777, 692], stair: 'n', lifts: ['s', [[683, 727], [732, 776]]], size: '13\'-6" × 14\'-6"',
    foyers: [[1, 'e', [777, 590, 820, 631]], [2, 'e', [777, 634, 820, 692]], [3, 'w', [639, 634, 681, 692]], [4, 'w', [639, 590, 681, 631]]],
    start: [729, 600, Math.PI],
  },
  {
    hall: [681, 1052, 835, 1150], stair: 'e', lifts: ['n', [[683, 727], [731, 778]]], size: '21\'-9" × 13\'-6"',
    foyers: [[1, 's', [743, 1150, 803, 1188]], [2, 's', [681, 1150, 742, 1188]], [3, 'w', [639, 1092, 681, 1150]]],
    start: [822, 1100, Math.PI / 2 + 0.25],
  },
  {
    hall: [1276, 1052, 1481, 1150], stair: 'w', lifts: ['e', [[1055, 1097], [1105, 1147]]], size: '28\'-9" × 13\'-6"',
    foyers: [[1, 'n', [1388, 1018, 1425, 1052]], [2, 'n', [1426, 1018, 1463, 1052]], [3, 's', [1344, 1150, 1406, 1188]], [4, 's', [1281, 1150, 1343, 1188]]],
    start: [1292, 1101, -Math.PI / 2],
  },
];

const words = (text, w, h, size, back, ink) => drawn(w, h, (ctx) => {
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.font = `600 ${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);
});

/** A tile of pale veined stone with its joint. */
function stone(base, vein, repeat) {
  return drawn(512, 512, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    let n = 7;
    const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
    // soft clouds, then a few long veins that wander smoothly, blurred as they are deep in the stone
    for (let i = 0; i < 40; i++) {
      const [x, y, r] = [rand() * 512, rand() * 512, 30 + rand() * 90];
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
      cloud.addColorStop(0, rand() < 0.5 ? '#ffffff1c' : `${vein}16`);
      cloud.addColorStop(1, '#ffffff00');
      ctx.fillStyle = cloud;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.strokeStyle = vein;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let [x, y, turn] = [rand() * 512, rand() * 512, 0.4 + rand() * 0.6];
      ctx.filter = `blur(${0.6 + rand() * 2.4}px)`;
      ctx.lineWidth = 0.6 + rand() * 2.2;
      ctx.globalAlpha = 0.1 + rand() * 0.18;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 40; k++) {
        turn += (rand() - 0.5) * 0.5;
        ctx.lineTo((x += Math.cos(turn) * 9), (y += Math.sin(turn) * 9));
      }
      ctx.stroke();
    }
    ctx.filter = 'none';
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#00000022';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 512, 512);
  }, repeat);
}

const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const timber = () => drawn(512, 1024, (ctx) => {
  ctx.fillStyle = '#6b472f';
  ctx.fillRect(0, 0, 512, 1024);
  const rand = random(11);
  for (let i = 0; i < 520; i++) {
    const x = rand() * 512;
    const [sway, phase] = [2 + rand() * 9, rand() * 6];
    ctx.strokeStyle = rand() < 0.55 ? '#3f281866' : '#94704e55';
    ctx.lineWidth = 0.5 + rand() * 2.4;
    ctx.beginPath();
    for (let y = 0; y <= 1024; y += 32) ctx.lineTo(x + Math.sin(y / 170 + phase) * sway, y);
    ctx.stroke();
  }
});

// brushed stainless: fine upright streaks under broad soft bands, as a lift door catches the light
const brushed = () => drawn(512, 512, (ctx) => {
  const bands = ctx.createLinearGradient(0, 0, 512, 0);
  [['#aeb4ba', 0], ['#eef1f4', 0.22], ['#b9bfc5', 0.45], ['#dfe3e7', 0.72], ['#a6acb2', 1]].forEach(([c, at]) => bands.addColorStop(at, c));
  ctx.fillStyle = bands;
  ctx.fillRect(0, 0, 512, 512);
  const rand = random(23);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() < 0.5 ? '#ffffff30' : '#40464c22';
    ctx.fillRect(rand() * 512, 0, 0.5 + rand(), 512);
  }
});

const plaster = () => drawn(256, 256, (ctx) => {
  ctx.fillStyle = '#e8e0d2';
  ctx.fillRect(0, 0, 256, 256);
  const rand = random(5);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = rand() < 0.5 ? '#ffffff14' : '#8d7f6a14';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
}, [3, 3]);

let shared = null;
function materials() {
  if (shared) return shared;
  const wood = timber();
  const floor = stone('#d9d1c3', '#8b7f6e', [1, 1]);
  shared = {
    // one material for every floor, so that one reflection serves them all
    floor: new THREE.MeshPhysicalMaterial({ map: floor, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.55 }),
    border: std('#4a423c', 0.2),
    wall: std('#ffffff', 0.92, { map: plaster() }),
    stone: std('#ffffff', 0.22, { map: stone('#b7a894', '#6d5b47', [1, 2]) }),
    wood: new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
    trim: std('#4a2f1f', 0.4),
    marigold: std('#f39a12', 0.8, { emissive: '#4a2600' }),
    white: std('#f4f1ea', 0.5),
    red: std('#b3201c', 0.35, { metalness: 0.2 }),
    ceiling: std('#f6f3ec', 0.95, { emissive: '#4a453c' }),
    steel: std('#c9cdd1', 0.24, { metalness: 0.95 }),
    door: new THREE.MeshPhysicalMaterial({ map: brushed(), metalness: 0.75, roughness: 0.28, envMapIntensity: 1.8, emissive: '#1c1e20' }),
    black: std('#1d1c1e', 0.35, { metalness: 0.5 }),
    brass: std('#c9a35e', 0.3, { metalness: 0.9 }),
    step: std('#ffffff', 0.3, { map: stone('#a9a199', '#5d564d', [1, 1]) }),
    glow: new THREE.MeshBasicMaterial({ color: '#fff0d2' }),
    pot: std('#3a3734', 0.5),
    leaf: std('#4f7038', 0.8),
  };
  return shared;
}

/** One floor's lobby: its scene, where you may stand, and what may be tapped. */
function build(t, floor, environment) {
  const plan = PLANS[t];
  const M = materials();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cdd9e6');
  scene.environment = environment;
  scene.environmentIntensity = 0.45;
  const [ox, oy] = [plan.hall[0], plan.hall[1]];
  const m = (px, py) => [(px - ox) / PPM, (py - oy) / PPM];
  const rect = ([x1, y1, x2, y2]) => [...m(x1, y1), ...m(x2, y2)];
  const hall = rect(plan.hall);
  const taps = [];

  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  };
  const box = (material, w, h, d, x, y, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material), x, y, z);
  const flat = (material, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  const paint = (texture) => new THREE.MeshBasicMaterial({ map: texture });

  function ground([x1, z1, x2, z2]) {
    const [w, d] = [x2 - x1, z2 - z1];
    const slab = box(M.floor, w, 0.1, d, x1 + w / 2, -0.05, z1 + d / 2);
    const uv = slab.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 1.2), uv.getY(i) * (d / 1.2));
    box(M.ceiling, w, 0.08, d, x1 + w / 2, HIGH + 0.04, z1 + d / 2);
    for (const [bw, bd, bx, bz] of [[w, 0.09, x1 + w / 2, z1 + 0.14], [w, 0.09, x1 + w / 2, z2 - 0.14], [0.09, d, x1 + 0.14, z1 + d / 2], [0.09, d, x2 - 0.14, z1 + d / 2]]) {
      box(M.border, bw, 0.004, bd, bx, 0.002, bz);
    }
  }

  // A side of a rectangle: where it starts, which way it runs, and the way into the room from it.
  const side = ([x1, z1, x2, z2], s) => ({
    n: { from: x1, to: x2, at: (u) => [u, z1], inward: [0, 1], turn: 0 },
    s: { from: x1, to: x2, at: (u) => [u, z2], inward: [0, -1], turn: Math.PI },
    w: { from: z1, to: z2, at: (u) => [x1, u], inward: [1, 0], turn: Math.PI / 2 },
    e: { from: z1, to: z2, at: (u) => [x2, u], inward: [-1, 0], turn: -Math.PI / 2 },
  })[s];

  /** Something lying flat against a side, `u` along it and `out` metres into the room. */
  function on(where, u, y, out, w, h, d, material) {
    const [x, z] = where.at(u);
    const mesh = box(material, w, h, d, x + where.inward[0] * out, y, z + where.inward[1] * out);
    mesh.rotation.y = where.turn;
    return mesh;
  }

  function wall(where, from, to, material = M.wall) {
    if (to - from < 0.03) return;
    const mid = (from + to) / 2;
    on(where, mid, HIGH / 2, -0.06, to - from, HIGH, 0.12, material);
    on(where, mid, 0.05, 0.008, to - from, 0.1, 0.016, M.border); // skirting
  }

  ground(hall);
  const OPPOSITE = { n: 's', s: 'n', e: 'w', w: 'e' };
  // where each foyer opens off the hall
  const openings = { n: [], s: [], e: [], w: [] };
  for (const [, at, r] of plan.foyers) {
    const [x1, z1, x2, z2] = rect(r);
    openings[at].push(at === 'n' || at === 's' ? [x1, x2] : [z1, z2]);
  }

  for (const s of ['n', 's', 'e', 'w']) {
    if (s === plan.stair) continue;
    const where = side(hall, s);
    let from = where.from;
    for (const [a, b] of openings[s].sort((p, q) => p[0] - q[0])) {
      wall(where, from, a, s === plan.lifts[0] ? M.wood : M.wall);
      on(where, (a + b) / 2, HIGH - 0.2, -0.06, b - a, 0.4, 0.12, M.wall); // beam over the opening
      from = b;
    }
    wall(where, from, where.to, s === plan.lifts[0] ? M.wood : M.wall);
  }

  // ---------- the flats' entry foyers and doors ----------
  for (const [number, at, r] of plan.foyers) {
    const f = rect(r);
    ground(f);
    const back = side(f, at);
    for (const s of ['n', 's', 'e', 'w']) {
      if (s === OPPOSITE[at] || s === at) continue;
      wall(side(f, s), side(f, s).from, side(f, s).to);
    }
    wall(back, back.from, back.to, M.stone);
    const mid = (back.from + back.to) / 2;
    const flatNumber = floor * 100 + number;
    on(back, mid, 1.13, 0.012, 1.1, 2.24, 0.02, M.black); // shadow gap
    for (const dx of [-0.58, 0.58]) on(back, mid + dx, 1.15, 0.04, 0.1, 2.3, 0.09, M.trim); // jambs
    on(back, mid, 2.33, 0.04, 1.26, 0.1, 0.09, M.trim); // head
    on(back, mid, 0.012, 0.05, 1.06, 0.024, 0.1, M.steel); // threshold
    const door = on(back, mid, 1.1, 0.035, 1.02, 2.18, 0.04, M.wood);
    door.userData.tap = { flat: number };
    taps.push(door);
    for (const dx of [-0.28, 0.28]) on(back, mid + dx, 1.1, 0.058, 0.012, 1.9, 0.006, M.brass);
    on(back, mid + 0.38, 1.02, 0.095, 0.03, 0.36, 0.03, M.brass); // pull handle
    for (const y of [0.87, 1.17]) on(back, mid + 0.38, y, 0.072, 0.025, 0.025, 0.04, M.brass);
    on(back, mid + 0.38, 1.3, 0.062, 0.05, 0.09, 0.012, M.black); // lock
    on(back, mid, 1.44, 0.062, 0.035, 0.035, 0.012, M.brass); // spy hole
    // the bell and name plate beside the door, where the foyer has the room
    if (back.to - back.from > 1.62) {
      on(back, mid + 0.72, 1.35, 0.012, 0.08, 0.12, 0.02, M.white);
      on(back, mid + 0.72, 1.35, 0.028, 0.035, 0.035, 0.012, M.brass);
    }
    const plate = on(back, mid, 1.62, 0.062, 0.36, 0.17, 0.008, paint(words(String(flatNumber), 256, 120, 80, '#201d1b', '#e8c67c')));
    plate.userData.tap = { flat: number };
    taps.push(plate);
    on(back, mid, HIGH - 0.02, 0.4, 0.35, 0.02, 0.12, M.glow);
    const [lx, lz] = back.at(mid);
    add(new THREE.PointLight('#ffead0', 1.3, 3, 1.8), lx + back.inward[0] * 0.45, HIGH - 0.25, lz + back.inward[1] * 0.45);
    on(back, mid, 0.006, 0.35, 0.8, 0.012, 0.45, M.pot); // mat
  }

  // ---------- the lifts ----------
  const [liftSide, doors] = plan.lifts;
  const lifts = side(hall, liftSide);
  for (const [a, b] of doors) {
    const along = liftSide === 'n' || liftSide === 's';
    const [u1, u2] = along ? [m(a, oy)[0], m(b, oy)[0]] : [m(ox, a)[1], m(ox, b)[1]];
    const mid = (u1 + u2) / 2;
    const wide = Math.min(1.25, u2 - u1 - 0.25);
    on(lifts, mid, 1.14, 0.015, wide + 0.04, 2.24, 0.02, M.black);
    for (const s of [-1, 1]) on(lifts, mid + s * (wide / 2 + 0.06), 1.16, 0.045, 0.1, 2.32, 0.07, M.steel);
    on(lifts, mid, 2.27, 0.045, wide + 0.22, 0.1, 0.07, M.steel);
    on(lifts, mid, 0.008, 0.08, wide, 0.016, 0.12, M.steel); // sill
    for (const s of [-1, 1]) on(lifts, mid + s * wide / 4, 1.09, 0.04, wide / 2 - 0.008, 2.14, 0.02, M.door);
    on(lifts, mid, 2.45, 0.02, 0.42, 0.18, 0.02, paint(words(`▲ ${floor}`, 256, 110, 68, '#101012', '#ff8a3a')));
    on(lifts, u2 - 0.04, 1.15, 0.03, 0.08, 0.2, 0.02, M.brass); // call button
  }

  for (let u = lifts.from + 0.3; u < lifts.to - 0.1; u += 0.3) {
    // grooves in the panelling, left out where a lift stands
    const clear = doors.every(([a, b]) => {
      const along = liftSide === 'n' || liftSide === 's';
      const [u1, u2] = along ? [m(a, oy)[0], m(b, oy)[0]] : [m(ox, a)[1], m(ox, b)[1]];
      return u < u1 - 0.05 || u > u2 + 0.05;
    });
    if (clear) on(lifts, u, HIGH / 2, 0.003, 0.008, HIGH - 0.12, 0.006, M.black);
  }

  // ---------- the stair: a flight up, and one down beside it ----------
  const stairs = side(hall, plan.stair);
  const span = stairs.to - stairs.from;
  const out = [-stairs.inward[0], -stairs.inward[1]]; // away from the hall
  const run = 9 * 0.27;
  const place = (u, far, y, w, h, d, material) => {
    const [x, z] = stairs.at(u);
    const mesh = box(material, w, h, d, x + out[0] * far, y, z + out[1] * far);
    mesh.rotation.y = stairs.turn;
    return mesh;
  };
  for (let i = 0; i < 9; i++) {
    place(stairs.from + span * 0.25, 0.15 + i * 0.27, ((i + 1) * 0.165) / 2, span / 2 - 0.12, (i + 1) * 0.165, 0.27, M.step);
    place(stairs.from + span * 0.75, 0.15 + i * 0.27, -((i + 1) * 0.165) - 0.05, span / 2 - 0.12, 0.1, 0.27, M.step);
  }
  place(stairs.from + span / 2, run + 0.65, 1.55, span, 0.1, 1.0, M.step); // half landing
  place(stairs.from + span / 2, run + 1.2, HIGH / 2, span, HIGH * 2.2, 0.12, M.wall);
  for (const u of [stairs.from - 0.06, stairs.to + 0.06]) place(u, (run + 1.2) / 2, HIGH / 2, 0.12, HIGH * 2.2, run + 1.2, M.wall);
  for (const u of [stairs.from + 0.04, stairs.from + span / 2, stairs.to - 0.04]) {
    const up = u <= stairs.from + span / 2 ? 1 : -1;
    for (let i = 0; i < 9; i += 2) place(u, 0.15 + i * 0.27, up * (i + 1) * 0.165 * 0.99 + 0.45, 0.025, 0.9, 0.025, M.black);
    const rail = place(u, run / 2 + 0.05, up * 0.8 + 0.9, 0.05, 0.05, Math.hypot(run, 1.49), M.black);
    // the box's depth runs out from the hall on a south or east side, and back into it on a north or west one
    rail.rotateX((plan.stair === 'n' || plan.stair === 'w' ? 1 : -1) * up * Math.atan2(1.49, run));
  }
  place(stairs.from + span / 2, -0.01, HIGH - 0.2, span, 0.4, 0.12, M.wall);

  // ---------- light, signs and a little furniture ----------
  const [x1, z1, x2, z2] = hall;
  const [cx, cz] = [(x1 + x2) / 2, (z1 + z2) / 2];
  scene.add(new THREE.HemisphereLight('#fff6e8', '#6d6355', 0.62));
  const along = x2 - x1 > z2 - z1;
  for (const k of [-0.28, 0.28]) {
    const [x, z] = along ? [cx + (x2 - x1) * k, cz] : [cx, cz + (z2 - z1) * k];
    const lamp = new THREE.PointLight('#ffead0', 6.5, 8, 1.6);
    lamp.castShadow = true;
    lamp.shadow.mapSize.setScalar(PHONE ? 512 : 1024);
    lamp.shadow.bias = -0.003;
    lamp.shadow.radius = 5;
    add(lamp, x, HIGH - 0.35, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 40), M.glow), x, HIGH - 0.016, z);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.018, 10, 40), M.brass), x, HIGH - 0.02, z).rotation.x = Math.PI / 2;
  }
  // a lit cove round the ceiling, and small downlights
  const [cw, cd] = [x2 - x1, z2 - z1];
  for (const [w, d, x, z] of [[cw - 0.4, 0.05, cx, z1 + 0.22], [cw - 0.4, 0.05, cx, z2 - 0.22], [0.05, cd - 0.4, x1 + 0.22, cz], [0.05, cd - 0.4, x2 - 0.22, cz]]) {
    box(M.glow, w, 0.012, d, x, HIGH - 0.008, z);
  }
  for (const kx of [-0.36, -0.12, 0.12, 0.36]) {
    for (const kz of [-0.3, 0.3]) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 16), M.glow), cx + cw * kx, HIGH - 0.008, cz + cd * kz);
      add(new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.01, 8, 20), M.steel), cx + cw * kx, HIGH - 0.012, cz + cd * kz).rotation.x = Math.PI / 2;
    }
  }
  // fire extinguisher and the exit sign by the stair
  const flight = side(hall, plan.stair);
  const at = (u, out, y, mesh) => {
    const [x, z] = flight.at(u);
    add(mesh, x + flight.inward[0] * out, y, z + flight.inward[1] * out).rotation.y = flight.turn;
  };
  at(flight.to - 0.16, 0.16, 0.62, new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.5, 20), M.red));
  at(flight.to - 0.16, 0.16, 0.92, new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.1, 12), M.black));
  at((flight.from + flight.to) / 2, 0.02, HIGH - 0.2, flat(paint(words('EXIT  ▸  STAIRS', 512, 120, 58, '#0f6b3a', '#ffffff')), 0.62, 0.145));

  // the floor's number on a blank stretch of wall; Tower A's side walls are all doors, so over its lifts
  const number = flat(paint(words(`Floor ${floor}`, 512, 160, 92, '#234a31', '#f6eddc')), 0.95, 0.3);
  const [where, u, high] = [
    [lifts, (lifts.from + lifts.to) / 2, 2.68],
    [side(hall, 's'), side(hall, 's').to - 0.6, 1.75],
    [side(hall, 'n'), side(hall, 'n').from + 2, 1.75],
  ][t];
  const [nx, nz] = where.at(u);
  add(number, nx + where.inward[0] * 0.025, high, nz + where.inward[1] * 0.025).rotation.y = where.turn;
  // a potted plant in a corner beside the stair
  const corner = { n: [x1 + 0.28, z1 + 0.28], e: [x2 - 0.28, z1 + 0.28], w: [x1 + 0.28, z2 - 0.28] }[plan.stair];
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.42, 20), M.pot), corner[0], 0.21, corner[1]);
  const blade = leafGeometry();
  const green = M.leaf.clone();
  green.side = THREE.DoubleSide;
  const scatter = random(31);
  for (let i = 0; i < 46; i++) {
    const leaf = add(new THREE.Mesh(blade, green), corner[0] + (scatter() - 0.5) * 0.1, 0.4 + (i / 46) * 0.7, corner[1] + (scatter() - 0.5) * 0.1);
    leaf.scale.setScalar(0.18 + scatter() * 0.14);
    leaf.rotation.set(-0.2 - (i / 46) * 0.9, i * 2.4 + scatter(), (scatter() - 0.5) * 0.6, 'YXZ');
  }

  scene.traverse((o) => {
    if (!o.isMesh || o.material.isMeshBasicMaterial) return;
    o.castShadow = o.material !== M.ceiling && o.material !== M.floor;
    o.receiveShadow = true;
  });
  const mirrored = new THREE.Box3(new THREE.Vector3(x1, 0, z1), new THREE.Vector3(x2, HIGH, z2));

  const inset = ([a, b, c, d], k) => [a + k, b + k, c - k, d - k];
  // the foyers overlap the hall a little, so that you can step from one to the other
  const stand = [inset(hall, 0.3), ...plan.foyers.map(([, at, r]) => {
    const f = inset(rect(r), 0.22);
    const reach = { n: [0, 0, 0, 0.6], s: [0, -0.6, 0, 0], e: [-0.6, 0, 0, 0], w: [0, 0, 0.6, 0] }[at];
    return f.map((v, i) => v + reach[i]);
  })];
  const [sx, sz] = m(plan.start[0], plan.start[1]);
  return { scene, taps, stand, mirrored, floorMaterial: M.floor, start: { x: sx, z: sz, yaw: plan.start[2] } };
}

/**
 * The lobby view. `onFlat(unit)` is called when a flat's door is tapped, and `onClose` when the
 * view is left.
 */
export function createLobby({ renderer, holder, environment, photo, onFlat, onClose }) {
  const sheet = document.createElement('div');
  sheet.id = 'lobby';
  sheet.hidden = true;
  sheet.innerHTML = `<div class="lobbyBar">
    <strong id="lobbyName"></strong>
    <span class="row" id="lobbyTowers"></span>
    <label>Floor <select id="lobbyFloor"></select></label>
    <span class="row" id="lobbyFlats"></span>
    <button type="button" id="lobbyPhoto">📷 Real photo</button>
    <button type="button" id="lobbyClose">✕ Close</button>
  </div>`;
  holder.append(sheet);
  const find = (id) => sheet.querySelector(`#${id}`);
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 60);
  const ray = new THREE.Raycaster();
  const look = { yaw: 0, pitch: -0.05 };
  const reflection = createReflection(renderer);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: PHONE ? 2 : 4 }));
  const pass = new RenderPass(new THREE.Scene(), camera);
  const shade = new GTAOPass(pass.scene, camera, 1, 1);
  shade.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 0.6, scale: 1.3, samples: 16 });
  shade.blendIntensity = 0.9;
  shade.enabled = !PHONE; // too dear for a phone
  composer.addPass(pass);
  composer.addPass(shade);
  composer.addPass(new OutputPass());
  let fresh = false; // a lobby just built needs its shadows and reflection drawn once
  let size = '';
  let room = null;
  let tower = 0;
  let floor = 1;
  let goal = null;
  let press = null;
  let last = 0;
  let shot = 'off'; // the ray-traced picture: off, preparing, running or done
  const PASSES = 300;

  function stopShot() {
    shot = 'off';
    find('lobbyPhoto').textContent = '📷 Real photo';
    find('lobbyPhoto').classList.remove('on');
  }

  async function takeShot() {
    if (shot !== 'off') return stopShot();
    shot = 'preparing';
    goal = null;
    find('lobbyPhoto').textContent = 'Preparing…';
    find('lobbyPhoto').classList.add('on');
    const wanted = room;
    try {
      camera.updateMatrixWorld();
      await photo.startRoom({ scene: room.scene, camera });
      // left, or turned to another floor, while it was being prepared
      if (shot === 'preparing' && room === wanted) shot = 'running';
    } catch (error) {
      stopShot();
      find('lobbyPhoto').textContent = `Photo failed: ${error.message}`;
    }
  }

  const drop = () => room?.scene.traverse((o) => {
    o.geometry?.dispose();
    if (o.isLight) o.dispose();
  });

  function show(t, f) {
    tower = t;
    floor = f;
    drop();
    stopShot();
    room = build(t, f, environment());
    pass.scene = shade.scene = room.scene;
    reflection.patch(room.floorMaterial);
    reflection.clear();
    fresh = true;
    camera.position.set(room.start.x, EYE, room.start.z);
    Object.assign(look, { yaw: room.start.yaw, pitch: -0.05 });
    goal = null;
    find('lobbyName').textContent = `Tower ${'ABC'[t]} lift lobby · ${PLANS[t].size}`;
    find('lobbyFloor').value = String(f);
    [...find('lobbyTowers').children].forEach((b, i) => b.classList.toggle('on', i === t));
    find('lobbyFlats').replaceChildren(...PLANS[t].foyers.map(([number]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `Flat ${f * 100 + number}`;
      button.onclick = () => enter(number);
      return button;
    }));
  }

  function close() {
    if (sheet.hidden) return;
    stopShot();
    sheet.hidden = true;
    drop();
    room = null;
    onClose();
  }

  function enter(number) {
    const picked = unit(tower, floor, number);
    close();
    onFlat(picked);
  }

  find('lobbyTowers').replaceChildren(...['A', 'B', 'C'].map((name, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `Tower ${name}`;
    button.onclick = () => show(i, floor);
    return button;
  }));
  find('lobbyFloor').replaceChildren(...Array.from({ length: TOWER.floors }, (_, i) => new Option(String(i + 1), String(i + 1))));
  find('lobbyFloor').onchange = (e) => show(tower, Number(e.target.value));
  find('lobbyClose').onclick = close;
  find('lobbyPhoto').onclick = takeShot;

  const pointed = (e) => {
    const r = sheet.getBoundingClientRect();
    camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    return ray;
  };
  const nearest = (x, z) => room.stand.reduce((best, [x1, z1, x2, z2]) => {
    const at = { x: Math.max(x1, Math.min(x2, x)), z: Math.max(z1, Math.min(z2, z)) };
    at.off = Math.hypot(at.x - x, at.z - z);
    return !best || at.off < best.off ? at : best;
  }, null);

  sheet.addEventListener('pointerdown', (e) => {
    if (e.target !== sheet) return;
    stopShot();
    press = { x: e.clientX, y: e.clientY, at: [e.clientX, e.clientY] };
    sheet.setPointerCapture(e.pointerId);
  });
  sheet.addEventListener('pointermove', (e) => {
    if (!room || !press) {
      if (room && e.target === sheet) sheet.style.cursor = pointed(e).intersectObjects(room.taps).length ? 'pointer' : 'grab';
      return;
    }
    look.yaw += (e.clientX - press.at[0]) * 0.005;
    look.pitch = Math.max(-0.9, Math.min(0.9, look.pitch + (e.clientY - press.at[1]) * 0.004));
    press.at = [e.clientX, e.clientY];
  });
  sheet.addEventListener('pointerup', (e) => {
    const tapped = press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6;
    press = null;
    if (!tapped || !room) return;
    const door = pointed(e).intersectObjects(room.taps)[0];
    if (door) return enter(door.object.userData.tap.flat);
    const floorHit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    if (floorHit) goal = nearest(floorHit.x, floorHit.z);
  });

  return {
    get open() { return !sheet.hidden; },
    show(t, f) {
      sheet.hidden = false;
      show(t, f);
    },
    close,
    render(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (goal) {
        const [dx, dz] = [goal.x - camera.position.x, goal.z - camera.position.z];
        const far = Math.hypot(dx, dz);
        const step = Math.min(far, 1.7 * dt);
        if (far < 0.02) goal = null;
        else camera.position.set(camera.position.x + (dx / far) * step, EYE, camera.position.z + (dz / far) * step);
      }
      camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
      const { clientWidth: w, clientHeight: h } = sheet;
      // a tall phone screen needs a wider lens to take in the same room
      camera.fov = w < h ? 88 : 68;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const ratio = renderer.getPixelRatio();
      if (size !== `${w} ${h} ${ratio}`) {
        size = `${w} ${h} ${ratio}`;
        composer.setPixelRatio(ratio);
        composer.setSize(w, h);
      }
      if (shot === 'done') return; // the finished picture stays on the screen
      if (shot === 'running') {
        const before = renderer.toneMapping;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        const passes = photo.step();
        renderer.toneMapping = before;
        if (passes >= PASSES) shot = 'done';
        find('lobbyPhoto').textContent = shot === 'done' ? 'Photo ready' : `Sharpening ${Math.round((100 * passes) / PASSES)}%`;
        return;
      }
      const mapping = renderer.toneMapping;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
      if (fresh) {
        fresh = false;
        renderer.shadowMap.needsUpdate = true;
        reflection.capture(room.scene, room.mirrored);
        renderer.shadowMap.needsUpdate = true;
      }
      composer.render();
      renderer.toneMapping = mapping;
    },
  };
}
