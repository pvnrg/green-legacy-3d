// Cars and trees built in code: lofted car bodies, and trees with limbs and individual sprigs of leaves.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);

/** Own random sequence, so adding a model never reshuffles the rest of the scene. */
function sequence(seed) {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

// ---------- cars ----------
/** Linear interpolation through [z, value] points. */
function along(points, z) {
  if (z <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [a, va] = points[i - 1];
    const [b, vb] = points[i];
    if (z <= b) return va + ((z - a) / (b - a)) * (vb - va);
  }
  return points[points.length - 1][1];
}

/** Skin stretched over cross-sections along z. `ring(z)` lists [x, y] points counter-clockwise. */
function loft(from, to, steps, ring) {
  const positions = [];
  const uvs = [];
  const index = [];
  let size = 0;
  for (let i = 0; i <= steps; i++) {
    const z = from + ((to - from) * i) / steps;
    const points = ring(z);
    size = points.length;
    points.forEach(([x, y], j) => {
      positions.push(x, y, z);
      uvs.push(j / size, i / steps);
    });
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < size; j++) {
      const a = i * size + j;
      const b = i * size + ((j + 1) % size);
      index.push(a, b, a + size, b, b + size, a + size);
    }
  }
  for (const [row, flip] of [[0, true], [steps, false]]) { // close both ends
    const start = positions.length / 3;
    for (let j = 0; j < size; j++) {
      const k = (row * size + j) * 3;
      positions.push(positions[k], positions[k + 1], positions[k + 2]);
      uvs.push(0, 0);
    }
    for (let j = 1; j < size - 1; j++) index.push(start, start + (flip ? j + 1 : j), start + (flip ? j : j + 1));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Mirrors the right-hand half of a section into a full counter-clockwise ring. */
const mirrored = (half) => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];

const box = (w, h, d, x, y, z, rotX = 0, rotY = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rotX, rotY, 0)).setPosition(x, y, z));
  return g;
};

const WHEEL_Z = 1.36;
const WHEEL_R = 0.34;

/** A smooth curve through [z, value] points that never overshoots them (monotone cubic). */
function ease(points, z) {
  if (z <= points[0][0]) return points[0][1];
  const n = points.length - 1;
  if (z >= points[n][0]) return points[n][1];
  let i = 0;
  while (z > points[i + 1][0]) i++;
  const rise = (k) => (points[k + 1][1] - points[k][1]) / (points[k + 1][0] - points[k][0]);
  const slope = (k) => {
    if (k === 0) return rise(0);
    if (k === n) return rise(n - 1);
    const [a, b] = [rise(k - 1), rise(k)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = points[i + 1][0] - points[i][0];
  const t = (z - points[i][0]) / h;
  return (2 * t ** 3 - 3 * t * t + 1) * points[i][1] + (t ** 3 - 2 * t * t + t) * h * slope(i)
    + (-2 * t ** 3 + 3 * t * t) * points[i + 1][1] + (t ** 3 - t * t) * h * slope(i + 1);
}

/** A rounded-rectangle slab facing along z, for grilles, plates and intakes. */
function plate(w, h, deep, x, y, z) {
  const g = loft(z - deep / 2, z + deep / 2, 1, () => Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [x + Math.sign(c) * Math.abs(c) ** 0.3 * (w / 2), y + Math.sign(s) * Math.abs(s) ** 0.5 * (h / 2)];
  }));
  return g;
}

