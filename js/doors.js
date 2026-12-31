// The flat's doors: veneered leaves standing open as on the plan, their frames and ironmongery, and the glazed
// sliding door to the balcony. The plan gives where they are; the styling is typical, not the developer's.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { hingeAt, mainDoor, leafOf } from './units.js';
import { surface, tiled } from './realism.js';

const HEAD = 2.2; // the top of an ordinary opening, as the wall above it is built

let shared = null;
/** A lacquered veneer, laid with its grain upright. It gives back a little of its own colour, as polished
 *  wood does with the room around it: without that a door in shade reads as a black slab. */
const polished = (id, tint) => {
  const material = surface(new THREE.MeshPhysicalMaterial({ color: tint, clearcoat: 0.45, clearcoatRoughness: 0.22 }), id, 1.3, { relief: 0.15 });
  material.emissive = new THREE.Color(tint).multiplyScalar(0.12);
  material.emissiveMap = material.map;
  return tiled(material, 1.3, true);
};
function finishes() {
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  shared ??= {
    leaf: polished('teak_veneer', '#e2d6c8'), // photographed veneers
    grand: polished('american_walnut_veneer', '#f0b48a'), // the main door, a shade deeper
    frame: polished('teak_veneer', '#b8a08a'),
    groove: std('#3a2416', 0.6),
    metal: std('#b8955c', 0.3, { metalness: 0.95 }), // brushed brass, as in the interiors
    black: std('#161514', 0.35, { metalness: 0.4 }),
    lens: std('#0b0d10', 0.05, { metalness: 0.6 }),
    sill: std('#2b2826', 0.25),
    aluminium: std('#2a2a2c', 0.35, { metalness: 0.7 }),
    glass: std('#cfe3ea', 0.05, { transparent: true, opacity: 0.16, depthWrite: false }),
  };
  return shared;
}

