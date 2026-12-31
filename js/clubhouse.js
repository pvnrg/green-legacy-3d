// The club house, gazebo, garden and play area in the north-east of the plot. Positions are read off the
// brochure's ground floor plan (in the same plan pixels as units.js); the look follows its garden renders.
import * as THREE from 'three';
import { site } from './units.js';

export function buildClubhouse({ b, origin, block, group, green, plane, sign, M }) {
  const px = 1 / 14.8; // one plan pixel in metres
  const add = (geometry, material, x, y, z, rotY = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** A box w x h x d metres with its foot at height y, centred on a plan pixel. */
  const box = (x, z, y, w, h, d, material, rotY = 0) => {
    const [mx, mz] = site(x, z);
    b.add(origin, mx, y, mz, w, h, d, material, rotY);
  };
  const post = (x, z, y, radius, height, material) => {
    const [mx, mz] = site(x, z);
    add(new THREE.CylinderGeometry(radius, radius, height, 12), material, mx, y + height / 2, mz);
  };

  // ---------- club house: indoor games below, gym above ----------
  // Ground floor: glazed games room on the left, solid stair wall on the right.
  block([778, 190, 865, 262], 0.15, 0.3, M.kerb);
  block([865, 190, 897, 262], 0.15, 3.35, M.cream);
  block([778, 190, 865, 192], 0.45, 3.05, M.cream);
  block([778, 192, 780, 261], 0.45, 3.05, M.cream);
  block([779, 261, 865, 261.4], 0.45, 3.0, M.club);
  for (let x = 779; x <= 865; x += 14.3) box(x, 262, 0.45, 0.07, 3.0, 0.08, M.frame);
  box(822, 262, 2.75, 86 * px, 0.06, 0.08, M.frame);
  const [sx, sz] = site(881, 262);
  plane(group, sign('CLUB HOUSE', '#c9ac97', '#3c2f27', 512, 112, '600 58px Georgia, serif'), 2, 0.44, sx, 2.3, sz + 0.03);

  // Upper floor: the gym wrapped in timber fins, with an open planted terrace beside it.
  block([776, 188, 899, 264], 3.5, 0.28, M.timberDark);
  block([779, 190, 865, 192], 3.78, 3.0, M.cream);
  for (let x = 777; x <= 866; x += 2.6) box(x, 264, 3.6, 0.055, 3.3, 0.14, M.timber);
  for (let z = 190; z <= 262; z += 2.6) box(776.5, z, 3.6, 0.14, 3.3, 0.055, M.timber);
  block([866, 192, 896, 232], 3.78, 2.9, M.cream);
  block([866, 232, 896, 232.4], 3.78, 2.9, M.club);
  for (let x = 866; x <= 896; x += 10) box(x, 233, 3.78, 0.06, 2.9, 0.07, M.frame);
  block([866, 261, 899, 264], 3.78, 1.05, M.cream);
  block([896, 232, 899, 261], 3.78, 1.05, M.cream);
  for (let x = 869; x <= 893; x += 8) {
    box(x, 256, 3.9, 0.45, 0.55, 0.45, M.dark);
    green.shrub(...site(x, 256), 0.45, 4.35);
  }
  box(897, 262, 3.78, 0.14, 3.0, 0.14, M.dark);
  block([775, 187, 901, 266], 6.85, 0.3, M.dark);
  for (const x of [872, 890]) box(x, 248, 6.81, 0.18, 0.04, 0.18, M.clubLight);

  // ---------- gazebo: timber pergola over two tables, with a slatted screen behind ----------
  block([898, 190, 1044, 239], 0.15, 0.3, M.deck);
  for (const x of [900, 952, 993, 1042]) {
    for (const z of [192, 237]) box(x, z, 0.45, 0.18, 2.75, 0.18, M.timber);
  }
  for (const z of [192, 237]) box(971, z, 3.2, 150 * px, 0.22, 0.2, M.timber);
  for (let x = 900; x <= 1044; x += 7) box(x, 214.5, 3.42, 0.09, 0.14, 55 * px, M.timber);
  for (const z of [203, 214.5, 226]) box(971, z, 3.56, 150 * px, 0.07, 0.09, M.timber);
  for (const x of [920, 945, 970, 995, 1020]) box(x, 214, 3.36, 0.16, 0.05, 0.16, M.clubLight);
  for (let x = 898; x <= 1044; x += 3.4) box(x, 188.5, 0.45, 0.09, 2.4, 0.07, M.timberDark);
  block([898, 187, 1044, 189.5], 2.85, 0.12, M.timberDark);
  for (let x = 905; x <= 1040; x += 9) green.shrub(...site(x, 193), 0.55, 0.45);
  for (const x of [926, 1010]) {
    post(x, 216, 0.45, 0.05, 0.7, M.frame);
    post(x, 216, 1.15, 0.55, 0.05, M.white2);
    for (const [dx, dz] of [[-12, 0], [12, 0], [0, -12], [0, 12]]) {
      box(x + dx, 216 + dz, 0.9, 0.45, 0.08, 0.45, M.white2);
      box(x + dx, 216 + dz, 0.45, 0.3, 0.45, 0.3, M.frame);
      box(x + dx * 1.3, 216 + dz * 1.3, 0.98, dz ? 0.45 : 0.08, 0.45, dz ? 0.08 : 0.45, M.white2);
    }
  }

  // ---------- garden: a raised lawn with curved steps at the road-side corner ----------
  const corner = 36; // radius of the rounded corner, plan pixels
  const shape = new THREE.Shape();
  const to = (x, z) => [site(x, z)[0], -site(x, z)[1]]; // the shape is drawn flat, then laid down
  shape.moveTo(...to(759, 275));
  for (const [x, z] of [[916, 275], [916, 240], [989, 240], [989, 380], [759 + corner, 380]]) shape.lineTo(...to(x, z));
  shape.quadraticCurveTo(...to(759, 380), ...to(759, 380 - corner));
  const lawn = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false });
  lawn.rotateX(-Math.PI / 2);
  add(lawn, [M.lawn, M.dark], 0, 0.15, 0);
  const [ox, oz] = site(759 + corner * 0.75, 380 - corner * 0.75);
  for (let step = 1; step <= 3; step++) {
    const radius = (corner * 0.62 + step * 6) * px;
    add(new THREE.CylinderGeometry(radius, radius, 0.45 - step * 0.11, 32, 1, false, Math.PI * 1.5, Math.PI / 2), M.stoneStep,
      ox, 0.15 + (0.45 - step * 0.11) / 2, oz);
  }
  /** Dark stone planter full of shrubs. */
  const planter = (x1, z1, x2, z2) => {
    block([x1, z1, x2, z2], 0.15, 0.65, M.dark);
    const along = x2 - x1 > z2 - z1;
    for (let at = 5; at < Math.max(x2 - x1, z2 - z1) - 3; at += 8) {
      green.shrub(...site(along ? x1 + at : (x1 + x2) / 2, along ? (z1 + z2) / 2 : z1 + at), 0.55, 0.75);
    }
  };
  for (const [x1, x2] of [[800, 842], [868, 918], [944, 989]]) planter(x1, 382, x2, 395);
  planter(744, 192, 757, 290);
  planter(744, 300, 757, 338);
  planter(899, 241, 914, 273);
  green.spreading(...site(750, 320), 0.6); // kept low and to one side so the club house shows
  green.conifer(...site(935, 389), 0.6, 1.5);
  green.spreading(...site(978, 389), 0.6);
  for (const z of [248, 259, 268]) green.conifer(...site(906, z), 0.7, 0.8);
  for (let x = 770; x <= 975; x += 34) {
    box(x, 379, 0.6, 0.1, 0.5, 0.1, M.frame); // path lights along the lawn
    box(x, 379, 1.1, 0.14, 0.1, 0.14, M.clubLight);
  }

  // ---------- children's play area on a striped soft floor ----------
  block([990, 240, 1044, 380], 0.15, 0.3, M.turf);
  for (let z = 243, i = 0; z < 378; z += 9, i++) block([990, z, 1044, z + 4.5], 0.451, 0.01, [M.stripeSand, M.stripeTeal, M.stripeSand, M.stripeClay][i % 4]);
  // merry-go-round
  post(1012, 290, 0.46, 0.95, 0.12, M.brick);
  post(1012, 290, 0.55, 0.06, 0.75, M.brick);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const [x, z] = [1012 + Math.cos(a) * 9, 290 + Math.sin(a) * 9];
    box(x, z, 0.82, 0.5, 0.07, 0.3, M.teal, -a + Math.PI / 2);
    const [mx, mz] = site(x, z);
    add(new THREE.TorusGeometry(0.28, 0.025, 8, 20, Math.PI), M.frame, mx, 0.9, mz, -a + Math.PI / 2);
  }
  // spring riders, seesaws and a slide
  for (const [x, z] of [[1005, 318], [1028, 330]]) {
    post(x, z, 0.46, 0.09, 0.4, M.frame);
    box(x, z, 0.86, 0.75, 0.22, 0.2, M.brick);
    box(x + 4, z, 1.08, 0.18, 0.34, 0.2, M.brick);
    box(x, z, 1.08, 0.24, 0.05, 0.24, M.teal);
  }
  for (const z of [254, 266]) {
    post(1016, z, 0.46, 0.14, 0.35, M.teal);
    box(1016, z, 0.8, 2.3, 0.07, 0.16, M.yellow);
    for (const x of [1001, 1031]) box(x, z, 0.87, 0.28, 0.08, 0.28, M.brick);
  }
  const [lx, lz] = site(1018, 358);
  add(new THREE.BoxGeometry(0.55, 0.07, 2.3), M.slide, lx, 1.05, lz).rotation.x = 0.55;
  box(1018, 342, 0.46, 0.7, 1.2, 0.6, M.timber);
  box(1018, 342, 1.66, 0.8, 0.08, 0.7, M.yellow);

  // ---------- transformer platform and the ramp to the basement ----------
  block([746, 147, 1043, 186], 0.15, 0.45, M.kerb);
  block([1047, 147, 1136, 397], 0.15, 0.04, M.ramp);
  for (let z = 232; z < 392; z += 11) block([1049, z, 1134, z + 1.2], 0.19, 0.012, M.dark);
  block([1045, 232, 1048, 397], 0.15, 0.9, M.dark);
}