/** A thin skin over part of a surface given by `at(z, t)`, for lamps that follow the body. */
function patch(at, [z0, z1], [t0, t1], side) {
  const [across, round] = [10, 8];
  const positions = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= across; i++) {
    for (let j = 0; j <= round; j++) {
      const z = z0 + ((z1 - z0) * i) / across;
      const edge = Math.sin((i / across) * Math.PI) ** 0.35; // the ends come to a point
      const [x, y] = at(z, (t0 + t1) / 2 + ((t1 - t0) / 2) * ((j / round) * 2 - 1) * (0.35 + 0.65 * edge));
      positions.push(side * x, y, z);
      uvs.push(i / across, j / round);
    }
  }
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < round; j++) {
      const a = i * (round + 1) + j;
      const b = a + round + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Tyres with a flat tread and rounded shoulders, and five-twin-spoke alloys. */
function wheelParts(trim, rim) {
  for (const x of [-0.8, 0.8]) {
    const out = Math.sign(x);
    for (const z of [-WHEEL_Z, WHEEL_Z]) {
      const axle = (g, offset = 0) => g.rotateZ(-out * Math.PI / 2).translate(x + out * offset, WHEEL_R, z);
      const turned = (profile) => new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 36);
      trim.push(axle(turned([[0.225, -0.11], [0.3, -0.115], [0.332, -0.09], [WHEEL_R, -0.055], [WHEEL_R, 0.055], [0.332, 0.09], [0.3, 0.115], [0.225, 0.11]])));
      trim.push(axle(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 32), -0.02)); // the dark behind the spokes
      rim.push(axle(turned([[0.232, 0.075], [0.228, 0.112], [0.212, 0.116], [0.2, 0.09]])));
      rim.push(axle(new THREE.CylinderGeometry(0.055, 0.07, 0.05, 20), 0.085));
      for (let k = 0; k < 10; k++) {
        const twin = (Math.floor(k / 2) / 5) * Math.PI * 2 + (k % 2 ? 0.13 : -0.13);
        rim.push(box(0.022, 0.165, 0.022, 0, 0.13, 0).rotateX(twin).translate(x + out * 0.092, WHEEL_R, z));
      }
      // a black moulding round each arch
      trim.push(new THREE.TorusGeometry(WHEEL_R + 0.085, 0.024, 8, 32, Math.PI).rotateY(Math.PI / 2).translate(x + out * 0.095, WHEEL_R, z));
    }
  }
}

/**
 * One body style, pointing along +z, standing on y = 0.
 * `deck` is the height of the bonnet, shoulders and boot; `roof` the top of the glass.
 */
