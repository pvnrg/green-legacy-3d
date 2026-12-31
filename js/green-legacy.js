import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { toLocal } from './geo.js';
import { surface, tiled } from './realism.js';
import { furnish, stoneTexture, diamondTexture } from './interior.js';
import { createPhotoMode } from './photo.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createReflection } from './reflect.js';
import { ROADS, neighbourBlocks } from './neighbours.js';
import { createLobby } from './lobby.js';
import { TOWERS, TOWER, OUTWARD, site as planPoint, unit, unitAt, roomSpots, planOf, roomAt, roomSize } from './units.js';
import { buildProject, buildSurroundings, buildEnvironment } from './exterior.js';
import { buildBackdrop } from './backdrop.js';
import { addVents } from './vents.js';
import { addWindow } from './windows.js';
import { wallPaint, addSwitches, addBedroomThings, addLivingThings } from './finishes.js';
import { PLANS, PLAN_STYLE } from './flat.js';
import { findRoute, smooth } from './path.js';
import { createSteps, floorAt, sway, STRIDE } from './steps.js';
import { SHEETS, drawSheet } from './plansheet.js';
import { buildPlan3d } from './plan3d.js';

const SITE = { lat: 23.0118557, lng: 72.4524634 }; // Google Maps pin for Green Legacy
const $ = (id) => document.getElementById(id);
const walkHint = () => `${current.name}, type ${current.type}. Click where you want to go. Drag to look around.`;
const say = (t, done = 0) => { $('status').textContent = t; $('status').style.setProperty('--done', done); };

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('view').append(renderer.domElement);
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 8000);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.maxPolarAngle = Math.PI / 2 - 0.03;

function newScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#cfe0f2');
  scene.add(new THREE.HemisphereLight('#ffffff', '#8b8578', 1.7));
  const sun = new THREE.DirectionalLight('#fff2dd', 1.6);
  sun.position.set(-60, 110, 90);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, far: 400 });
  scene.add(sun);
  return scene;
}

const materials = new Map();
function mat(color, opacity = 1) {
  const key = color + opacity;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshLambertMaterial({ color, opacity, transparent: opacity < 1 }));
  }
  return materials.get(key);
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);
/** Box of size w x h x d standing on height y, centred at (x, z). */
function box(parent, x, y, z, w, h, d, color, opacity) {
  const m = new THREE.Mesh(unitBox, mat(color, opacity));
  m.scale.set(w, h, d);
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = !opacity;
  parent.add(m);
  return m;
}

function label(text, { height = 6, color = '#1c2430' } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '600 44px system-ui, sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 32;
  canvas.height = 68;
  ctx.font = font;
  ctx.fillStyle = '#ffffffe6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 16, 36);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  return sprite;
}

// ---------- surroundings from OpenStreetMap ----------
const local = (p) => toLocal(SITE, p.lat, p.lon);

// A copy of OpenStreetMap's data for the area is kept with the site, so that nobody waits on its servers.
async function mapData() {
  const response = await fetch('assets/green-legacy/osm.json');
  if (!response.ok) throw new Error(`the saved map answered ${response.status}`);
  return response.json();
}

// The brochure's picture of the neighbourhood is shown unless the real map is asked for.
let realMap = null;
let showRealMap = false;
const projectLabels = new THREE.Group();
const roadLabels = new THREE.Group(); // always shown

/** Stand-in blocks for the neighbouring projects, left off where they would sit on a road or a mapped building. */
function addNeighbours(shapes) {
  const roads = shapes.filter((s) => s.tags.highway);
  const mapped = shapes.filter((s) => s.tags.building && s.pts.length).map(({ pts }) => [
    pts.reduce((t, p) => t + p[0], 0) / pts.length, pts.reduce((t, p) => t + p[1], 0) / pts.length,
  ]);
  const off = ([px, pz], [ax, az], [bx, bz]) => {
    const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
    return Math.hypot(px - ax - t * (bx - ax), pz - az - t * (bz - az));
  };
  const placed = new Map();
  for (const { name, x, z, floors, corners } of neighbourBlocks()) {
    const onRoad = roads.some(({ pts }) => pts.some((p, i) => i && off([x, z], pts[i - 1], p) < 22));
    if (onRoad || mapped.some(([mx, mz]) => Math.hypot(mx - x, mz - z) < 28)) continue;
    shapes.push({ tags: { building: 'apartments', 'building:levels': String(floors) }, pts: corners });
    placed.set(name, [...(placed.get(name) ?? []), { x, z, floors }]);
  }
  for (const [name, blocks] of placed) {
    const tag = label(name, { height: 8, color: '#5a3a1a' });
    tag.position.set(blocks.reduce((t, b) => t + b.x, 0) / blocks.length, blocks[0].floors * 3 + 10,
      blocks.reduce((t, b) => t + b.z, 0) / blocks.length);
    projectLabels.add(tag);
  }
}

/** Name each road at the mapped road nearest to where Google Maps writes it. */
function nameRoads(shapes) {
  for (const [name, east, south] of ROADS) {
    let spot = [east, south];
    let near = 45;
    for (const { tags, pts } of shapes) {
      if (!tags.highway) continue;
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1];
        const [dx, dz] = [pts[i][0] - ax, pts[i][1] - az];
        const t = Math.max(0, Math.min(1, ((east - ax) * dx + (south - az) * dz) / (dx * dx + dz * dz || 1)));
        const off = Math.hypot(east - ax - t * dx, south - az - t * dz);
        if (off < near) [near, spot] = [off, [ax + t * dx, az + t * dz]];
      }
    }
    const tag = label(name, { height: 6, color: '#1f4a2e' });
    tag.position.set(spot[0], 7, spot[1]);
    roadLabels.add(tag);
  }
}
function surroundings(scene, complex, data, labels) {
  const elements = data.elements ?? [];
  const shapes = elements.map((e) => ({ tags: e.tags ?? {}, pts: (e.geometry ?? []).map(local) }));
  nameRoads(shapes);
  scene.add(roadLabels);
  addNeighbours(shapes);
  realMap = buildSurroundings(shapes, complex);
  realMap.add(projectLabels);
  realMap.visible = showRealMap;
  scene.add(realMap);
  const places = [];

  for (const e of elements) {
    const t = e.tags ?? {};
    const pts = (e.geometry ?? []).map(local);

    const kind = t.amenity ?? t.shop ?? (t.natural === 'water' ? 'lake' : null);
    if (t.name && kind) {
      const spot = e.type === 'node' ? [local(e)] : pts;
      if (!spot.length) continue;
      const x = spot.reduce((s, p) => s + p[0], 0) / spot.length;
      const z = spot.reduce((s, p) => s + p[1], 0) / spot.length;
      if (places.some((p) => p.name === t.name)) continue;
      places.push({ name: t.name, kind: kind.replace(/_/g, ' '), x, z, d: Math.hypot(x, z) });
    }
  }

  places.sort((a, b) => a.d - b.d);
  for (const p of places) {
    const tag = label(p.name, { height: 9, color: '#24456e' });
    tag.position.set(p.x, 18, p.z);
    labels.add(tag);
  }
  $('places').replaceChildren(...places.map((p) => {
    const li = document.createElement('li');
    li.textContent = `${p.name} (${p.kind}): ${p.d < 1000 ? `${Math.round(p.d / 10) * 10} m` : `${(p.d / 1000).toFixed(1)} km`}`;
    return li;
  }));
}

// ---------- the 3 BHK unit ----------
const CEILING = 2.95;
let reflection = null;
let reflectFrom = 0; // when the floor's reflection is next due, 0 once taken

let finishes = null;
function floorFinishes() {
  if (finishes) return finishes;
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  finishes = {
    // vitrified tiles, as the specification says: polished, but short of a mirror, which glares under the lamps
    marble: tiled(new THREE.MeshPhysicalMaterial({ map: stoneTexture('#3a3b3d', '#f4f0e8', 1), roughness: 0.3, clearcoat: 0.45, clearcoatRoughness: 0.16 }), 2.4),
    stone: tiled(std('#ffffff', 0.24, { map: stoneTexture('#b9b2a8', '#f1ede6', 2) }), 1.2),
    pattern: tiled(std('#ffffff', 0.45, { map: diamondTexture() }), 0.55),
    walnut: surface(std('#d8c3ae', 1), 'laminate_floor_02', 1.7, { relief: 0.5 }),
  };
  reflection = createReflection(renderer);
  reflection.patch(finishes.marble);
  return finishes;
}

