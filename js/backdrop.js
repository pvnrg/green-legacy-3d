// What lies on the horizon when looking out of a flat: field plots, tree cover and apartment blocks
// fading into haze. It is invented scenery, not a survey, and is drawn only for the view from inside.
// Coordinates are the project's own, so the two roads beside the plot can be left clear.
import * as THREE from 'three';
import { site } from './units.js';
import { NIGHT, lightPools } from './night.js';

let seed = 97;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(rand() * list.length)];

/** A wall with rows of windows, each a little different. */
function facade() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * 32, y = row * 21;
      if (col % 3 === 1) { // balcony: a dark opening behind a rail
        ctx.fillStyle = '#4a4742';
        ctx.fillRect(x + 2, y + 2, 28, 16);
        ctx.fillStyle = '#d8d2c6';
        ctx.fillRect(x, y + 12, 32, 5);
      } else {
        ctx.fillStyle = pick(['#4d5a66', '#5f6d79', '#3f4850', '#8c98a0', '#b4a894']);
        ctx.fillRect(x + 8, y + 5, 16, 11);
        ctx.fillStyle = 'rgba(60,50,40,0.35)'; // shadow under the sunshade
        ctx.fillRect(x + 5, y + 3, 22, 2);
      }
    }
    ctx.fillStyle = 'rgba(90,80,70,0.3)'; // slab edge
    ctx.fillRect(0, row * 21 + 18, 256, 3);
  }
  ctx.fillStyle = 'rgba(120,90,70,0.28)'; // a painted band up the face
  ctx.fillRect(96, 0, 32, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A whole tree seen from the side: trunk, then a crown of many small leaves, darker underneath. */
function treePicture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5a4636';
  ctx.fillRect(121, 165, 14, 91);
  for (let i = 0; i < 2600; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand());
    const lobe = 1 + 0.16 * Math.sin(a * 5) + 0.09 * Math.sin(a * 11);
    const x = 128 + Math.cos(a) * r * 104 * lobe, y = 100 + Math.sin(a) * r * 80 * lobe;
    const light = Math.round(THREE.MathUtils.clamp(62 - (y - 100) * 0.3 - (x - 128) * 0.08 + (rand() - 0.5) * 30, 26, 92));
    ctx.fillStyle = `hsl(92 22% ${light}%)`;
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + rand() * 5, 2 + rand() * 3, rand() * 3.14, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A spot between `near` and `far` metres of the plot, spread evenly over the ring. */
function somewhere(near, far) {
  const a = rand() * Math.PI * 2;
  const r = Math.sqrt(near * near + rand() * (far * far - near * near));
  return [Math.cos(a) * r, Math.sin(a) * r];
}

const [westEdge] = site(119, 148);
const [, southEdge] = site(1143, 950);
/** Is the spot on the plot, or on one of the roads and verges beside it? */
const [midX, midZ] = [westEdge - 9, southEdge + 9]; // centre lines of the two roads, which meet at a corner
const taken = (x, z) => (Math.abs(x) < 75 && Math.abs(z) < 75)
  || (Math.abs(z - midZ) < 26 && x > midX - 26 && x < 330) // the road running east from the corner
  || (Math.abs(x - midX) < 26 && z < midZ + 26 && z > -330); // and the one running north

/** The sky just after sunset: deep blue overhead, warm along the horizon, with streaks of lit cloud. */
function duskSky() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 1024);
  for (const [stop, colour] of [[0, '#0e1a3c'], [0.28, '#26427a'], [0.4, '#5d6a9e'], [0.455, '#b98595'], [0.485, '#f0a274'], [0.5, '#ffc58a'], [0.52, '#8a7590'], [1, '#4a4256']]) sky.addColorStop(stop, colour);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 900; i++) { // early stars
    ctx.fillStyle = `rgba(255,255,255,${rand() * 0.6})`;
    ctx.fillRect(rand() * 2048, rand() * 340, 1, 1);
  }
  for (let i = 0; i < 150; i++) {
    const y = 360 + rand() * 135;
    const [x, long, thick] = [rand() * 2048, 30 + rand() * 120, 2 + rand() * 7];
    const colour = y > 455 ? '255,170,120' : rand() < 0.5 ? '190,120,150' : '60,62,100';
    for (const dx of [-2048, 0, 2048]) {
      ctx.save();
      ctx.translate(x + dx, y);
      ctx.scale(long, thick);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(${colour},0.55)`);
      g.addColorStop(1, `rgba(${colour},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Windows with a lamp behind them, matching the facade's grid. */
function litWindows() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 8; col++) {
      if (rand() > 0.38) continue;
      ctx.fillStyle = pick(['#ffc979', '#ffdca6', '#ffb35c', '#cfe0ff']);
      ctx.fillRect(col * 32 + 8, row * 21 + 5, 16, 11);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Sunset sky, street lamps and scattered lights, shown with the rest of the evening. */
function addCityLights(group) {
  const night = new THREE.Group();
  night.visible = false;
  group.add(night);
  NIGHT.push(night);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(3400, 48, 32), new THREE.MeshBasicMaterial({ map: duskSky(), side: THREE.BackSide, fog: false }));
  night.add(dome);

  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const ctx = dot.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#ffffff');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const map = new THREE.CanvasTexture(dot);
  const lights = (spots, size) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots.flatMap((s) => s.slice(0, 3)), 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(spots.flatMap((s) => new THREE.Color(s[3]).toArray()), 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
      size, sizeAttenuation: false, map, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    points.frustumCulled = false;
    night.add(points);
  };

  // streets: lamps in lines, a warm patch under each near one, and traffic on some
  const street = [], traffic = [], pools = [];
  for (let line = -4; line <= 4; line++) {
    for (const eastWest of [true, false]) {
      const across = line * 410 + 190 + (rand() - 0.5) * 140;
      for (let along = -1700; along < 1700; along += 34) {
        const [x, z] = eastWest ? [along, across] : [across, along];
        if (taken(x, z) || Math.hypot(x, z) < 130) continue;
        street.push([x, 7, z, '#ffb45e']);
        if (Math.hypot(x, z) < 600) pools.push([x, z, 24, 24]);
        if (rand() < 0.3) traffic.push([x + rand() * 20, 1.2, z + rand() * 5, rand() < 0.5 ? '#fff4d6' : '#ff3b2f']);
      }
    }
  }
  lights(street, 4);
  lights(traffic, 3);
  // homes and shops scattered to the horizon
  lights(Array.from({ length: 2600 }, () => {
    const [x, z] = somewhere(140, 2200);
    return [x, 2 + rand() * 9, z, pick(['#ffc27a', '#ffd9a0', '#ff9f45', '#e8efff'])];
  }).filter(([x, , z]) => !taken(x, z)), 2.4);
  lightPools(night, pools, 0.12, '#ff9d45', 0.3);
  return dome;
}

export function buildBackdrop() {
  seed = 97;
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  function scatter(geometry, material, count, place) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) {
      const colour = place(dummy, i);
      if (taken(dummy.position.x, dummy.position.z)) dummy.scale.setScalar(0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint.set(colour));
    }
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  // field plots, bare earth and yards, so the ground is not one flat colour
  scatter(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 1 }), 1100, (o, i) => {
    const [x, z] = i < 450 ? somewhere(90, 480) : somewhere(480, 2100);
    o.position.set(x, 0.02 + (i % 9) * 0.006, z);
    const near = Math.hypot(x, z) < 400; // smaller plots close by
    o.scale.set((near ? 18 : 40) + rand() * (near ? 40 : 110), 1, (near ? 14 : 30) + rand() * (near ? 34 : 90));
    return pick(['#5f7040', '#6d7248', '#86785c', '#526838', '#8a826c', '#667350']);
  });

  // tree cover, in clumps: each tree is three crossed cut-outs of a painted crown
  const crown = new THREE.BufferGeometry();
  const points = [], uvs = [], index = [];
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3;
    const [x, z] = [Math.cos(a) * 1.35, Math.sin(a) * 1.35];
    points.push(-x, -0.7, -z, x, -0.7, z, x, 1.9, z, -x, 1.9, -z);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
  }
  crown.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  crown.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  crown.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  crown.setIndex(index);
  const foliage = new THREE.MeshStandardMaterial({ map: treePicture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1 });
  // lit from above on both faces, so that no side of a tree turns black
  foliage.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
  };
  let clump = [0, 0];
  scatter(crown, foliage, 9000, (o, i) => {
    if (i % 14 === 0) clump = somewhere(i < 3600 ? 80 : 420, i < 3600 ? 420 : 1900);
    const size = 2.2 + rand() * 3.4;
    o.position.set(clump[0] + (rand() - 0.5) * 46, size * 0.45, clump[1] + (rand() - 0.5) * 46);
    o.rotation.set(0, rand() * 6, 0);
    o.scale.set(size, size * (0.7 + rand() * 0.5), size);
    return pick(['#4f6b38', '#5f7a3e', '#747a44', '#435c36', '#68824a']);
  });

  // apartment blocks and lower houses, some gathered into neighbourhoods
  const wall = new THREE.MeshStandardMaterial({ map: facade(), roughness: 0.85, emissive: '#ffffff', emissiveMap: litWindows(), emissiveIntensity: 0 });
  const roof = new THREE.MeshStandardMaterial({ color: '#b9b2a6', roughness: 1 });
  const block = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const faces = [wall, wall, roof, roof, wall, wall];
  let hub = [0, 0];
  scatter(block, faces, 240, (o, i) => {
    if (i % 8 === 0) hub = somewhere(380, 1800);
    const height = 16 + rand() * 30 + (rand() < 0.08 ? 25 : 0);
    o.position.set(hub[0] + (rand() - 0.5) * 150, 0, hub[1] + (rand() - 0.5) * 150);
    o.rotation.set(0, rand() < 0.5 ? 0 : Math.PI / 2, 0);
    o.scale.set(16 + rand() * 20, height, 10 + rand() * 8);
    return pick(['#e8e0d2', '#d9cdbb', '#cfd3d6', '#e6d3c2', '#f0ece4', '#c9b8a6']);
  });
  // lift rooms and water tanks on the tall roofs
  const tops = [];
  const tall = group.children.at(-1);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3();
  for (let i = 0; i < tall.count; i++) {
    tall.getMatrixAt(i, m);
    m.decompose(p, q, size);
    if (size.x) tops.push([p.x, size.y, p.z, size.x]);
  }
  scatter(block, roof, tops.length, (o, i) => {
    const [x, y, z, width] = tops[i];
    o.position.set(x + (rand() - 0.5) * width * 0.4, y, z);
    o.rotation.set(0, 0, 0);
    o.scale.set(3 + rand() * 3, 1.8 + rand() * 2, 3 + rand() * 2);
    return pick(['#d9d3c8', '#8b8d8f', '#efeae0']);
  });
  scatter(block, faces, 900, (o, i) => {
    if (i % 18 === 0) hub = somewhere(i < 360 ? 100 : 420, i < 360 ? 420 : 1500);
    o.position.set(hub[0] + (rand() - 0.5) * 90, 0, hub[1] + (rand() - 0.5) * 90);
    o.rotation.set(0, 0, 0);
    o.scale.set(7 + rand() * 9, 3.5 + rand() * 6, 7 + rand() * 9);
    return pick(['#e6ddcd', '#d8c3ae', '#f2efe8', '#c99a7e', '#cdd1cf']);
  });
  group.userData.dome = addCityLights(group);
  group.userData.dusk = (evening) => { wall.emissiveIntensity = evening ? 0.8 : 0; };
  return group;
}
