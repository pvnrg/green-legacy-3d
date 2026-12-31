// Driveway, paved islands and parking bays. The curves are traced from the brochure's ground floor plan
// (same plan pixels as units.js); the block paving follows its pictures of the walkway and the gate.
import * as THREE from 'three';
import { site } from './units.js';
import { drawn } from './indoor.js';

/** 2 m x 2 m of concrete block paving: 'weave' for the court, 'brick' for the parking bays. */
function pavers(colours, joint, bond) {
  let n = 23;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const map = drawn(512, 512, (ctx) => {
    ctx.fillStyle = joint;
    ctx.fillRect(0, 0, 512, 512);
    const brick = (x, y, w, h) => {
      ctx.fillStyle = colours[Math.floor(r() * colours.length)];
      ctx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
    };
    if (bond === 'weave') {
      for (let i = 0; i < 8; i++) {
        for (let k = 0; k < 8; k++) {
          for (const half of [0, 32]) {
            if ((i + k) % 2) brick(i * 64 + half, k * 64, 32, 64);
            else brick(i * 64, k * 64 + half, 64, 32);
          }
        }
      }
    } else {
      for (let row = 0; row < 16; row++) {
        for (let x = row % 2 ? -32 : 0; x < 512; x += 64) brick(x, row * 32, 64, 32);
      }
    }
  }, [0.5, 0.5]); // shape and box UVs are in metres
  return new THREE.MeshStandardMaterial({ map, roughness: 0.85, envMapIntensity: 0.5 });
}

// Light islands, clockwise, in plan pixels. Everything else in the court is the darker driveway.
const ISLANDS = [
  // along the north wall
  [[436, 150], [745, 150], [742, 188], [700, 207], [650, 204], [600, 185], [550, 202], [500, 207], [450, 198], [436, 190]],
  // beside Tower A's plinth
  [[503, 236], [640, 237], [648, 290], [637, 350], [650, 400], [688, 440], [695, 470], [670, 495], [615, 500], [565, 520], [545, 565], [503, 574]],
  // around Tower C
  [[700, 737], [705, 590], [715, 535], [745, 485], [790, 471], [845, 482], [910, 490], [960, 476], [1010, 465], [1050, 473], [1072, 510], [1070, 570], [1057, 620], [1053, 737]],
  // by Tower B's entry
  [[610, 737], [612, 668], [640, 645], [700, 640], [690, 690], [700, 737]],
];

export function buildPaving({ block, group }) {
  const driveway = pavers(['#4e433d', '#463c37', '#564a43', '#3f3632'], '#2e2825', 'weave');
  const island = pavers(['#c9b9a4', '#bfae99', '#d3c4af', '#b7a692'], '#8d8174', 'weave');
  const bays = pavers(['#857872', '#7a6e69', '#90837c', '#736763'], '#504845', 'brick');
  const plinth = pavers(['#9a9c94', '#92948c', '#a2a49c'], '#74766f', 'brick');
  const cream = new THREE.MeshStandardMaterial({ color: '#e3d8c6', roughness: 0.6 });
  const line = new THREE.MeshStandardMaterial({ color: '#f1efe8', roughness: 0.7 });
  const kerb = new THREE.MeshStandardMaterial({ color: '#b4b1ab', roughness: 0.8 });

  /** A flat polygon at height y; `smooth` rounds it through its corners. */
  const area = (points, y, material, smooth) => {
    const flat = points.map(([px, py]) => {
      const [x, z] = site(px, py);
      return new THREE.Vector2(x, -z);
    });
    const shape = new THREE.Shape();
    shape.moveTo(flat[0].x, flat[0].y);
    if (smooth) shape.splineThru(flat.slice(1));
    else flat.slice(1).forEach((p) => shape.lineTo(p.x, p.y));
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const rect = ([x1, z1, x2, z2], y, material) => area([[x1, z1], [x2, z1], [x2, z2], [x1, z2]], y, material);

  area([[436, 148], [1047, 148], [1047, 397], [1143, 397], [1143, 737], [436, 737]], 0.153, driveway);
  ISLANDS.forEach((points) => area(points, 0.156, island, true));

  // Hollow plinth floors, the tiled walk beside Tower A's foyer, and the painted bays.
  for (const r of [[545, 235, 634, 340], [545, 446, 634, 577], [776, 495, 1053, 570], [776, 570, 861, 620], [977, 570, 1053, 670]]) rect(r, 0.159, plinth);
  for (const r of [[503, 237, 544, 376], [503, 446, 544, 576], [861, 570, 977, 620]]) rect(r, 0.158, cream);
  const bay = (cx, cz, alongX) => {
    const [w, d] = alongX ? [68, 30] : [30, 68];
    const [x1, z1, x2, z2] = [cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2];
    for (const r of [[x1, z1, x2, z1 + 1.2], [x1, z2 - 1.2, x2, z2], [x1, z1, x1 + 1.2, z2], [x2 - 1.2, z1, x2, z2]]) rect(r, 0.162, line);
  };
  for (const [x, z] of [[592, 255], [592, 290], [590, 323], [590, 478], [590, 545]]) bay(x, z, true);
  for (const x of [799, 835, 870, 961, 996, 1031]) bay(x, 535, false);
  for (const [x, z] of [[814, 592], [1015, 590], [1015, 638]]) bay(x, z, true);

  // Parking along both roads: brick bays nose to the shops, a light strip between cars, a kerb band.
  rect([119, 240, 166, 950], 0.153, bays);
  rect([166, 903, 1053, 950], 0.154, bays);
  for (let py = 270; py <= 790; py += 84) for (const d of [14, 42, 70]) rect([121, py + d - 1, 162, py + d + 1], 0.158, line);
  for (let px = 265; px <= 1020; px += 84) for (const d of [14, 42, 70]) if (px + d < 1050) rect([px + d - 1, 906, px + d + 1, 948], 0.158, line);
  block([119, 240, 123, 950], 0.1, 0.09, kerb);
  block([123, 946, 1053, 950], 0.1, 0.09, kerb);
}