// The plan pages' finishes: cream floors, striped bedrooms, a terracotta balcony deck.
let planFinishes = null;
function planFloors() {
  if (planFinishes) return planFinishes;
  const paint = (colour, draw, size) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, 256, 256);
    draw?.(ctx);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    return tiled(new THREE.MeshStandardMaterial({ map, roughness: 0.45 }), size);
  };
  const lines = (ctx, colour, width, points) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    for (const [from, to] of points) {
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.lineTo(...to);
      ctx.stroke();
    }
  };
  const every = (step, make) => Array.from({ length: 256 / step }, (_, i) => make(i * step));
  planFinishes = {
    marble: paint('#e4e1d5', (ctx) => lines(ctx, '#d3cfc2', 2, [[[0, 0], [256, 0]], [[0, 0], [0, 256]]]), 0.8),
    walnut: paint('#e6e4da', (ctx) => lines(ctx, '#d2cec0', 3, every(32, (x) => [[x, 0], [x, 256]])), 0.6),
    pattern: paint('#c4805c', (ctx) => lines(ctx, '#a96a48', 3, every(32, (y) => [[0, y], [256, y]])), 0.9),
    stone: paint('#ebe7e3', (ctx) => lines(ctx, '#cfc9c3', 3, [[[0, 0], [256, 0]], [[0, 0], [0, 256]]]), 0.3),
  };
  return planFinishes;
}

function flatModel(plan) {
  const scene = new THREE.Group();
  function slab(parent, [x1, y1, x2, y2], y, h, color, opacity) {
    const [x, z] = plan.toM((x1 + x2) / 2, (y1 + y2) / 2);
    return box(parent, x, y, z, (x2 - x1) / plan.ppm, h, (y2 - y1) / plan.ppm, color, opacity);
  }
  const roof = new THREE.Group();
  // Finishes follow the brochure's interiors: dark marble, walnut bedrooms, a patterned balcony.
  const floor = plan.style === 'plan' ? planFloors() : floorFinishes();
  plan.rooms.forEach((r) => {
    const kind = /^Bedroom/.test(r.name) ? 'walnut' : r.name === 'Balcony' ? 'pattern' : /toilet|Wash/i.test(r.name) ? 'stone' : 'marble';
    slab(scene, r.area, -0.1, 0.1, '#d9d3c4').material = floor[kind];
  });
  // the counters' footprints too: a unit can be shallower than its space, which would leave a hole in the floor
  [...plan.extra, ...plan.doors, ...plan.counters.map(([r]) => r)].forEach((r) => { slab(scene, r, -0.101, 0.1, '#d9d3c4').material = floor.marble; });
  const shell = new THREE.Group(); // lowered in the layout view so rooms stay visible
  const plaster = plan.style === 'plan'
    ? surface(new THREE.MeshStandardMaterial({ color: '#dcd7ce' }), 'white_plaster_02', 2.5, { colour: false, relief: 0.18 })
    : wallPaint(CEILING);
  const skirting = new THREE.MeshStandardMaterial({ color: '#4a3c33', roughness: 0.28 });
  const bead = new THREE.MeshStandardMaterial({ color: '#b8955c', roughness: 0.3, metalness: 0.9 });
  const paint = (mesh) => { mesh.material = plaster; return mesh; };
  plan.walls.forEach((w) => {
    paint(slab(shell, w, 0, CEILING, '#ece7df'));
    const grown = (by) => [w[0] - by, w[1] - by, w[2] + by, w[3] + by];
    slab(shell, grown(1.2), 0, 0.09, '#7b5a44').material = skirting;
    if (plan.style !== 'plan') slab(shell, grown(0.8), 0.09, 0.008, '#b8955c').material = bead; // a brass line over it
  });
  const aluminium = new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.35, metalness: 0.7 });
  plan.doors.forEach((d) => {
    const [x1, y1, x2, y2] = d;
    const sliding = (y2 - y1) / plan.ppm > 2; // the drawing room's glass doors to the balcony
    const head = sliding ? 2.68 : 2.2;
    paint(slab(roof, d, head, CEILING - head, '#ece7df'));
    if (!sliding) return;
    const middle = (x1 + x2) / 2;
    const bar = 0.06 * plan.ppm;
    for (const t of [0, 0.22, 0.78, 1]) {
      const y = y1 + (y2 - y1) * t;
      slab(scene, [middle - bar / 2, y - bar / 2, middle + bar / 2, y + bar / 2], 0, head, '#2a2a2c').material = aluminium;
    }
    slab(roof, [middle - bar / 2, y1, middle + bar / 2, y2], head - 0.07, 0.07, '#2a2a2c').material = aluminium;
  });
  plan.windows.forEach((w) => {
    const tall = plan.tall.includes(w); // bedroom glazing, as in the render
    const [sill, head] = tall ? [0.08, 2.68] : [0.9, 2.3];
    paint(slab(shell, w, 0, sill, '#ece7df'));
    paint(slab(shell, w, head, CEILING - head, '#ece7df'));
    addWindow(shell, plan, w, sill, head);
  });
  addSwitches(shell, plan);
  if (plan.style !== 'plan') {
    addBedroomThings(shell, plan);
    addLivingThings(shell, plan);
  }
  scene.add(shell);
  scene.userData.dusk = addVents(scene, plan);
  // Glass railing with a dark top rail on a low stone kerb, as in the brochure's balcony.
  const bronze = new THREE.MeshStandardMaterial({ color: '#3a302a', roughness: 0.3, metalness: 0.7 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c3c7cb', roughness: 0.28, metalness: 0.9 });
  const pane = new THREE.MeshPhysicalMaterial({ color: '#cfe6e4', roughness: 0.03, transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02 });
  plan.rails.forEach(([x1, y1, x2, y2]) => {
    const along = x2 - x1 > y2 - y1;
    const thin = (metres) => {
      const half = (metres * plan.ppm) / 2;
      const [cx, cy] = [(x1 + x2) / 2, (y1 + y2) / 2];
      return along ? [x1, cy - half, x2, cy + half] : [cx - half, y1, cx + half, y2];
    };
    slab(scene, thin(0.11), 0, 0.09, '#232225');
    // Toughened glass in panes: clear, but with a shine, a green-tinted edge and steel clamps, so that it is seen.
    const long = along ? x2 - x1 : y2 - y1;
    const count = Math.max(1, Math.round(long / plan.ppm / 1.1));
    const gap = 0.018 * plan.ppm;
    const span = (from, to, metres) => {
      const [a, b, c, d] = thin(metres);
      return along ? [from, b, to, d] : [a, from, c, to];
    };
    const start = along ? x1 : y1;
    for (let i = 0; i < count; i++) {
      const [from, to] = [start + (i * long) / count + gap / 2, start + ((i + 1) * long) / count - gap / 2];
      slab(scene, span(from, to, 0.012), 0.11, 0.86, '#cfe3ea', 0.2).material = pane;
      slab(scene, span(from, to, 0.014), 0.962, 0.008, '#7fb3a6', 0.85);
      for (const at of [from, to - 0.008 * plan.ppm]) slab(scene, span(at, at + 0.008 * plan.ppm, 0.014), 0.11, 0.86, '#9cc7bd', 0.55);
      for (const part of [0.22, 0.78]) { // two clamps under each pane
        const mid = from + (to - from) * part;
        slab(scene, span(mid - 0.022 * plan.ppm, mid + 0.022 * plan.ppm, 0.045), 0.09, 0.09, '#b9bcc0').material = steel;
      }
    }
    slab(scene, thin(0.06), 0.99, 0.055, '#3a302a').material = bronze;
  });
  const { items, overhead, lamps, baths, duskGlow } = furnish(plan);
  // Three lamps that serve whichever room you are in (bedrooms aside), once it is evening.
  const accents = baths.length ? [0, 1, 2].map(() => new THREE.PointLight('#ffc98c', 0, 1.5, 2)) : [];
  for (const lamp of accents) {
    lamp.visible = false;
    lamps.add(lamp);
  }
  scene.add(items, lamps);
  roof.add(overhead);
  // A little self-light: real ceilings catch bounced light that the lamps below them do not give.
  const ceiling = new THREE.MeshStandardMaterial({ color: '#f4f1ea', emissive: plan.style === 'plan' ? '#3a352e' : '#221d17' });
  plan.floors.forEach((a) => { slab(roof, a, CEILING, 0.05, '#f6f5f2').material = ceiling; });

  const tags = new THREE.Group();
  for (const r of plan.rooms) {
    const tag = label(`${r.name}  ${r.size}`, { height: 0.28 });
    const [x, z] = plan.toM((r.area[0] + r.area[2]) / 2, (r.area[1] + r.area[3]) / 2);
    tag.position.set(x, 1.3, z);
    tags.add(tag);
  }
  scene.add(roof, tags);
  return { group: scene, roof, tags, shell, lamps, baths, accents, duskGlow };
}

// ---------- scenes and controls ----------
const site = new THREE.Scene();
const environment = buildEnvironment(renderer, site, () => say('The sky photo could not be loaded; using a plain sky.'));
const { group: complex, labels: towerLabels, setting, basement } = buildProject(label);
const placeLabels = new THREE.Group();
// The corner where VIP Road (south) meets the west road in OpenStreetMap; the plot is turned 15 degrees.
complex.position.set(5.4, 0, -8.7);
complex.rotation.y = THREE.MathUtils.degToRad(-15);
complex.add(towerLabels);
site.add(complex, placeLabels);
// Horizon scenery for the view out of a flat; the outside views keep it hidden.
const backdrop = buildBackdrop();
backdrop.position.copy(complex.position);
backdrop.rotation.y = complex.rotation.y;
backdrop.visible = false;
site.add(backdrop);
let time = 'day';
let showLabels = false;
let exposure = 0.55;

// Camera-style finishing for the outside view: contact shading, glow from lights, tone mapping.
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(site, camera));
const occlusion = new GTAOPass(site, camera, 1, 1);
const hideForOcclusion = occlusion.overrideVisibility.bind(occlusion);
occlusion.overrideVisibility = () => {
  hideForOcclusion();
  site.traverse((o) => { if (o.userData.noAO || o.isSprite) o.visible = false; });
};
occlusion.updateGtaoMaterial({ radius: 2.2, distanceExponent: 1.5, thickness: 1.8, scale: 1.5, samples: 16 });
occlusion.blendIntensity = 1;
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.35, 1.5);
composer.addPass(occlusion);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function relight() {
  const centre = new THREE.Vector3(complex.position.x, 0, complex.position.z);
  exposure = environment.setTime(time, centre, complex.rotation.y);
  bloom.enabled = time === 'evening';
}