/** `pale` is the single finish the plan-style model paints its joinery with, in place of the veneer. */
export function addDoors(parent, plan, pale) {
  const all = finishes();
  const M = pale ? { ...all, leaf: pale, grand: pale, frame: pale, groove: pale } : all;
  const group = new THREE.Group();
  parent.add(group);
  const m = (pixels) => pixels / plan.ppm;

  /** A box `w` along the run, `d` across it, standing on `y`; the run is turned with `run`. */
  function part(run, material, along, y, across, w, h, d, round = 0.003) {
    const geometry = new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.2, h / 2.2, d / 2.2));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(along, y + h / 2, across);
    mesh.castShadow = material !== M.glass;
    mesh.receiveShadow = true;
    run.add(mesh);
    return mesh;
  }
  function disc(run, material, along, y, across, r, deep) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, deep, 20), material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(along, y, across);
    run.add(mesh);
  }
  /** A group at the middle of a plan rectangle whose x runs along its long side. */
  function runOf([x1, y1, x2, y2]) {
    const run = new THREE.Group();
    const [x, z] = plan.toM((x1 + x2) / 2, (y1 + y2) / 2);
    run.position.set(x, 0, z);
    const wide = x2 - x1 >= y2 - y1;
    run.rotation.y = wide ? 0 : -Math.PI / 2; // local +x then points along plan +y
    group.add(run);
    return { run, long: m(Math.max(x2 - x1, y2 - y1)), thick: m(Math.min(x2 - x1, y2 - y1)) };
  }

  /** Plan pixels from the hinge end of a leaf to the nearest doorway. */
  function reachOf([x1, y1, x2, y2], hinge) {
    const wide = x2 - x1 >= y2 - y1;
    const [x, y] = wide ? [hinge < 0 ? x1 : x2, (y1 + y2) / 2] : [(x1 + x2) / 2, hinge < 0 ? y1 : y2];
    return Math.min(...plan.doors.map(([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d))));
  }
  const entrance = mainDoor(plan);
  const main = leafOf(plan, entrance);
  /** The main door is shown shut, at the outer face of its wall: there is no lobby modelled beyond it, so
   *  standing open it would show the sky. Gives its place and the end it is hung on. */
  function shut() {
    const [x1, y1, x2, y2] = entrance;
    const wide = x2 - x1 >= y2 - y1;
    const room = plan.rooms.find((r) => r.name === 'Drawing room').area;
    const inset = 0.035 * plan.ppm; // within the jambs
    const slim = 0.045 * plan.ppm;
    const beyond = wide ? (y1 + y2) / 2 > (room[1] + room[3]) / 2 : (x1 + x2) / 2 > (room[0] + room[2]) / 2;
    const rect = wide
      ? [x1 + inset, beyond ? y2 - slim : y1, x2 - inset, beyond ? y2 : y1 + slim]
      : [beyond ? x2 - slim : x1, y1 + inset, beyond ? x2 : x1 + slim, y2 - inset];
    // hung at the same end as the plan draws it
    const from = (x, y) => Math.hypot((main[0] + main[2]) / 2 - x, (main[1] + main[3]) / 2 - y);
    const hinge = wide ? (from(x1, y1) <= from(x2, y1) ? -1 : 1) : (from(x1, y1) <= from(x1, y2) ? -1 : 1);
    return { rect, hinge };
  }
  for (const leaf of plan.leaves) {
    const closed = leaf === main ? shut() : null;
    const { run, long } = runOf(closed ? closed.rect : leaf);
    const hinge = closed ? closed.hinge : hingeAt(leaf, plan.doors); // -1 the low end of the run, 1 the high end
    const free = -hinge;
    const stray = closed ? 0 : reachOf(leaf, hinge); // how far short of its doorway the plan draws it
    if (stray > 0.08 * plan.ppm) run.position.add(new THREE.Vector3(hinge * m(stray), 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), run.rotation.y));
    const grand = leaf === main;
    part(run, grand ? M.grand : M.leaf, 0, 0.012, 0, long, 2.14, 0.038, 0.004);
    for (const face of [-1, 1]) {
      const z = face * 0.02;
      const x = free * (long / 2 - 0.075);
      if (grand) decorate(run, face, free, long);
      else {
        panel(run, face, free, long, 0.16, 0.8); // two raised panels, each in a shadow groove with a brass bead
        panel(run, face, free, long, 1.14, 0.9);
        disc(run, M.metal, x, 1.02, z + face * 0.006, 0.028, 0.01); // rose
        disc(run, M.metal, x, 1.02, z + face * 0.028, 0.01, 0.04); // neck
        part(run, M.metal, x - free * 0.055, 1.01, z + face * 0.05, 0.13, 0.018, 0.018, 0.008); // lever
      }
      disc(run, M.metal, x, 0.88, z + face * 0.008, 0.022, 0.012); // lock
      part(run, M.black, x, 0.868, z + face * 0.015, 0.004, 0.024, 0.002, 0.001); // keyway
    }
    for (const y of [0.22, 1.05, 1.86]) part(run, M.metal, hinge * (long / 2 + 0.004), y, 0, 0.014, 0.11, 0.044, 0.005);
  }

  /** A raised panel on a door face, standing `rise` high from `y`. */
  function panel(run, face, free, long, y, rise) {
    const wide = long - 0.2;
    const z = face * 0.019;
    part(run, M.groove, 0, y - 0.018, z + face * 0.001, wide + 0.036, rise + 0.036, 0.002, 0.001);
    part(run, M.leaf, 0, y, z + face * 0.006, wide, rise, 0.012, 0.006);
    for (const s of [-1, 1]) part(run, M.metal, s * (wide / 2 - 0.035), y + 0.035, z + face * 0.0125, 0.005, rise - 0.07, 0.002, 0.001);
    for (const dy of [0.035, rise - 0.04]) part(run, M.metal, 0, y + dy, z + face * 0.0125, wide - 0.07, 0.005, 0.002, 0.001);
  }

  /** The main door's face: a fluted panel beside the lock, brass lines, a long pull and a spy hole. */
  function decorate(run, face, free, long) {
    const z = face * 0.019;
    const wide = long * 0.42;
    const mid = -free * (long / 2 - 0.07 - wide / 2);
    const slats = Math.round(wide / 0.036);
    for (let i = 0; i < slats; i++) {
      part(run, M.grand, mid + (i - (slats - 1) / 2) * (wide / slats), 0.1, z + face * 0.006, (wide / slats) * 0.68, 1.96, 0.014, 0.007);
    }
    for (const s of [-1, 1]) part(run, M.metal, mid + s * (wide / 2 + 0.014), 0.1, z + face * 0.004, 0.009, 1.96, 0.008, 0.002);
    for (const y of [0.1, 2.051]) part(run, M.metal, mid, y, z + face * 0.004, wide + 0.037, 0.009, 0.008, 0.002);
    const x = free * (long / 2 - 0.13);
    part(run, M.metal, x, 0.93, z + face * 0.055, 0.026, 0.62, 0.026, 0.012); // pull
    for (const y of [0.99, 1.47]) disc(run, M.metal, x, y, z + face * 0.028, 0.01, 0.05);
    disc(run, M.metal, 0, 1.5, z + face * 0.008, 0.02, 0.012);
    disc(run, M.lens, 0, 1.5, z + face * 0.016, 0.009, 0.004);
  }

  for (const door of plan.doors) {
    const { run, long, thick } = runOf(door);
    if (long > 2) { // the sliding door: two glazed panels each side, the middle left open
      const side = long * 0.22;
      for (const end of [-1, 1]) {
        for (const [lane, inset] of [[-0.02, 0], [0.02, 0.04]]) {
          const x = end * (long / 2 - side / 2 - inset);
          part(run, M.glass, x, 0.07, lane, side - 0.08, 2.52, 0.008);
          for (const s of [-1, 1]) part(run, M.aluminium, x + s * (side / 2 - 0.022), 0.02, lane, 0.044, 2.6, 0.032);
          for (const y of [0.02, 2.56]) part(run, M.aluminium, x, y, lane, side, 0.06, 0.032);
        }
        part(run, M.metal, end * (long / 2 - side - 0.015), 0.92, 0.046, 0.016, 0.3, 0.016, 0.007); // pull
      }
      for (const lane of [-0.02, 0.02]) part(run, M.metal, 0, 0, lane, long, 0.012, 0.01); // track
      continue;
    }
    const jamb = 0.035;
    const depth = thick + 0.012;
    for (const end of [-1, 1]) {
      part(run, M.frame, end * (long / 2 - jamb / 2), 0, 0, jamb, HEAD, depth);
      for (const face of [-1, 1]) { // a stepped architrave
        part(run, M.frame, end * (long / 2 + 0.012), 0, face * (thick / 2 + 0.008), 0.064, HEAD + 0.044, 0.014, 0.005);
        part(run, M.leaf, end * (long / 2 + 0.028), 0, face * (thick / 2 + 0.019), 0.024, HEAD + 0.052, 0.012, 0.006);
      }
      part(run, M.groove, end * (long / 2 - jamb - 0.005), 0, 0, 0.01, HEAD - jamb, 0.03); // the stop the leaf shuts against
    }
    part(run, M.frame, 0, HEAD - jamb, 0, long, jamb, depth);
    for (const face of [-1, 1]) {
      part(run, M.frame, 0, HEAD - 0.012, face * (thick / 2 + 0.008), long + 0.09, 0.064, 0.015, 0.005);
      part(run, M.leaf, 0, HEAD + 0.028, face * (thick / 2 + 0.019), long + 0.11, 0.024, 0.012, 0.006);
    }
    part(run, M.sill, 0, 0, 0, long - jamb * 2, 0.008, thick);
  }
}