function carModel({ deck, roof, roofFrom, roofTo }) {
  const paint = [];
  const glass = [];
  const trim = [];
  const rim = [];
  const head = [];
  const tail = [];

  const width = [[-2.16, 0.7], [-2.02, 0.83], [-1.7, 0.9], [-0.5, 0.92], [1.3, 0.9], [1.9, 0.83], [2.16, 0.68]];
  const sill = [[-2.16, 0.5], [-2.02, 0.34], [-1.7, 0.24], [1.8, 0.24], [2.05, 0.28], [2.16, 0.4]];
  const [rear, front] = [deck[0][0], deck[deck.length - 1][0]];
  const bottomAt = (z) => {
    let y = ease(sill, z);
    for (const c of [-WHEEL_Z, WHEEL_Z]) { // wheel arches
      const d = Math.abs(z - c);
      const r = WHEEL_R + 0.08;
      if (d < r) y = Math.max(y, WHEEL_R + Math.sqrt(r * r - d * d));
    }
    return y;
  };
  /** The side of the body at z, from under the sill (t = 0) up and over to the middle of the top (t = 8). */
  const sections = new Map();
  const section = (z) => {
    if (!sections.has(z)) {
      // nose and tail are rounded off over their last few centimetres
      const near = Math.max(0, (Math.abs(z) - 2.0) / 0.16);
      const round = 1 - 0.2 * near ** 2;
      const w = ease(width, z) * round;
      let top = ease(deck, z);
      let low = Math.min(bottomAt(z), top - 0.08);
      const mid = (top + low) / 2;
      top = mid + (top - mid) * round;
      low = mid + (low - mid) * round;
      const rise = top - low;
      sections.set(z, new THREE.CatmullRomCurve3([
        [w * 0.45, low], [w * 0.9, low + 0.012], [w * 0.985, low + rise * 0.13], [w, low + rise * 0.48], [w * 0.985, low + rise * 0.74],
        [w * 0.945, top - 0.075 * Math.min(1, rise * 2)], [w * 0.82, top - 0.002], [w * 0.5, top + 0.03], [0.02, top + 0.042],
      ].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'));
    }
    return sections.get(z);
  };
  const at = (z, t, out = 1) => {
    const p = section(z).getPoint(t / 8);
    return [p.x * out, p.y];
  };
  paint.push(loft(-2.16, 2.16, 110, (z) => mirrored(Array.from({ length: 25 }, (_, i) => at(z, i / 3)))));
  trim.push(box(1.4, 0.3, 3.5, 0, 0.4, 0)); // dark underside, so the arches show no daylight

  const cowl = 1.02;
  const tailBase = roofFrom[1];
  const roofHeight = [[tailBase, ease(deck, tailBase)], [roofFrom[0], roof - 0.05], [roofFrom[0] + 0.35, roof], [roofTo - 0.35, roof], [roofTo, roof - 0.07], [cowl, ease(deck, cowl) + 0.02]];
  const glassRing = (z, grow = 0) => {
    const base = ease(deck, z) - 0.02;
    const top = Math.max(ease(roofHeight, z), base + 0.03);
    const h = top - base;
    const w = ease(width, z) * 0.9;
    const lean = Math.min(1, h / (roof - 0.95));
    return mirrored([
      [w + grow, base], [w - 0.06 * lean + grow, base + h * 0.45], [w - 0.15 * lean + grow, base + h * 0.85],
      [w - 0.25 * lean, top + grow * 0.4], [w * 0.4, top + 0.04 + grow],
    ]);
  };
  glass.push(loft(tailBase, cowl, 56, (z) => glassRing(z)));
  // Painted roof skin, door pillar, window frames and a bright line under the glass.
  paint.push(loft(roofFrom[0] + 0.06, roofTo - 0.03, 20, (z) => {
    const ring = glassRing(z, 0.01);
    const topY = ring[3][1];
    return mirrored([[ring[2][0] * 0.98, topY - 0.04], [ring[3][0], topY + 0.004], [ring[4][0], ring[4][1] + 0.002]]);
  }));
  const middle = (roofFrom[0] + roofTo) / 2;
  trim.push(loft(middle - 0.04, middle + 0.04, 2, (z) => glassRing(z, 0.007)));
  for (const side of [-1, 1]) {
    const trace = (corner, dx, dy) => new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => {
      const z = tailBase + 0.03 + ((cowl - tailBase - 0.06) * i) / 32;
      const [x, y] = glassRing(z)[corner];
      return new THREE.Vector3(side * (x + dx), y + dy, z);
    }));
    paint.push(new THREE.TubeGeometry(trace(2, -0.012, 0.035), 48, 0.018, 6));
    rim.push(new THREE.TubeGeometry(trace(0, 0.004, 0.028), 48, 0.008, 5));
    // mirrors on short stalks, flush door handles, shut lines and the black sill
    const shoulder = ease(deck, 0.82);
    paint.push(new THREE.SphereGeometry(1, 16, 12).scale(0.11, 0.07, 0.075).translate(side * 1.0, shoulder + 0.1, 0.8));
    trim.push(box(0.14, 0.03, 0.05, side * 0.89, shoulder + 0.055, 0.83));
    trim.push(new THREE.SphereGeometry(1, 12, 8).scale(0.085, 0.052, 0.012).translate(side * 1.0, shoulder + 0.1, 0.736)); // mirror glass
    for (const z of [-0.52, 0.36]) rim.push(box(0.012, 0.024, 0.14, side * (at(z, 4.4)[0] + 0.004), at(z, 4.4)[1], z));
    for (const z of [-0.78, middle, 0.86]) {
      const line = [1, 2, 3, 4, 5].map((t) => new THREE.Vector3(side * (at(z, t)[0] + 0.001), at(z, t)[1], z));
      trim.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 16, 0.0045, 4));
    }
    trim.push(box(0.05, 0.11, 2.1, side * 0.885, 0.3, 0));
    // lamps set into the corners
    const skin = (z, t) => at(z, t, 1.008);
    head.push(patch(skin, [front - 0.34, front - 0.015], [4.5, 6.1], side));
    tail.push(patch(skin, [rear + 0.015, rear + 0.27], [4.0, 6.0], side));
  }
  paint.push(new THREE.ConeGeometry(0.035, 0.11, 10).scale(1, 1, 2.6).translate(0, roof + 0.085, roofFrom[0] + 0.3)); // aerial fin

  const nose = ease(deck, front);
  trim.push(plate(0.72, 0.17, 0.03, 0, nose - 0.11, front + 0.004), plate(1.0, 0.13, 0.03, 0, 0.36, front - 0.002));
  for (let k = 0; k < 3; k++) rim.push(box(0.66, 0.008, 0.012, 0, nose - 0.155 + k * 0.045, front + 0.02));
  trim.push(plate(1.1, 0.16, 0.03, 0, 0.42, rear - 0.002));
  rim.push(plate(0.48, 0.11, 0.012, 0, 0.36, front + 0.022), plate(0.48, 0.11, 0.012, 0, 0.66, rear - 0.012)); // number plates
  wheelParts(trim, rim);

  return Object.fromEntries(Object.entries({ paint, glass, trim, rim, head, tail }).map(([name, list]) => [name, mergeGeometries(list)]));
}