/** Vertical field of view that shows `width` metres at `distance`, but never less than `least` degrees. */
const fitWidth = (width, distance, least) => Math.max(least, THREE.MathUtils.radToDeg(2 * Math.atan(width / (2 * distance * camera.aspect))));

/** Camera presets, given relative to the project's front. */
const BASEMENT_NOTE = 'Basement: an illustration only. The brochure gives no basement plan, so this layout and its bays are not the developer’s.';
let noted = false;
function siteView(name) {
  basement.visible = name === 'basement' || name === 'ramp';
  if (basement.visible) say(BASEMENT_NOTE);
  else if (noted) say('Click any flat on a tower to go inside. Drag to turn, scroll to zoom.'); // the note must not outstay the view
  noted = basement.visible;
  // Close views of the amenities, from the same corners as the brochure's garden pictures.
  const close = { club: [[752, 424, 6], [885, 262, 2.6], 55], play: [[1040, 318, 2.3], [850, 252, 3], 70],
    gate: [[44, 262, 2.5], [205, 208, 1.9], 58],
    rooftop: [[180, 1120, 82], [640, 520, 40], 42],
    terrace: [[92, 610, 17], [262, 475, 4.8], 62],
    drive: [[668, 492, 4.5], [800, 370, 0.4], 70],
    parking: [[872, 432, 3], [915, 540, 1.2], 70],
    // Inside: the target sits just ahead of the eye, so dragging looks around on the spot.
    foyer: [[456, 407, 2.15], [457, 407.1, 2.135], 78],
    lifts: [[540, 392, 2.1], [539.2, 392.6, 2.093], 76],
    stairs: [[470, 428, 2.0], [470, 427, 2.008], 80],
    lobbyb: [[452, 724, 2.1], [453, 723.55, 2.097], 82],
    lobbyc: [[852, 663, 2.1], [852.8, 663.6, 2.093], 82],
    // The basement sits 30 m below the site and is only drawn while one of these is open.
    basement: [[225, 546, -27.7], [226, 545.95, -27.705], 80],
    ramp: [[985, 195, -27.5], [986, 195.7, -27.51], 80],
    cctv: [[244, 196, 2.2], [272, 175, 2.6], 50],
    games: [[781.5, 229, 2.07], [782.5, 229, 2.055], 74],
    gym: [[856, 253, 5.55], [855.2, 252.3, 5.535], 80] }[name];
  if (close) {
    const [from, to] = close.slice(0, 2).map(([px, py, h]) => {
      const [sx, sz] = planPoint(px, py);
      return complex.localToWorld(new THREE.Vector3(sx, h, sz));
    });
    camera.fov = close[2];
    camera.updateProjectionMatrix();
    camera.position.copy(from);
    orbit.target.copy(to);
    const inside = ['foyer', 'games', 'gym', 'lifts', 'stairs', 'lobbyb', 'lobbyc', 'basement', 'ramp'].includes(name);
    orbit.maxDistance = inside ? from.distanceTo(to) : Infinity;
    orbit.enableZoom = !inside;
    orbit.rotateSpeed = inside ? 0.45 : 1;
    orbit.maxPolarAngle = inside ? Math.PI * 0.7 : Math.PI / 2 + 0.25;
    camera.near = inside ? 0.05 : 2;
    camera.updateProjectionMatrix();
    orbit.update();
    return;
  }
  orbit.maxDistance = Infinity;
  orbit.enableZoom = true;
  orbit.rotateSpeed = 1;
  camera.near = 2;
  const { x, z } = complex.position;
  const [turn, distance, height, target, fov = 50] = {
    // A long lens from the road corner; widened on narrow windows so the whole frontage fits.
    shops: [-0.12, 62, 6, 5, 46],
    brochure: [-0.66, 170, 17, 23, fitWidth(94, 170, 30)],
    hero: [-0.65, 125, 48, 20],
    street: [-0.5, 108, 2.2, 25],
    aerial: [-0.6, 150, 135, 6],
  }[name];
  camera.fov = fov;
  camera.updateProjectionMatrix();
  const a = complex.rotation.y + turn;
  camera.position.set(x + Math.sin(a) * distance, height, z + Math.cos(a) * distance);
  orbit.target.set(x, target, z);
  orbit.maxPolarAngle = Math.PI / 2 + 0.25; // street level looks up at the towers
  orbit.update();
}

const home = newScene();
const flatRoot = new THREE.Group(); // mirrored for flats whose plan is flipped
home.add(flatRoot);
// Each plan's model is built the first time it is visited.
const models = new Map();
let model = null;
let plan = null;
// Walking looks like the brochure's interior renders; "Plan furnishing" switches to what the unit plans draw.
let renderStyle = true;
const walkPlan = (type) => (renderStyle ? PLANS : PLAN_STYLE)[planOf(type).type];
function showPlan(next) {
  plan = next;
  if (!models.has(plan)) {
    const built = flatModel(plan);
    flatRoot.add(built.group);
    models.set(plan, built);
  }
  model = models.get(plan);
  for (const other of models.values()) other.group.visible = other === model;
  $('rooms').replaceChildren(...plan.rooms.map((r) => Object.assign(document.createElement('li'), { textContent: `${r.name}: ${r.size}` })));
  $('roomType').textContent = plan.type === '03' ? '03 / 04' : plan.type;
  $('roomJump').replaceChildren(...roomSpots(plan).map(jumpButton));
}
const daylight = home.children.filter((o) => o.isHemisphereLight || o.isDirectionalLight);
const bounce = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
let homeShadowsDirty = true;

let mode = 'site';
const look = { yaw: Math.PI / 2, pitch: -0.08 };
const pos = { x: 0, y: 0 };
const keys = new Set();

// ---------- picking a flat from outside ----------
let current = unit(0, 7, 4); // the flat shown until another is picked
let flight = null;
let returnView = null;

const marker = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshBasicMaterial({ color: '#2f7dff', transparent: true, opacity: 0.35, depthWrite: false }),
);
marker.visible = false;
marker.userData.noAO = true;
complex.add(marker);

