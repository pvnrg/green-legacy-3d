// The surroundings as the developer's renders draw them (pages 7, 9 and 22): two wide roads with a rounded
// outer corner, green verges, dense trees and apartment blocks behind. This is artwork, not a survey; the
// map-based surroundings are built separately and can be switched back on.
import * as THREE from 'three';
import { site } from './units.js';
import { surface } from './realism.js';
import { lightPools } from './night.js';

export function buildSetting({ b, origin, group, green, life, M }) {
  const [minX, minZ] = site(119, 148);
  const [maxX, maxZ] = site(1143, 950);
  const midZ = maxZ + 9; // centre lines of the two 18 m roads
  const midX = minX - 9;
  const reach = 320;
  let n = 41;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const std = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

  /** A flat shape given in (x, z), laid at height y. */
  const flat = (start, steps, y, material) => {
    const shape = new THREE.Shape();
    shape.moveTo(start[0], -start[1]);
    for (const [x, z, cx, cz] of steps) {
      if (cx === undefined) shape.lineTo(x, -z);
      else shape.quadraticCurveTo(cx, -cz, x, -z);
    }
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // Open ground, then brighter verges beside the roads.
  const field = surface(std('#7d9a55'), 'sparse_grass', 4);
  flat([-900, -900], [[900, -900], [900, 900], [-900, 900]], 0.012, field);
  const [outerX, outerZ, bend] = [midX - 9, midZ + 9, 20];
  const corner = (inset) => [
    [outerX - inset, outerZ + inset - bend],
    [[outerX - inset + bend, outerZ + inset, outerX - inset, outerZ + inset]],
  ];
  /** The band between the plot and a line `inset` outside the roads, following the rounded corner. */
  const band = (inset, y, material) => {
    const [start, steps] = corner(inset);
    flat(start, [...steps, [reach, outerZ + inset], [reach, maxZ - 2], [minX + 2, maxZ - 2], [minX + 2, -reach], [outerX - inset, -reach]], y, material);
  };
  // The same drawn turf as the garden, toned down: at this size it reads pale in full sun.
  const verge = surface(std('#a9c78d', 0.95, { map: M.lawn.map, envMapIntensity: 0.35 }), 'sparse_grass', 3, { colour: false });
  M.verge = verge;
  band(34, 0.02, verge);
  band(2.2, 0.03, std('#c6c2b8', 0.85)); // pale footpath round the outside
  M.road = surface(std('#8b8d92'), 'asphalt_02', 5);
  band(0, 0.045, M.road);

  groundCover({ group, green, r, std, outerX, outerZ, reach, b, origin, M });

  // Lane lines: a broken line down each carriageway and a solid one at each edge.
  const paint = (x, z, w, d) => b.add(origin, x, 0.047, z, w, 0.006, d, M.white2);
  for (const off of [-4.6, 4.6]) {
    for (let x = minX + 9; x < reach; x += 6) paint(x, midZ + off, 3, 0.14);
    for (let z = -reach; z < maxZ - 9; z += 6) paint(midX + off, z, 0.14, 3);
  }
  for (const off of [-8.3, 8.3]) {
    for (let x = minX + 9; x < reach; x += 4) paint(x, midZ + off, 4, 0.1);
    for (let z = -reach; z < maxZ - 9; z += 4) paint(midX + off, z, 0.1, 4);
  }

  // Hedged medians beyond the stretch beside the plot.
  const median = (x, z, alongX) => {
    const size = (long, short) => (alongX ? [long, short] : [short, long]);
    const put = (y, h, long, short, material) => {
      const [w, d] = size(long, short);
      b.add(origin, x, y, z, w, h, d, material);
    };
    put(0.05, 0.3, 4.7, 1.15, M.kerb);
    put(0.35, 0.45, 4.7, 0.6, M.leafy);
    for (const h of [0.65, 1.1]) put(h, 0.05, 4.7, 0.95, M.rails);
  };
  for (let x = maxX + 62; x < reach; x += 4.8) median(x, midZ, true);
  for (let z = minZ - 44; z > -reach; z -= 4.8) median(midX, z, false);

  // Street lamps along the outer footpaths.
  const lamp = (x, z, dx, dz) => {
    b.add(origin, x, 0, z, 0.2, 8, 0.2, M.pole);
    b.add(origin, x + dx, 7.85, z + dz, dx ? 2 : 0.12, 0.12, dz ? 2 : 0.12, M.pole);
    b.add(origin, x + dx * 2, 7.75, z + dz * 2, 0.55, 0.14, 0.55, M.lamp);
  };
  for (let x = minX + 14; x < reach; x += 27) lamp(x, outerZ + 1.2, 0, -0.9);
  for (let z = maxZ - 14; z > -reach; z -= 27) lamp(outerX - 1.2, z, 0.9, 0);

  const pools = [];
  for (let x = minX + 14; x < reach; x += 27) pools.push([x, outerZ - 0.8, 11, 9]);
  for (let z = maxZ - 14; z > -reach; z -= 27) pools.push([outerX + 0.8, z, 9, 11]);
  lightPools(group, pools, 0.07, '#ffc98a', 0.34);

  // Traffic.
  for (let x = minX + 6; x < 240; x += 13 + r() * 30) {
    const lane = r() < 0.5 ? -1 : 1;
    life.car(x, midZ + lane * 4.4, lane > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (let z = maxZ - 22; z > -220; z -= 16 + r() * 30) {
    const lane = r() < 0.5 ? -1 : 1;
    life.car(midX + lane * 4.4, z, lane > 0 ? Math.PI : 0);
  }

  // Apartment blocks in the distance, behind the plot as seen from the road corner.
  const skins = ['#c7a98a', '#a8765a', '#b5ada2', '#7d766f', '#cdb89c'].map((c) => std(c, 0.85));
  const blocks = [];
  const frame = std('#efeae0', 0.8);
  const rail = std('#3a3734', 0.5);
  const plinth = std('#4a4641', 0.7);
  const tank = std('#2f3336', 0.6);
  const tower = (x, z, w, d, floors) => {
    const skin = skins[Math.floor(r() * skins.length)];
    const accent = skins[(skins.indexOf(skin) + 2) % skins.length];
    const h = floors * 3;
    blocks.push([x - w / 2 - 6, z - d / 2 - 6, x + w / 2 + 6, z + d / 2 + 6]);
    b.add(origin, x, 0, z, w, h, d, skin);
    /** A box on one of the four faces: `k` along it, `out` proud of it. */
    const on = (face, k, y, width, height, depth, material, out = 0) => {
      const s = face % 2 ? -1 : 1;
      if (face < 2) b.add(origin, x + k, y, z + s * (d / 2 + out + depth / 2), width, height, depth, material);
      else b.add(origin, x + s * (w / 2 + out + depth / 2), y, z + k, depth, height, width, material);
    };
    for (let face = 0; face < 4; face++) {
      const span = face < 2 ? w : d;
      const bays = Math.max(3, Math.floor(span / 3.6));
      const step = span / bays;
      for (let bay = 0; bay < bays; bay++) {
        const k = -span / 2 + step * (bay + 0.5);
        const balcony = bay % 3 === 1;
        if (bay % 3 === 2) on(face, k + step / 2 - 0.2, 0, 0.4, h + 1.1, 0.35, accent); // fin running up the face
        for (let f = 1; f < floors; f++) { // ground floor is the plinth below
          const y = f * 3;
          const lit = r() < 0.3 ? M.farLit : M.farDark;
          if (balcony) {
            on(face, k, y, step * 0.86, 2.4, 0.06, M.farDark); // open doors in shade
            on(face, k, y - 0.14, step * 0.92, 0.16, 1.15, frame);
            on(face, k, y, step * 0.92, 0.95, 0.07, rail, 1.08);
            on(face, k, y + 0.95, step * 0.92, 0.07, 0.12, frame, 1.06);
          } else {
            on(face, k, y + 0.7, 1.9, 1.6, 0.05, frame);
            on(face, k, y + 0.8, 1.7, 1.4, 0.04, lit, 0.05);
            on(face, k, y + 0.8, 0.07, 1.4, 0.03, frame, 0.09);
            on(face, k, y + 2.35, 2.2, 0.12, 0.55, frame); // sunshade
            if (r() < 0.25) on(face, k + 0.5, y + 0.15, 0.7, 0.45, 0.3, M.white); // air conditioner
          }
        }
      }
      on(face, 0, 0, span + 0.3, 3, 0.2, plinth);
      for (let k = -span / 2 + 2; k < span / 2 - 1; k += 4) on(face, k, 0.1, 2.8, 2.4, 0.06, r() < 0.5 ? M.farLit : M.farDark, 0.2);
      on(face, 0, 3, span + 1.4, 0.18, 0.7, frame);
      on(face, 0, h, span + 0.2, 1.1, 0.25, skin, -0.25); // parapet
    }
    // lift room, water tanks and solar panels on the roof
    b.add(origin, x - w * 0.18, h, z, w * 0.26, 3, d * 0.42, accent);
    b.add(origin, x - w * 0.18, h + 3, z, w * 0.29, 0.2, d * 0.46, frame);
    for (const s of [-1, 1]) b.add(origin, x + w * 0.12, h + 0.6, z + s * d * 0.2, 2, 1.6, 2, tank);
    for (let k = 0; k < 3; k++) b.add(origin, x + w * 0.3, h + 0.5, z - d * 0.25 + k * d * 0.25, w * 0.16, 0.08, d * 0.16, M.farDark);
  };
  for (const [x, z, w, d, floors] of [
    [-20, -175, 30, 16, 9], [45, -215, 24, 18, 12], [-95, -235, 34, 15, 8], [120, -170, 22, 22, 13],
    [185, -130, 26, 16, 10], [215, -40, 18, 30, 12], [175, -225, 28, 18, 11], [-175, -150, 16, 28, 9],
    [-200, -40, 16, 26, 7], [250, -150, 20, 20, 14], [60, -300, 32, 16, 10],
  ]) tower(x, z, w, d, floors);

  // Dense trees behind and beside the plot, thinning out with distance; the road corner stays open.
  const clear = (x, z) => !blocks.some(([x1, z1, x2, z2]) => x > x1 && x < x2 && z > z1 && z < z2)
    && !(x > outerX - 3 && z > midZ - 12 && z < outerZ + 3) && !(x > outerX - 3 && x < midX + 12 && z < outerZ)
    && !(x > outerX - 3 && x < maxX + 4 && z > minZ - 4);
  const plant = (x, z, s) => clear(x, z) && green.tree(x, z, s);
  const belt = (x1, z1, x2, z2, step) => {
    for (let x = x1; x < x2; x += step) {
      for (let z = z1; z < z2; z += step) plant(x + r() * step * 0.8, z + r() * step * 0.8, 1.1 + r() * 0.9);
    }
  };
  belt(minX - 2, minZ - 48, maxX + 58, minZ - 5, 5);
  belt(maxX + 5, minZ - 5, maxX + 58, maxZ - 4, 5);
  belt(midX - 75, -170, midX - 14, minZ + 8, 8);
  belt(midX - 14, -170, maxX + 110, minZ - 48, 10);
  belt(maxX + 58, minZ - 48, maxX + 150, maxZ - 4, 10);
  belt(maxX + 10, outerZ + 36, maxX + 150, outerZ + 80, 12);
  for (let i = 0; i < 700; i++) {
    const [x, z] = [(r() - 0.5) * 760, -r() * 420 + 80];
    if (Math.hypot(x, z) > 130 && !(x < outerX && z > -60)) plant(x, z, 0.9 + r());
  }
}

/** Soft patches of darker, lighter and dry grass, so that no stretch of ground is one flat green. */
function mottle(r) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const ctx = c.getContext('2d');
  for (const [count, small, big, colours] of [
    [160, 30, 130, ['40,70,25', '130,150,60', '150,130,80']],
    [1400, 4, 22, ['30,55,20', '165,175,95', '140,115,75']],
  ]) {
    for (let i = 0; i < count; i++) {
      const size = small + r() * (big - small);
      const [x, y] = [r() * 1024, r() * 1024];
      const colour = colours[Math.floor(r() * colours.length)];
      for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) { // wraps at the edges
        const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, size);
        g.addColorStop(0, `rgba(${colour},0.34)`);
        g.addColorStop(1, `rgba(${colour},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - size, y + dy - size, size * 2, size * 2);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.repeat.set(9, 9);
  return t;
}

/** Tufts, shrub beds, hedges, gravel walks and young trees on the open ground beyond the two roads. */
function groundCover({ group, green, r, std, outerX, outerZ, reach, b, origin, M }) {
  // lies just over the turf and under the footpaths and roads
  const patches = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2),
    std('#ffffff', 1, { map: mottle(r), transparent: true, depthWrite: false }));
  patches.position.y = 0.024;
  patches.receiveShadow = true;
  patches.userData.noAO = true;
  group.add(patches);

  /** A spot on the open ground west of the west road or south of the south road. */
  const spot = (from, to) => {
    const off = from + r() * (to - from);
    return r() < 0.5 ? [outerX - off, -reach * 0.6 + r() * (reach * 0.6 + outerZ + to)] : [outerX - to + r() * (reach * 0.8 + to), outerZ + off];
  };

  // tufts of longer grass: a fan of fine blades that lean out and droop
  const blades = new THREE.BufferGeometry();
  const points = [];
  for (let k = 0; k < 16; k++) {
    const a = k * 2.4;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const foot = 0.02 + (k % 4) * 0.025;
    const [x, z] = [dx * foot, dz * foot];
    const tall = 0.14 + (k % 5) * 0.035;
    const [wx, wz] = [-dz * 0.012, dx * 0.012]; // half the width, across the lean
    const bend = [x + dx * 0.05, tall * 0.75, z + dz * 0.05];
    points.push(x - wx, 0, z - wz, x + wx, 0, z + wz, ...bend);
    points.push(x + wx * 0.5, tall * 0.4, z + wz * 0.5, x + dx * 0.15, tall, z + dz * 0.15, ...bend);
  }
  blades.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  blades.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const tufts = new THREE.InstancedMesh(blades, std('#ffffff', 1, { side: THREE.DoubleSide }), 9000);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let clump = [0, 0];
  for (let i = 0; i < tufts.count; i++) {
    if (i % 12 === 0) clump = spot(3, 60);
    dummy.position.set(clump[0] + (r() - 0.5) * 3, 0.02, clump[1] + (r() - 0.5) * 3);
    dummy.rotation.set(0, r() * 6, 0);
    dummy.scale.setScalar(0.7 + r());
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
    tufts.setColorAt(i, tint.set(['#5c8233', '#6f9140', '#808a46', '#486b2c'][Math.floor(r() * 4)]));
  }
  group.add(tufts);

  // a low hedge along the far side of the footpath, broken here and there
  for (let x = outerX + 4; x < reach; x += 0.95) if (Math.floor(x / 26) % 3) green.shrub(x, outerZ + 3.4 + r() * 0.2, 0.7);
  for (let z = outerZ - 8; z > -reach * 0.7; z -= 0.95) if (Math.floor(z / 26) % 3) green.shrub(outerX - 3.4 - r() * 0.2, z, 0.7);
  // nothing tall right in front of the street-view camera (see siteView)
  const inView = (x, z) => Math.hypot(x + 52, z - 95) < 17;
  // beds of shrubs, some flowering
  for (let i = 0; i < 55; i++) {
    const [x, z] = spot(7, 55);
    if (inView(x, z)) continue;
    for (let k = 0; k < 9; k++) green.shrub(x + (r() - 0.5) * 5, z + (r() - 0.5) * 3, 0.55 + r() * 0.6);
  }
  // groups of young trees, kept back from the road corner so that the view of the building stays open
  for (let i = 0; i < 60; i++) {
    const [x, z] = spot(16, 90);
    if (x < outerX + 40 && z > outerZ - 40) continue;
    for (let k = 0; k < 3; k++) green.tree(x + (r() - 0.5) * 9, z + (r() - 0.5) * 9, 0.7 + r() * 0.8);
  }
  // gravel walks with a kerb
  const gravel = std('#b7ab93', 1);
  for (const [x, z, w, d] of [
    [outerX - 17, -reach * 0.3, 2.4, reach * 0.62], [outerX + reach * 0.38, outerZ + 19, reach * 0.8, 2.4],
    [outerX - 9.5, -40, 15, 1.8], [outerX + 90, outerZ + 10.5, 1.8, 17],
  ]) {
    b.add(origin, x, 0.025, z, w, 0.012, d, gravel);
    const along = w > d;
    for (const s of [-1, 1]) b.add(origin, x + (along ? 0 : (s * w) / 2), 0.025, z + (along ? (s * d) / 2 : 0), along ? w : 0.14, 0.08, along ? 0.14 : d, M.kerb);
  }
}