/** Saloon, hatchback and compact SUV. */
export function carModels() {
  return [
    carModel({ deck: [[-2.16, 0.82], [-2.0, 0.99], [-1.35, 1.02], [0.2, 0.97], [1.0, 0.95], [1.8, 0.82], [2.16, 0.68]], roof: 1.45, roofFrom: [-0.85, -1.5], roofTo: 0.28 }),
    carModel({ deck: [[-2.16, 0.92], [-2.0, 1.0], [0.2, 0.98], [1.0, 0.96], [1.8, 0.82], [2.16, 0.66]], roof: 1.52, roofFrom: [-1.62, -2.04], roofTo: 0.25 }),
    carModel({ deck: [[-2.16, 0.98], [-2.0, 1.1], [0.2, 1.08], [1.0, 1.05], [1.85, 0.94], [2.16, 0.76]], roof: 1.68, roofFrom: [-1.72, -2.05], roofTo: 0.32 }),
  ];
}

export function carMaterials() {
  const std = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return {
    paint: new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide }),
    glass: std('#10171d', 0.03, 0.9, { envMapIntensity: 1.4 }),
    trim: std('#0d0d0f', 0.75),
    rim: std('#c6cbd1', 0.22, 0.95),
    head: std('#eef3f8', 0.08, 0.6, { emissive: new THREE.Color('#fff3d6'), side: THREE.DoubleSide }),
    tail: std('#8d0f14', 0.15, 0.3, { emissive: new THREE.Color('#ff2a20'), side: THREE.DoubleSide }),
  };
}