const span = ([x1, y1, x2, y2], height) => {
  const [ax, az] = planPoint(x1, y1);
  const [bx, bz] = planPoint(x2, y2);
  return new THREE.Box3(new THREE.Vector3(ax - 0.6, TOWER.ground, az - 0.6), new THREE.Vector3(bx + 0.6, height, bz + 0.6));
};
// One box per flat stack and lift core, so a core in front of a flat blocks the click.
const towerBoxes = TOWERS.flatMap((t) => [...t.flats.map((f) => f.rect), t.core])
  .map((rect) => span(rect, TOWER.ground + TOWER.floors * TOWER.floor));
const ray = new THREE.Raycaster();

function pickUnit(event) {
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(
    ((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1,
  ), camera);
  complex.updateMatrixWorld();
  const local = ray.ray.clone().applyMatrix4(complex.matrixWorld.clone().invert());
  let nearest = null;
  for (const box3 of towerBoxes) {
    const hit = local.intersectBox(box3, new THREE.Vector3());
    if (hit && (!nearest || hit.distanceTo(local.origin) < nearest.distanceTo(local.origin))) nearest = hit;
  }
  return nearest && unitAt(nearest.x, nearest.y, nearest.z);
}

function highlight(u) {
  marker.visible = !!u;
  renderer.domElement.style.cursor = u ? 'pointer' : '';
  if (!u) return;
  marker.position.set(u.x, u.y + 1.5, u.z);
  marker.scale.set(u.width + 1.6, 2.95, u.depth + 1.6);
}

/** Outward direction of a flat's balcony, in world space. */
const outward = (u) => new THREE.Vector3(OUTWARD[u.balcony][0], 0, OUTWARD[u.balcony][1])
  .applyAxisAngle(new THREE.Vector3(0, 1, 0), complex.rotation.y);

function enter(u) {
  if (flight) return;
  current = u;
  highlight(u);
  returnView = { position: camera.position.clone(), target: orbit.target.clone(), fov: camera.fov };
  const target = complex.localToWorld(new THREE.Vector3(u.facadeX, u.y + 1.6, u.facadeZ));
  const to = target.clone().addScaledVector(outward(u), 9);
  orbit.enabled = false;
  flight = { start: performance.now(), from: camera.position.clone(), to, look: orbit.target.clone(), target, faded: false };
  say(`Going into ${u.name}…`);
}

function fly(now) {
  const t = Math.min(1, (now - flight.start) / 1600);
  const ease = t * t * (3 - 2 * t);
  camera.position.lerpVectors(flight.from, flight.to, ease);
  camera.lookAt(new THREE.Vector3().lerpVectors(flight.look, flight.target, Math.min(1, ease * 1.6)));
  if (t > 0.8 && !flight.faded) {
    flight.faded = true;
    $('fade').classList.add('on');
  }
  if (t === 1) {
    flight = null;
    setTimeout(() => {
      setMode('walk');
      $('fade').classList.remove('on');
    }, 250);
  }
}

$('back').onclick = () => {
  $('back').blur();
  setMode('site');
  if (returnView) {
    camera.position.copy(returnView.position);
    orbit.target.copy(returnView.target);
    camera.fov = returnView.fov;
    camera.updateProjectionMatrix();
    orbit.update();
  }
};

// The card naming the room you are standing in, with its size.
let carded = '';
let viewing = null; // a room button's view: its room, even where it looks in from next door, until you move
function showRoomCard() {
  if (viewing && (viewing.x !== pos.x || viewing.y !== pos.y)) viewing = null;
  const room = mode !== 'walk' ? null : viewing ? plan.rooms.find((r) => r.name === viewing.name) : roomAt(plan, pos.x, pos.y);
  if (room === undefined) return; // in a doorway: leave the card until you are through
  const key = room ? `${room.name} ${room.size}` : '';
  if (key === carded) return;
  carded = key;
  $('roomCard').hidden = !room;
  if (!room) return;
  const { feet, metres, area } = roomSize(room.size);
  $('roomCardName').textContent = room.name === 'Drawing room' ? 'Living room' : room.name;
  $('roomCardSize').textContent = feet;
  $('roomCardMore').textContent = `${metres} · about ${area} sq ft`;
}

function jumpButton(spot) {
  const b = document.createElement('button');
  b.textContent = spot.name;
  b.onclick = () => {
    b.blur();
    stopPhoto();
    endTrip();
    spin(false);
    Object.assign(pos, { x: spot.x, y: spot.y, eye: spot.eye });
    viewing = { name: spot.name, x: spot.x, y: spot.y };
    Object.assign(keyed, { x: 0, y: 0 });
    gait.speed = 0;
    Object.assign(look, { yaw: spot.yaw, pitch: spot.pitch ?? -0.25 });
    camera.fov = spot.fov ?? 75;
    camera.updateProjectionMatrix();
    say('Drag to look around.'); // the room card names the room and its size
  };
  return b;
}

// The layout view opens as the brochure's flat plan; the furnished 3D model is one button away.
let sheetType = '01';
let sheet3d = false;
/** Look at a plan the way its page is read: front edge nearest, the top of the view left to the buttons. */
function squareOn() {
  camera.position.set(0, 19, 9.2);
  orbit.target.set(0, 0, -0.7);
  orbit.update();
}
// Each type's brochure-style 3D plan is built the first time it is shown.
const plans3d = new Map();
function showSheet() {
  const flat = mode === 'flat';
  $('planSheet').hidden = !flat || sheet3d;
  for (const b of $('typeBar').children) b.classList.toggle('on', b.dataset.sheet ? b.dataset.sheet === sheetType : sheet3d);
  // The layout view shows the brochure plans; the furnished model is for walking through.
  flatRoot.visible = !flat;
  for (const group of plans3d.values()) group.visible = false;
  if (!flat) return;
  if (sheet3d) {
    if (!plans3d.has(sheetType)) plans3d.set(sheetType, home.add(buildPlan3d(sheetType)).children.at(-1));
    plans3d.get(sheetType).visible = true;
  }
  home.background = new THREE.Color('#fbfbf9');
  drawSheet($('planSheet'), sheetType);
  homeShadowsDirty = true;
  $('roomType').textContent = sheetType;
  say(layoutNote());
}
const tool = (text, onclick) => Object.assign(document.createElement('button'), { textContent: text, onclick });
$('typeBar').replaceChildren(
  ...Object.keys(SHEETS).map((type) => {
    const b = tool(`Type ${type}`, () => {
      b.blur();
      sheetType = type;
      showPlan(PLANS[SHEETS[type].plan]);
      applyMode();
      showSheet();
      squareOn();
    });
    b.dataset.sheet = type;
    return b;
  }),
  tool('3D model', () => {
    sheet3d = !sheet3d;
    showSheet();
  }),
);
$('planSheet').onclick = () => {
  $('planLarge').src = $('planSheet').toDataURL();
  $('planDialog').showModal();
};
$('planDialog').onclick = () => $('planDialog').close();
const layoutNote = () => (sheet3d
  ? `3 BHK, type ${sheetType}: the brochure plan stood up in 3D. Heights are illustrative. Drag to turn.`
  : `3 BHK, type ${sheetType}, redrawn from the brochure plan. Tap the plan to enlarge it.`);

// The view through the windows: the real scene, seen from this flat's floor and side.
const windowCamera = new THREE.PerspectiveCamera(75, 1, 1, 8000);
const windowView = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
// Phones and tablets walk with lighter finishing: fewer pixels, no contact shading or glow indoors,
// and the view outside redrawn only when you turn.
const PHONE = matchMedia('(pointer: coarse)').matches;
const drawnFacing = new THREE.Quaternion();
let drawnView = ''; // what the window picture was last drawn for, empty when it must be drawn again
let drawnAt = 0;

// Inside, the same finishing as outside: contact shading in corners and a soft glow round lamps.
const roomComposer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
roomComposer.addPass(new RenderPass(home, camera));
const roomShade = new GTAOPass(home, camera, 1, 1);
const hideForRoomShade = roomShade.overrideVisibility.bind(roomShade);
roomShade.overrideVisibility = () => {
  hideForRoomShade();
  home.traverse((o) => { if (o.material?.transparent || o.isSprite) o.visible = false; });
};
// The sky behind the windows must be left out: under the pass's normal material its
// screen-filling plane turns into a real 2 m panel in the middle of the flat.
const shadeRoom = roomShade.render.bind(roomShade);
roomShade.render = (...args) => {
  const sky = home.background;
  home.background = null;
  shadeRoom(...args);
  home.background = sky;
};
roomShade.updateGtaoMaterial({ radius: 0.65, distanceExponent: 1.5, thickness: 0.6, scale: 1.4, samples: 16 });
roomShade.blendIntensity = 0.95;
roomComposer.addPass(roomShade);
const roomGlow = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.45, 1.3);
roomGlow.enabled = !PHONE;
roomComposer.addPass(roomGlow);
if (PHONE) roomComposer.renderTarget1.samples = roomComposer.renderTarget2.samples = 2;
roomComposer.addPass(new OutputPass());

