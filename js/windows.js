// The flat's windows: two sliding shutters in an aluminium frame over a stone sill. The plan gives where they
// are; the section and ironmongery are typical, not the developer's.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let shared = null;
function finishes() {
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  shared ??= {
    frame: std('#2b2c2f', 0.38, { metalness: 0.65 }),
    seal: std('#0d0d0e', 0.8),
    stone: std('#35302c', 0.18, { metalness: 0.1 }),
    metal: std('#c9c6c0', 0.28, { metalness: 0.95 }),
    glass: std('#bcd6de', 0.02, { metalness: 0.2, transparent: true, opacity: 0.14, depthWrite: false }),
  };
  return shared;
}

/** `rect` is the opening in plan pixels; `sill` and `head` are its heights in metres. */
export function addWindow(parent, plan, rect, sill, head) {
  const M = finishes();
  const [x1, y1, x2, y2] = rect;
  const wide = x2 - x1 >= y2 - y1;
  const long = Math.max(x2 - x1, y2 - y1) / plan.ppm;
  const thick = Math.min(x2 - x1, y2 - y1) / plan.ppm;
  const run = new THREE.Group(); // local x runs along the opening
  const [x, z] = plan.toM((x1 + x2) / 2, (y1 + y2) / 2);
  run.position.set(x, 0, z);
  run.rotation.y = wide ? 0 : -Math.PI / 2;
  parent.add(run);

  function part(material, along, y, across, w, h, d, round = 0.003) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.2, h / 2.2, d / 2.2)), material);
    mesh.position.set(along, y + h / 2, across);
    mesh.castShadow = material !== M.glass;
    mesh.receiveShadow = true;
    run.add(mesh);
  }

  const height = head - sill;
  const [rim, stile] = [0.045, 0.05];
  // outer frame with its two tracks
  for (const end of [-1, 1]) part(M.frame, end * (long / 2 - rim / 2), sill, 0, rim, height, 0.1);
  for (const y of [sill, head - rim]) part(M.frame, 0, y, 0, long, rim, 0.1);
  for (const lane of [-0.022, 0.022]) part(M.metal, 0, sill + rim, lane, long - 2 * rim, 0.008, 0.008);
  // the two shutters, lapping at the middle
  const leaf = (long - 2 * rim) / 2 + stile / 2;
  const [low, tall] = [sill + rim + 0.008, height - 2 * rim - 0.008];
  for (const side of [-1, 1]) {
    const lane = side * 0.022;
    const mid = side * (long / 2 - rim - leaf / 2);
    for (const end of [-1, 1]) {
      part(M.frame, mid + end * (leaf / 2 - stile / 2), low, lane, stile, tall, 0.032, 0.006);
      part(M.seal, mid + end * (leaf / 2 - stile), low + 0.05, lane, 0.008, tall - 0.1, 0.012);
    }
    for (const y of [low, low + tall - 0.06]) part(M.frame, mid, y, lane, leaf - 2 * stile, 0.06, 0.032, 0.006);
    part(M.glass, mid, low + 0.05, lane, leaf - 2 * stile, tall - 0.1, 0.006, 0.001);
    // a pull on the meeting stile, on each face
    const grip = mid - side * (leaf / 2 - stile / 2);
    const at = Math.min(1.05, low + tall / 2);
    for (const face of [-1, 1]) part(M.metal, grip, at, lane + face * 0.022, 0.014, 0.16, 0.012, 0.005);
  }
  // polished stone at the foot, standing proud of the wall on both faces
  part(M.stone, 0, sill - 0.03, 0, long + 0.08, 0.034, thick + 0.08, 0.008);
}