// ---------- trees ----------
function canvas(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'));
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A twig with pointed leaves, in greys so each tree's own green can tint it. */
function sprigTexture() {
  const rand = sequence(29);
  return canvas(256, (ctx) => {
    ctx.strokeStyle = 'hsl(0 0% 45%)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 250);
    ctx.quadraticCurveTo(118, 140, 132, 24);
    ctx.stroke();
    const leaf = (x, y, angle, length) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      const light = 62 + rand() * 36;
      ctx.fillStyle = `hsl(0 0% ${light}%)`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * 0.45, -length * 0.34, length, 0);
      ctx.quadraticCurveTo(length * 0.45, length * 0.34, 0, 0);
      ctx.fill();
      ctx.strokeStyle = `hsl(0 0% ${light - 22}%)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(length * 0.85, 0);
      ctx.stroke();
      ctx.restore();
    };
    for (let i = 0; i < 16; i++) {
      const y = 238 - i * 13;
      for (const side of [-1, 1]) {
        leaf(126, y, -Math.PI / 2 + side * (0.95 + rand() * 0.55), 66 + rand() * 30 - i * 1.6);
        leaf(128, y - 6, -Math.PI / 2 + side * (0.25 + rand() * 0.55), 44 + rand() * 24 - i);
      }
    }
    leaf(132, 40, -Math.PI / 2, 40);
  });
}

export function treeMaterials() {
  const bark = canvas(128, (ctx) => {
    const rand = sequence(41);
    ctx.fillStyle = '#76604c';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = rand() < 0.5 ? '#4f3f31' : '#93806a';
      ctx.fillRect(rand() * 128, rand() * 128, 2 + rand() * 3, 8 + rand() * 22);
    }
  });
  bark.wrapS = bark.wrapT = THREE.RepeatWrapping;
  const leaf = new THREE.MeshStandardMaterial({
    map: sprigTexture(), alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.35, vertexColors: true,
  });
  // Keep the outward normal on both sides of a card, or half the leaves render black.
  leaf.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = normalize(vNormal);',
    );
  };
  return { bark: new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95 }), leaf };
}

/** Collects limbs and leaf cards, then turns them into the two geometries of one tree. */
function treeBuilder(seed, crown) {
  const rand = sequence(seed);
  const limbs = [];
  const positions = [];
  const normals = [];
  const uvs = [];
  const colours = [];
  const index = [];
  const spread = () => rand() * 2 - 1;
  return {
    rand,
    spread,
    limb(from, to, r0, r1) {
      const dir = to.clone().sub(from);
      const g = new THREE.CylinderGeometry(r1, r0, dir.length(), 6, 1, true);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
      g.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
      limbs.push(g);
    },
    /** One sprig centred at `at`, growing along `axis`. */
    card(at, axis, size) {
      const v = axis.clone().normalize().multiplyScalar(size / 2);
      const u = new THREE.Vector3(spread(), spread(), spread()).cross(v).normalize().multiplyScalar(size / 2);
      const out = at.clone().sub(crown).setY((at.y - crown.y) * 1.4 + 0.5).normalize();
      // Leaves deep inside or low in the crown sit in shade.
      const shade = THREE.MathUtils.clamp(0.55 + 0.22 * at.distanceTo(crown) + 0.12 * (at.y - crown.y) + spread() * 0.14, 0.35, 1.25);
      const k = positions.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        positions.push(at.x + u.x * a + v.x * b, at.y + u.y * a + v.y * b, at.z + u.z * a + v.z * b);
        normals.push(out.x, out.y, out.z);
        uvs.push((a + 1) / 2, (b + 1) / 2);
        colours.push(shade, shade, shade);
      }
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    },
    clump(at, radius, count, size) {
      for (let i = 0; i < count; i++) {
        const p = new THREE.Vector3();
        do p.set(spread(), spread(), spread());
        while (p.lengthSq() > 1);
        const axis = p.clone().add(new THREE.Vector3(spread() * 0.6, 0.3 + spread(), spread() * 0.6));
        this.card(p.multiplyScalar(radius).multiply(new THREE.Vector3(1, 0.75, 1)).add(at), axis, size * (0.75 + rand() * 0.5));
      }
    },
    build() {
      const leaves = new THREE.BufferGeometry();
      leaves.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      leaves.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      leaves.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
      leaves.setIndex(index);
      return { wood: mergeGeometries(limbs), leaves };
    },
  };
}

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Full round crown on a short trunk, about 5 m tall. */
function broadleaf(seed) {
  const t = treeBuilder(seed, v3(0, 3.3, 0));
  const fork = v3(t.spread() * 0.15, 1.7, t.spread() * 0.15);
  t.limb(v3(0, 0, 0), v3(0, 0.35, 0), 0.3, 0.18); // the flare at the root
  t.limb(v3(0, 0.35, 0), fork, 0.18, 0.13);
  t.limb(fork, v3(fork.x, 3.9, fork.z), 0.11, 0.03);
  t.clump(v3(0, 4.3, 0), 0.9, 85, 0.55);
  t.clump(v3(0, 3.3, 0), 0.9, 60, 0.6); // fills the heart, so the sky does not show straight through
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t.rand() * 0.7;
    const reach = 0.9 + t.rand() * 0.8;
    const end = v3(Math.cos(a) * reach, 2.4 + (i % 2) * 0.7 + t.rand() * 0.8, Math.sin(a) * reach);
    t.limb(fork, end, 0.075, 0.022);
    t.clump(end, 0.72, 52, 0.56);
    const twig = end.clone().multiplyScalar(0.65).setY(end.y + 0.75);
    t.limb(end.clone().lerp(fork, 0.4), twig, 0.03, 0.012);
    t.clump(twig, 0.6, 30, 0.5);
  }
  return t.build();
}

/** Several leaning stems and flat rosettes of long leaves, like a frangipani. */
function frangipani(seed) {
  const t = treeBuilder(seed, v3(0, 2.4, 0));
  const fork = v3(0, 0.8, 0);
  t.limb(v3(0, 0, 0), fork, 0.16, 0.13);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + t.rand() * 0.8;
    const mid = v3(Math.cos(a) * 0.55, 1.75 + t.rand() * 0.3, Math.sin(a) * 0.55);
    t.limb(fork, mid, 0.09, 0.06);
    for (const turn of [-0.6, 0.6]) {
      const reach = 1 + t.rand() * 0.6;
      const end = v3(Math.cos(a + turn) * reach, 2.3 + t.rand() * 0.9, Math.sin(a + turn) * reach);
      t.limb(mid, end, 0.055, 0.03);
      for (let k = 0; k < 40; k++) {
        const dir = v3(t.spread(), 0.15 + t.rand() * 0.6, t.spread()).normalize();
        t.card(end.clone().addScaledVector(dir, 0.15 + t.rand() * 0.25), dir, 0.66);
      }
    }
  }
  t.clump(v3(0, 2.7, 0), 1, 130, 0.55);
  return t.build();
}

/** Straight stem with tiers of drooping boughs narrowing to the tip, about 3.6 m tall. */
function conifer(seed) {
  const t = treeBuilder(seed, v3(0, 1.8, 0));
  t.limb(v3(0, 0, 0), v3(0, 3.5, 0), 0.11, 0.015);
  const tiers = 11;
  for (let tier = 0; tier < tiers; tier++) {
    const y = 0.75 + (tier / tiers) * 2.7;
    const reach = 1.15 * (1 - tier / (tiers + 1));
    const boughs = 7;
    for (let i = 0; i < boughs; i++) {
      const a = (i / boughs) * Math.PI * 2 + tier * 0.9 + t.rand() * 0.3;
      const from = v3(0, y + 0.1, 0);
      const end = v3(Math.cos(a) * reach, y - 0.14 + t.rand() * 0.1, Math.sin(a) * reach);
      t.limb(from, end, 0.03, 0.008);
      const dir = end.clone().sub(from);
      for (let k = 0; k < 5; k++) t.card(from.clone().lerp(end, 0.25 + (k / 5) * 0.8), dir.clone().add(v3(t.spread() * 0.6, t.spread() * 0.2, t.spread() * 0.6)), 0.2 + reach * 0.28);
    }
  }
  t.clump(v3(0, 3.45, 0), 0.18, 14, 0.28);
  return t.build();
}

/** The same tree grown taller or wider. */
function shaped(tree, width, height) {
  tree.wood.scale(width, height, width);
  tree.leaves.scale(width, height, width);
  return tree;
}

export function treeModels() {
  return {
    round: [broadleaf(101), shaped(broadleaf(607), 0.72, 1.3), shaped(broadleaf(1303), 1.28, 0.86), broadleaf(1709), shaped(broadleaf(2111), 0.86, 1.12)],
    spreading: [frangipani(211), frangipani(907)],
    conifer: [conifer(311), conifer(1009)],
  };
}