// Photo mode: the current view, ray-traced. Any movement returns to the live view.
let bedroomLift = 1; // bedrooms are lit low after dusk, so their photos are exposed longer
const photo = createPhotoMode(renderer);
let photoState = 'off'; // off, preparing or running
const PHOTO_PASSES = 300;

function stopPhoto() {
  if (photoState === 'off') return;
  photoState = 'off';
  $('photo').classList.remove('on');
  say(walkHint());
}

/** Whether a lamp at this spot can light what is seen: the room you are in, and the rooms open to it. */
function lampReach() {
  const holds = ({ rect: [x1, z1, x2, z2] }, at, margin) => {
    const z = at.z * flatRoot.scale.z;
    return at.x > x1 - margin && at.x < x2 + margin && z > z1 - margin && z < z2 + margin;
  };
  // where you stand and what you look into: a view from a doorway takes in the room beyond
  const ahead = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  const seen = [0, 0.8, 1.6].map((far) => camera.position.clone().addScaledVector(ahead, far));
  let lit = model.baths.filter((room) => seen.some((at) => holds(room, at, 0)));
  if (!lit.length) return (at) => Math.hypot(at.x - camera.position.x, at.z - camera.position.z) < 4.5;
  const open = /Drawing|Balcony|Kitchen/;
  if (lit.some((room) => open.test(room.name))) lit = [...new Set([...lit, ...model.baths.filter((room) => open.test(room.name))])];
  // lamps just overhead or behind you count too, as in a doorway
  const reaches = (at) => lit.some((room) => holds(room, at, 0.35)) || Math.hypot(at.x - camera.position.x, at.z - camera.position.z) < 2;
  reaches.bedroom = lit.some((room) => /^Bedroom/.test(room.name));
  return reaches;
}

async function startPhoto() {
  if (mode !== 'walk') return;
  if (photoState !== 'off') return stopPhoto();
  photoState = 'preparing';
  $('photo').classList.add('on');
  say('Preparing the photo…');
  const out = outward(current);
  const eye = complex.localToWorld(new THREE.Vector3(current.facadeX, current.y + 1.6, current.facadeZ)).addScaledVector(out, 2.2);
  try {
    camera.updateMatrixWorld();
    backdrop.visible = true;
    // by day it would shut the sky's light out of the traced picture; after dusk it is the sunset you see
    backdrop.userData.dome.visible = time === 'evening';
    const reaches = lampReach();
    bedroomLift = time === 'evening' && renderStyle && reaches.bedroom ? 1.35 : 1;
    // the view outside is held where it was while the room is brightened
    await photo.start({ home, camera, site, eye, turn: Math.atan2(out.z, -out.x), mirrored: flatRoot.scale.z < 0, exposure, reaches, view: 1 / bedroomLift });
    backdrop.visible = false;
    backdrop.userData.dome.visible = true;
    if (photoState === 'preparing') photoState = 'running';
  } catch (error) {
    stopPhoto();
    say(`Photo mode could not start: ${error.message}`);
  }
}

function renderPhoto() {
  // every lamp of the live view is traced, and bounced light adds to them, so it needs no extra exposure
  renderer.toneMappingExposure = time === 'evening' && renderStyle ? 1.3 * bedroomLift : renderStyle ? 1.1 : 0.62;
  const passes = photo.step();
  say(passes < PHOTO_PASSES ? `Photo sharpening: pass ${passes} of ${PHOTO_PASSES}. Drag to leave.` : 'Photo ready. Drag to leave.', passes < PHOTO_PASSES ? passes / PHOTO_PASSES : 0);
  if (passes >= PHOTO_PASSES) photoState = 'done';
}

function renderWalk() {
  const out = outward(current);
  const eye = complex.localToWorld(new THREE.Vector3(current.facadeX, current.y + 1.6, current.facadeZ));
  const turn = Math.atan2(out.z, -out.x); // the plan's balcony faces -x
  windowCamera.position.copy(eye).addScaledVector(out, 2.2);
  windowCamera.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn).multiply(camera.quaternion);
  windowCamera.aspect = camera.aspect;
  windowCamera.fov = camera.fov;
  windowCamera.updateProjectionMatrix();
  // From inside, the distance fills with scenery and softens into haze sooner.
  const { near, far } = site.fog;
  Object.assign(site.fog, { near: 160, far: 2300 });
  const evening = time === 'evening';
  const haze = site.fog.color.getHex();
  if (evening) site.fog.color.set('#8a7590'); // the last of the sunset in the haze
  backdrop.userData.dusk(evening);
  model.group.userData.dusk(evening);
  // In the evening the daylight at the windows fades to blue and the balcony lamp comes on.
  for (const lamp of model.lamps.children) {
    const { kind, color, strength } = lamp.userData;
    if (kind === 'daylight') {
      lamp.color.set(evening ? '#6f86c4' : color);
      lamp.intensity = strength * (evening ? 0.22 : 1);
    } else if (kind === 'dusk') lamp.intensity = evening ? 18 : 0;
    else if (kind === 'cook') { // the strip under the kitchen cabinets
      lamp.color.set(evening ? '#ffb766' : color);
      lamp.intensity = strength * (evening ? 1.5 : 1);
    }
    else if (kind === 'bath' || kind === 'sleep') { // ceiling light: warmer and lower after dusk, lowest over a bed
      lamp.color.set(evening ? '#ffbf80' : color);
      lamp.intensity = strength * (evening ? (kind === 'sleep' ? 0.3 : 0.7) : 1);
      // a traced bedroom has none of the live view's even fill, so its photo gets more ceiling light
      lamp.userData.photo = evening && kind === 'sleep' ? 2.6 : 1;
    }
  }
  model.duskGlow.emissiveIntensity = evening ? 2.4 : 0;
  if (model.accents.length) {
    // distance outside the room, then from its middle
    const cx = camera.position.x;
    const cz = camera.position.z * flatRoot.scale.z;
    const off = ({ x, z, rect: [x1, z1, x2, z2] }) => 100 * Math.hypot(Math.max(x1 - cx, 0, cx - x2), Math.max(z1 - cz, 0, cz - z2)) + Math.hypot(x - cx, z - cz);
    const bath = model.baths.reduce((best, b) => (off(b) < off(best) ? b : best));
    model.accents.forEach((lamp, i) => {
      const [x, y, z, colour, strength, reach] = bath.spots[i];
      lamp.visible = evening;
      lamp.position.set(x, y, z);
      lamp.color.set(colour);
      lamp.intensity = strength;
      lamp.distance = reach;
    });
  }
  const view = `${current.name} ${time} ${camera.fov.toFixed(1)}`;
  // on a phone the outdoors is most of the work, and it only looks different once you turn
  if (!PHONE || view !== drawnView || drawnFacing.angleTo(camera.quaternion) > 0.005 || performance.now() - drawnAt > 2000) {
    backdrop.visible = true;
    // names belong to the outside views, not to the scene seen through a window
    const names = [roadLabels, projectLabels, placeLabels, towerLabels];
    const shown = names.map((g) => g.visible);
    names.forEach((g) => { g.visible = false; });
    renderer.setRenderTarget(windowView);
    renderer.render(site, windowCamera);
    renderer.setRenderTarget(null);
    names.forEach((g, i) => { g.visible = shown[i]; });
    backdrop.visible = false;
    drawnView = view;
    drawnFacing.copy(camera.quaternion);
    drawnAt = performance.now();
  }
  Object.assign(site.fog, { near, far });
  site.fog.color.setHex(haze);
  home.background = windowView.texture;
  home.backgroundIntensity = exposure * 0.75;
  // The plan pages' pale colours bleach out at the exposure the darker styled rooms need.
  // After dusk the lamps carry the room, so open up a little for them and hold the sky where it was.
  const lift = evening && renderStyle ? 1.25 : 1;
  home.backgroundIntensity /= lift;
  renderer.toneMappingExposure = (renderStyle ? 0.9 : 0.62) * lift;
  roomShade.enabled = renderStyle && !PHONE; // on the pale plan finishes it draws false dark patches, on doors most of all
  if (homeShadowsDirty) {
    renderer.shadowMap.needsUpdate = true; // the flat does not move: draw its shadows once
    homeShadowsDirty = false;
  }
  roomComposer.render();
  // taken a moment after the room changes, once its pictures have loaded
  if (reflectFrom && performance.now() > reflectFrom) reflectRoom();
}

/** Photograph the living room for its floor. */
function reflectRoom() {
  reflectFrom = 0;
  const room = plan.rooms.find((r) => r.name === 'Drawing room');
  if (!reflection || !room || plan.style === 'plan') return;
  const [x1, y1, x2, y2] = room.area;
  const corner = (px, py, y) => {
    const [x, z] = plan.toM(px, py);
    return new THREE.Vector3(x, y, z * flatRoot.scale.z);
  };
  reflection.capture(home, new THREE.Box3().setFromPoints([corner(x1, y1, 0), corner(x2, y2, CEILING)]));
}

/** Forget the floor's reflection, and take it again shortly. */
function redoReflection() {
  reflection?.clear();
  reflectFrom = performance.now() + 2000;
}

/** Settings that depend on both the view and the plan on screen. */
function applyMode() {
  model.roof.visible = mode === 'walk';
  model.tags.visible = mode === 'flat';
  model.shell.scale.y = mode === 'flat' ? 0.45 : 1;
  flatRoot.scale.z = mode === 'walk' && current.mirror ? -1 : 1;
  // Walking uses the room lamps; the layout view uses plain daylight.
  model.lamps.visible = mode === 'walk';
  daylight.forEach((light) => { light.visible = mode !== 'walk'; });
  home.environment = mode === 'walk' ? bounce : null;
  home.environmentIntensity = renderStyle ? 0.26 : 0.55;
  // A mirrored flat turns its area lights to face backwards; a negative width faces them forwards again.
  for (const lamp of model.lamps.children) if (lamp.isRectAreaLight) lamp.width = lamp.userData.width * Math.sign(flatRoot.scale.z);
  homeShadowsDirty = true;
  redoReflection();
}

function setMode(next) {
  stopPhoto();
  endTrip();
  spin(false);
  const previous = mode;
  mode = next;
  keys.clear();
  Object.assign(keyed, { x: 0, y: 0 });
  gait.speed = 0;
  flight = null;
  marker.visible = false;
  renderer.domElement.style.cursor = '';
  $('unitBar').hidden = mode !== 'walk';
  $('unitName').textContent = current.name;
  home.background = mode === 'walk' ? windowView.texture : new THREE.Color('#cfe0f2');
  home.backgroundIntensity = 1;
  renderer.shadowMap.autoUpdate = mode !== 'walk';
  renderer.shadowMap.needsUpdate = true;
  orbit.enabled = mode !== 'walk';
  $('typeBar').hidden = mode !== 'flat';
  if (mode === 'walk' || !plan) showPlan(mode === 'walk' ? walkPlan(current.type) : planOf(current.type));
  applyMode();
  camera.fov = mode === 'walk' ? 75 : 50;
  showSheet();
  orbit.maxDistance = Infinity;
  orbit.enableZoom = true;
  orbit.rotateSpeed = 1;
  camera.near = mode === 'site' ? 2 : 0.05; // a far near-plane stops roads flickering into the ground
  camera.updateProjectionMatrix();
  renderer.toneMapping = mode === 'flat' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  $('siteTools').hidden = mode !== 'site';
  fitScreen();
  if (mode !== 'site') orbit.maxPolarAngle = Math.PI / 2 - 0.03;
  if (mode === 'site') {
    siteView('brochure');
    say('Click any flat on a tower to go inside. Drag to turn, scroll to zoom.');
  } else if (mode === 'flat') {
    squareOn();
    if (previous === 'walk') sheetType = current.type;
    else if (SHEETS[sheetType].plan !== plan.type) sheetType = plan.type;
  } else {
    Object.assign(pos, { x: plan.start.x, y: plan.start.y, eye: undefined });
    Object.assign(look, { yaw: plan.start.yaw, pitch: -0.08 });
    say(walkHint());
  }
  if (mode !== 'walk') orbit.update();
  for (const b of document.querySelectorAll('nav button')) b.classList.toggle('on', b.dataset.mode === mode);
}

document.querySelectorAll('nav button').forEach((b) => {
  b.onclick = () => { b.blur(); setMode(b.dataset.mode); };
});

let drag = null;
let press = null;
let leftPhoto = false; // that click only closed the photo
renderer.domElement.addEventListener('pointerdown', (e) => {
  leftPhoto = photoState !== 'off';
  stopPhoto();
  spin(false);
  press = [e.clientX, e.clientY];
  drag = [e.clientX, e.clientY];
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointerup', (e) => {
  drag = null;
  const clicked = press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 6;
  press = null;
  if (clicked && mode === 'walk' && e.button === 0 && !leftPhoto) {
    const route = destination(e);
    if (route) setOff(route);
    return;
  }
  if (!clicked || mode !== 'site' || e.button !== 0 || basement.visible) return;
  const u = pickUnit(e);
  if (u) enter(u);
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (mode !== 'site' || flight || drag) return;
  if (basement.visible) { // no flats to pick through the basement ceiling
    highlight(null);
    say(BASEMENT_NOTE);
    return;
  }
  const u = pickUnit(e);
  highlight(u);
  say(u ? `${u.name} · 3 BHK, type ${u.type} · click to go inside` : 'Click any flat on a tower to go inside. Drag to turn, scroll to zoom.');
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!drag || mode !== 'walk') return;
  if (trip && press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) >= 6) trip.turn = false; // you are steering
  look.yaw += (e.clientX - drag[0]) * 0.004 * flatRoot.scale.z;
  look.pitch = Math.max(-1.2, Math.min(1.2, look.pitch + (e.clientY - drag[1]) * 0.004));
  drag = [e.clientX, e.clientY];
});
// the ring follows the mouse over the floor
let hovered = 0;
renderer.domElement.addEventListener('pointermove', (e) => {
  if (mode !== 'walk' || drag || trip || e.pointerType === 'touch' || photoState !== 'off') return;
  if (e.timeStamp - hovered < 60) return; // finding the way is not free
  hovered = e.timeStamp;
  showRing(destination(e));
});
renderer.domElement.addEventListener('pointerleave', () => { if (!trip) ring.visible = false; });
addEventListener('keydown', (e) => {
  if (mode === 'walk' && /^(Key[WASD]|Arrow)/.test(e.code)) { steps.wake(); stopPhoto(); keys.add(e.code); e.preventDefault(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// ---------- click to walk ----------
const ring = new THREE.Group(); // where a click will take you
for (const [inner, outer, opacity, color] of [[0.19, 0.27, 1, '#d9b866'], [0.27, 0.3, 0.8, '#234a31'], [0, 0.07, 0.9, '#d9b866']]) {
  const disc = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2;
  disc.userData.noAO = true;
  ring.add(disc);
}
ring.visible = false;
home.add(ring);
let trip = null; // the walk under way
let spinning = false; // the slow all-round look
const turnTo = (from, to, share) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/** The point of the flat under the pointer, as somewhere to stand, with the way there. */
function destination(event) {
  const r = renderer.domElement.getBoundingClientRect();
  camera.updateMatrixWorld();
  ray.setFromCamera(new THREE.Vector2(
    ((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1,
  ), camera);
  home.updateMatrixWorld();
  // Window glass and sheer curtains are looked through, so a click on the balcony beyond counts.
  const seen = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const hit = ray.intersectObject(model.group, true).find(({ object }) => object.isMesh && seen(object)
    && object.material.visible !== false && !(object.material.transparent && object.material.opacity < 0.9)
    && !(object.material.transmission > 0));
  if (!hit || hit.point.y > 2.2) return null; // the ceiling is not somewhere to go
  // step back from a wall or a piece of furniture towards where you are looking from
  const back = hit.point.y < 0.05 ? 0 : 0.25;
  const x = hit.point.x - ray.ray.direction.x * back;
  const z = (hit.point.z - ray.ray.direction.z * back) * flatRoot.scale.z;
  const [ox, oz] = plan.toM(0, 0);
  const route = findRoute(plan, pos, { x: (x - ox) * plan.ppm, y: (z - oz) * plan.ppm });
  return route && route.length > 1 ? route : null;
}

function showRing(route) {
  ring.visible = !!route;
  renderer.domElement.style.cursor = route ? 'pointer' : '';
  if (!route) return;
  const [x, z] = plan.toM(route.at(-1).x, route.at(-1).y);
  ring.position.set(x, 0.03, z * flatRoot.scale.z);
}

/** How far you can see from a spot, at chest height, before something is in the way. */
function openness(at, yaw) {
  const [x, z] = plan.toM(at.x, at.y);
  const sz = flatRoot.scale.z;
  let nearest = 6;
  ray.camera = camera; // the model has sprites, which cannot be tested without one
  for (const off of [-0.3, 0, 0.3]) {
    ray.set(new THREE.Vector3(x, 1.3, z * sz), new THREE.Vector3(-Math.sin(yaw + off), 0, -Math.cos(yaw + off) * sz));
    const hit = ray.intersectObject(model.group, true).find(({ object }) => object.isMesh && object.visible && object.material.visible !== false);
    if (hit) nearest = Math.min(nearest, hit.distance);
  }
  return nearest;
}

/** The way to face on arrival: straight on, unless that is into a wall; then the nearest open view. */
function arrivalYaw(route) {
  const a = route.at(-2);
  const b = route.at(-1);
  const heading = Math.atan2(a.x - b.x, a.y - b.y);
  home.updateMatrixWorld();
  if (openness(b, heading) >= 2) return heading;
  let best = heading;
  let score = -Infinity;
  for (let k = 0; k < 24; k++) {
    const turn = (k / 24) * Math.PI * 2 - Math.PI;
    const value = Math.min(openness(b, heading + turn), 4) - Math.abs(turn) * 0.35;
    if (value > score) [best, score] = [heading + turn, value];
  }
  return best;
}

// An easy indoor walk: metres a second, and how quickly it is taken up and left off.
const PACE = 1.35;
const PUSH = 1.6;
const WALK_FOV = 70; // a little longer than the still views' lens, so rooms do not rush past

const steps = createSteps();
let soundOn = localStorage.getItem('greenLegacySound') !== 'off';
const gait = { far: 0, speed: 0 }; // how far the feet have come, and how fast they are going
const keyed = { x: 0, y: 0 }; // walking speed from the keys, metres a second in plan directions

function setOff(corners) {
  const route = smooth(plan, corners);
  const marks = [0]; // how far along each point is, in metres
  for (let i = 1; i < route.length; i++) marks.push(marks[i - 1] + Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y) / plan.ppm);
  const total = marks.at(-1);
  trip = {
    route, marks, total, gone: 0, turn: true, face: arrivalYaw(route),
    speed: trip?.speed ?? Math.hypot(keyed.x, keyed.y), // a new click on the way keeps you walking
    pace: Math.max(PACE, total / 7), // a long way round is taken a little faster
  };
  showRing(route);
}

/** The place `far` metres along the route. */
function along(far) {
  const { route, marks } = trip;
  let i = 1;
  while (i < marks.length - 1 && marks[i] < far) i++;
  const k = Math.min(1, Math.max(0, (far - marks[i - 1]) / (marks[i] - marks[i - 1] || 1)));
  return { x: route[i - 1].x + (route[i].x - route[i - 1].x) * k, y: route[i - 1].y + (route[i].y - route[i - 1].y) * k };
}

function endTrip() {
  trip = null;
  ring.visible = false;
}

/** Walks on along the route, looking where you are going. */
function travel(dt) {
  const left = trip.total - trip.gone;
  // the eyes lead the feet: look at a point a little way ahead, and at the view on the last metre
  let want = trip.face;
  if (left > 1 && trip.total > 0.6) {
    const ahead = along(trip.gone + 0.9);
    want = Math.atan2(pos.x - ahead.x, pos.y - ahead.y);
  }
  const off = Math.atan2(Math.sin(want - look.yaw), Math.cos(want - look.yaw));
  const steering = trip.turn && trip.total > 0.6;
  if (steering) {
    look.yaw += Math.max(-2.4 * dt, Math.min(2.4 * dt, off * Math.min(1, dt * 4)));
    look.pitch += (-0.08 - look.pitch) * Math.min(1, dt * 3);
  }
  // set off gently, slow while still turning round, and ease up before stopping
  const facing = steering && left > 1 ? Math.max(0.2, Math.cos(off)) : 1;
  const top = Math.min(trip.pace * facing, Math.sqrt(2 * PUSH * left) + 0.08);
  trip.speed = top > trip.speed ? Math.min(top, trip.speed + PUSH * dt) : Math.max(top, trip.speed - PUSH * 2 * dt);
  trip.gone = Math.min(trip.total, trip.gone + trip.speed * dt);
  Object.assign(pos, along(trip.gone));
  const settle = Math.min(1, dt * 2.5);
  pos.eye = (pos.eye ?? 1.6) + (1.56 - (pos.eye ?? 1.6)) * settle;
  if (trip.gone >= trip.total && (!steering || Math.abs(off) < 0.03)) {
    endTrip();
    say(walkHint());
  }
}

function spin(on) {
  spinning = on;
  $('spin').classList.toggle('on', on);
}

function walk(dt) {
  const held = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const forward = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
  const side = (held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')) * flatRoot.scale.z;
  if (forward || side) endTrip();
  const before = { x: pos.x, y: pos.y };
  if (trip) travel(dt);
  if (spinning) look.yaw += dt * 0.45;
  // the keys take up speed and lose it as legs do
  const fx = -Math.sin(look.yaw);
  const fz = -Math.cos(look.yaw);
  const ease = Math.min(1, dt * (forward || side ? 6 : 9));
  const pace = PACE / Math.max(1, Math.hypot(forward, side)); // no faster on the diagonal
  keyed.x = trip ? 0 : keyed.x + ((fx * forward - fz * side) * pace - keyed.x) * ease;
  keyed.y = trip ? 0 : keyed.y + ((fz * forward + fx * side) * pace - keyed.y) * ease;
  if (Math.hypot(keyed.x, keyed.y) > 0.02) {
    const x = pos.x + keyed.x * dt * plan.ppm;
    const y = pos.y + keyed.y * dt * plan.ppm;
    if (plan.canStand(x, pos.y)) pos.x = x; // axes separately, so you slide along walls
    if (plan.canStand(pos.x, y)) pos.y = y;
  }
  // the step: the same whether the keys or a click are moving you
  const moved = Math.hypot(pos.x - before.x, pos.y - before.y) / plan.ppm;
  gait.speed += (moved / Math.max(dt, 0.001) - gait.speed) * Math.min(1, dt * 10);
  const weight = Math.min(1, gait.speed / PACE);
  const landed = Math.floor((gait.far + moved) / STRIDE) > Math.floor(gait.far / STRIDE);
  gait.far += moved;
  if (landed && soundOn) steps.step(floorAt(plan, pos.x, pos.y), weight);
  if (moved > 0.001 && Math.abs(camera.fov - WALK_FOV) > 0.05) {
    camera.fov += (WALK_FOV - camera.fov) * Math.min(1, dt * 2);
    camera.updateProjectionMatrix();
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || weight < 0.02;
  const { rise, side: lean, roll } = sway(gait.far, still ? 0 : weight);
  const [mx, mz] = plan.toM(pos.x, pos.y);
  const yaw = current.mirror ? Math.PI - look.yaw : look.yaw;
  camera.position.set(mx + Math.cos(yaw) * lean, (pos.eye ?? 1.6) + rise, mz * flatRoot.scale.z - Math.sin(yaw) * lean);
  camera.rotation.set(look.pitch, yaw, roll, 'YXZ');
}

/** Size the pictures to the view, with fewer pixels for walking on a phone. */
function fitScreen() {
  const { clientWidth: w, clientHeight: h } = $('view');
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, PHONE && mode === 'walk' ? 1.35 : 2));
  drawnView = '';
  renderer.setSize(w, h);
  composer.setPixelRatio(renderer.getPixelRatio());
  roomComposer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  roomComposer.setSize(w, h);
  stopPhoto();
  windowView.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(fitScreen).observe($('view'));

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (mode === 'walk') walk(dt);
  showRoomCard();
  if (flight) fly(now);
  if (mode === 'site' && !basement.visible && camera.position.y < 1.7) camera.position.y = 1.7; // stay above ground
  towerLabels.visible = placeLabels.visible = projectLabels.visible = showLabels;
  renderer.toneMappingExposure = exposure;
  if (lobby.open) lobby.render(now);
  else if (mode === 'site') composer.render();
  else if (mode === 'walk') {
    if (photoState === 'running') renderPhoto();
    else if (photoState !== 'done') renderWalk();
  }
  else renderer.render(home, camera);
});

document.querySelectorAll('[data-map]').forEach((el) => {
  el.onclick = () => { el.blur(); $('mapDialog').showModal(); };
  if (el.tagName === 'IMG') el.onkeydown = (e) => { if (e.key === 'Enter') el.onclick(); };
});
document.querySelectorAll('[data-view]').forEach((b) => {
  b.onclick = () => { b.blur(); siteView(b.dataset.view); };
});
$('renderStyle').onclick = (e) => {
  e.currentTarget.blur();
  stopPhoto();
  endTrip();
  renderStyle = !renderStyle;
  e.currentTarget.classList.toggle('on', !renderStyle);
  showPlan(walkPlan(current.type));
  applyMode();
  if (!plan.canStand(pos.x, pos.y)) Object.assign(pos, { x: plan.start.x, y: plan.start.y, eye: undefined });
  say(renderStyle ? 'Styled and arranged after the brochure’s interior pictures.' : 'Furnished where the brochure’s unit plan draws things.');
};
$('photo').onclick = (e) => { e.currentTarget.blur(); endTrip(); spin(false); ring.visible = false; startPhoto(); };
const showSound = () => { $('sound').textContent = soundOn ? '🔊 Footsteps' : '🔇 Footsteps'; $('sound').classList.toggle('on', soundOn); };
showSound();
$('sound').onclick = (e) => {
  e.currentTarget.blur();
  soundOn = !soundOn;
  localStorage.setItem('greenLegacySound', soundOn ? 'on' : 'off');
  steps.wake();
  showSound();
};
addEventListener('pointerdown', () => steps.wake()); // sound may only start from a click
$('spin').onclick = (e) => { e.currentTarget.blur(); stopPhoto(); spin(!spinning); };
// One switch, shown both outside and inside a flat.
for (const id of ['evening', 'walkEvening']) {
  $(id).onclick = (e) => {
    time = time === 'day' ? 'evening' : 'day';
    for (const other of ['evening', 'walkEvening']) $(other).classList.toggle('on', time === 'evening');
    e.target.blur();
    relight();
    redoReflection();
  };
}
$('realMap').onclick = (e) => {
  showRealMap = !showRealMap;
  setting.visible = !showRealMap;
  if (realMap) realMap.visible = showRealMap;
  e.target.classList.toggle('on', showRealMap);
  e.target.blur();
  say(showRealMap ? 'Real roads and names around the plot. Neighbouring blocks are approximate stand-ins.'
    : "Surroundings as drawn in the developer's renders. Not a survey of what is there.");
};
$('labels').onclick = (e) => {
  showLabels = !showLabels;
  e.target.classList.toggle('on', showLabels);
  e.target.blur();
};

relight();
setMode('site');
requestAnimationFrame(() => requestAnimationFrame(() => $('loader').remove())); // the first picture is up

mapData()
  .then((data) => {
    surroundings(site, complex, data, placeLabels);
    relight();
    if (mode === 'site') setMode('site');
  })
  .catch((error) => {
    $('places').replaceChildren(Object.assign(document.createElement('li'), { textContent: 'Unavailable' }));
    say(`Surroundings could not be loaded: ${error.message}. Reload to retry.`);
  });

// The toolbar floats over the view on a wide screen: what is pinned to the view's top starts below it.
const toolbar = document.querySelector('.bar');
new ResizeObserver(() => toolbar.parentElement.style.setProperty('--bar', `${toolbar.offsetHeight}px`)).observe(toolbar);

// One kind of view is listed at a time, so that the toolbar stays low.
const kinds = [...document.querySelectorAll('[data-cat]')];
const viewGroups = document.querySelectorAll('.views > .group');
kinds.forEach((button, i) => {
  button.onclick = () => {
    kinds.forEach((other, k) => {
      other.classList.toggle('on', k === i);
      viewGroups[k].hidden = k !== i;
    });
  };
});

// The floor number beside the pointer, while it rests on a flat of the towers.
const floorTag = document.createElement('div');
floorTag.id = 'floorTag';
floorTag.hidden = true;
document.body.append(floorTag);
const hideFloorTag = () => { floorTag.hidden = true; };
for (const type of ['pointerdown', 'pointerleave', 'wheel']) renderer.domElement.addEventListener(type, hideFloorTag, { passive: true });
renderer.domElement.addEventListener('pointermove', (e) => {
  const u = mode === 'site' && !flight && !drag && !basement.visible && e.pointerType === 'mouse' ? pickUnit(e) : null;
  floorTag.hidden = !u;
  if (!u) return;
  const [tower, floor, flat] = u.name.split(', ');
  const number = document.createElement('b');
  number.textContent = flat.replace('flat', 'Unit');
  floorTag.replaceChildren(number, `${tower} · ${floor}`);
  // beside the pointer, and on its other side near the right or bottom edge of the window
  const { offsetWidth: w, offsetHeight: h } = floorTag;
  floorTag.style.left = `${e.clientX + 16 + w > innerWidth ? e.clientX - 12 - w : e.clientX + 16}px`;
  floorTag.style.top = `${e.clientY + 16 + h > innerHeight ? e.clientY - 12 - h : e.clientY + 16}px`;
});

// Search by unit number. The same number can be in more than one tower, so each match is listed.
/** Opens a flat from wherever you are: flown into from outside, or straight in from indoors. */
function openUnit(u) {
  lobby.close(); // Enter in the search box does not press a toolbar button
  $('findList').hidden = true;
  $('findText').value = '';
  $('findText').blur();
  hideFloorTag();
  if (mode === 'site') {
    siteView('brochure');
    enter(u);
  } else {
    current = u;
    setMode('walk');
  }
}

function matches(text) {
  const words = text.toLowerCase().replace(/tower|floor|flat|unit/g, ' ');
  const number = Number(words.match(/\d+/)?.[0]);
  const letter = words.match(/[a-z]/)?.[0];
  const floor = Math.floor(number / 100);
  if (!(floor >= 1 && floor <= TOWER.floors)) return [];
  return TOWERS.flatMap((tower, t) => {
    const flat = number % 100;
    const wanted = !letter || tower.name.toLowerCase().endsWith(letter);
    return wanted && tower.flats[flat - 1] ? [unit(t, floor, flat)] : [];
  });
}

function listMatches() {
  const text = $('findText').value.trim();
  const found = matches(text);
  $('findList').hidden = !text;
  $('findList').replaceChildren(...found.map((u) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `${u.name} · type ${u.type}`;
    button.onclick = () => openUnit(u);
    return button;
  }));
  if (text && !found.length) {
    const note = document.createElement('p');
    note.textContent = `No such unit. Try 101 to ${TOWER.floors}04, or B 302.`;
    $('findList').append(note);
  }
  return found;
}

$('findText').addEventListener('input', listMatches);
$('findText').addEventListener('keydown', (e) => {
  e.stopPropagation(); // typing must not walk you about
  if (e.key === 'Escape') $('findList').hidden = true;
});
$('findUnit').onsubmit = (e) => {
  e.preventDefault();
  const found = listMatches();
  if (found.length === 1) openUnit(found[0]);
};

// The lift lobby of any floor, over the view. A tap on a flat's door there opens that flat.
const lobby = createLobby({
  renderer,
  holder: $('view'),
  environment: () => bounce,
  photo,
  onFlat: openUnit,
  onClose: () => { homeShadowsDirty = true; drawnView = ''; },
});
/** The lobby outside the flat last looked at. */
function openLobby() {
  stopPhoto();
  endTrip();
  spin(false);
  hideFloorTag();
  lobby.show(current.tower, current.floor);
}
for (const button of document.querySelectorAll('[data-lobby]')) button.onclick = () => { button.blur(); openLobby(); };
// picking anything on the toolbar leaves the lobby
document.querySelector('.bar').addEventListener('click', (e) => {
  if (e.target.closest('button') && !e.target.closest('[data-lobby], [data-cat]')) lobby.close();
}, true);
