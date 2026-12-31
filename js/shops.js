// What stands inside each shop, styled on the lit shop fronts in the brochure's pictures (pages 8 and 22).
// The trades are made up to match the sign boards; the brochure's brand names are not used.
import * as THREE from 'three';
import { drawn, lit, std } from './indoor.js';

const FLOOR = 0.57;
const CEILING = 3.34;

export function shopFitter({ b, group }) {
  const floral = drawn(256, 256, (ctx) => {
    ctx.fillStyle = '#4a6fc0';
    ctx.fillRect(0, 0, 256, 256);
    let n = 17;
    const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = ['#d8456b', '#f08a3c', '#f4d9e0', '#7a3a8c', '#3f8f6b'][i % 5];
      ctx.beginPath();
      ctx.arc(r() * 256, r() * 256, 4 + r() * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const M = {
    wall: lit('#f1e9df', 0.8, 0.45), warmWall: lit('#e8d3bd', 0.8, 0.45), floor: lit('#d9d0c4', 0.25, 0.25),
    ceiling: lit('#f7f3ec', 0.9, 0.45), shelf: lit('#b88f66', 0.5, 0.35), white: lit('#fbfaf7', 0.4, 0.4),
    pink: lit('#d9607f', 0.5, 0.35), dark: lit('#34302e', 0.5, 0.15), gold: lit('#c9a35c', 0.25, 0.3, { metalness: 0.5 }),
    skin: lit('#e3c3a8', 0.6, 0.35), hair: lit('#3a2a22', 0.7, 0.15), dress: lit('#ffffff', 0.8, 0.35, { map: floral }),
    vase: lit('#4fb08a', 0.1, 0.35), stem: lit('#6e7a4a', 0.8, 0.25), bloom: lit('#f4eef2', 0.8, 0.45),
    screen: std('#101820', 0.2, { emissive: '#3f7fd0', emissiveIntensity: 0.8 }),
    lamp: std('#fff3da', 0.4, { emissive: '#ffe0ab', emissiveIntensity: 1.5 }),
    handle: std('#141414', 0.35, { metalness: 0.6 }),
    clear: std('#dfeef2', 0.04, { metalness: 0.3, transparent: true, opacity: 0.13, depthWrite: false }),
  };
  const GOODS = ['#d9455f', '#2f6fb3', '#e8b22c', '#3c9a6b', '#8a4a9c', '#f08a3c', '#efe9e0', '#2e3440', '#d98fa6', '#5fb3c4']
    .map((colour) => lit(colour, 0.45, 0.35));

  /** One shop: `base` sits on the pavement at the middle of the front, +z out into the street. */
  function fit(base, heading, width, depth, trade, seed) {
    let n = seed * 7919 + 13;
    const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    const good = () => GOODS[Math.floor(r() * GOODS.length)];
    const box = (x, y, z, w, h, d, material) => b.add(base, x, y, z, w, h, d, material);
    const mesh = (geometry, material, x, y, z, rotY = 0) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z).applyMatrix4(base);
      m.rotation.y = heading + rotY;
      m.receiveShadow = true;
      group.add(m);
      return m;
    };
    const w = width - 0.1;
    const back = -depth;
    box(0, 0, back / 2, width, FLOOR - 0.02, depth, M.dark);
    box(0, FLOOR - 0.02, back / 2, w, 0.02, depth, M.floor);
    box(0, FLOOR, back + 0.04, w, CEILING - FLOOR, 0.08, seed % 3 ? M.wall : M.warmWall);
    for (const s of [-1, 1]) box(s * (width / 2 - 0.03), FLOOR, back / 2, 0.06, CEILING - FLOOR, depth, M.wall);
    box(0, CEILING, back / 2, width, 0.08, depth, M.ceiling);
    for (let x = -w / 2 + 0.45; x < w / 2; x += 0.8) {
      for (const z of [-0.6, back / 2, back + 0.55]) box(x, CEILING - 0.03, z, 0.13, 0.03, 0.13, M.lamp);
    }

    /** Lit shelving on the back wall with rows of goods. */
    const shelves = (x0, x1, size = 1, palette = good) => {
      const centre = (x0 + x1) / 2;
      for (let y = 1.05; y < 2.7; y += 0.45) {
        box(centre, y, back + 0.22, x1 - x0, 0.035, 0.3, M.shelf);
        box(centre, y - 0.02, back + 0.35, x1 - x0, 0.015, 0.03, M.lamp);
        for (let x = x0 + 0.1; x < x1 - 0.08; x += (0.09 + r() * 0.1) * size) {
          box(x, y + 0.035, back + 0.2, 0.08 * size, (0.1 + r() * 0.2) * size, 0.12, palette());
        }
      }
    };
    const counter = (x, z, length, top = M.white) => {
      box(x, FLOOR, z, length, 0.85, 0.5, M.shelf);
      box(x, FLOOR + 0.85, z, length + 0.06, 0.05, 0.56, top);
      box(x + length * 0.25, FLOOR + 0.9, z, 0.3, 0.2, 0.04, M.dark);
    };
    const mannequin = (x, z, scale = 1) => {
      const y = FLOOR + 0.06;
      box(x, FLOOR, z, 0.6, 0.06, 0.45, M.white);
      for (const s of [-0.09, 0.09]) mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.75 * scale, 10), M.skin, x + s, y + 0.375 * scale, z);
      const dress = [[0.25, 0], [0.2, 0.2], [0.12, 0.45], [0.17, 0.68], [0.16, 0.78], [0.06, 0.82]].map(([a, h]) => new THREE.Vector2(a * scale, h * scale));
      mesh(new THREE.LatheGeometry(dress, 20), M.dress, x, y + 0.6 * scale, z);
      for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.6 * scale, 8), M.skin, x + s * 0.21 * scale, y + 1.05 * scale, z).rotation.z = s * 0.2;
      mesh(new THREE.SphereGeometry(0.11 * scale, 16, 12), M.skin, x, y + 1.55 * scale, z);
      mesh(new THREE.SphereGeometry(0.125 * scale, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), M.hair, x, y + 1.57 * scale, z);
    };
    const vase = (x, z) => {
      mesh(new THREE.CylinderGeometry(0.13, 0.06, 0.9, 16), M.vase, x, FLOOR + 0.45, z);
      for (let i = 0; i < 9; i++) {
        const [dx, dz, h] = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.3, 0.6 + r() * 0.7];
        const stem = mesh(new THREE.CylinderGeometry(0.008, 0.008, h, 5), M.stem, x + dx / 2, FLOOR + 0.85 + h / 2, z + dz / 2);
        stem.rotation.z = -dx / h;
        for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(0.035, 7, 5), M.bloom, x + dx * (0.7 + k * 0.1), FLOOR + 0.85 + h * (0.7 + k * 0.1), z + dz * 0.8);
      }
    };
    /** A rail of clothes side-on to the street. */
    const rail = (x, z, length) => {
      box(x, FLOOR + 1.55, z, length, 0.03, 0.03, M.gold);
      for (const s of [-length / 2, length / 2]) box(x + s, FLOOR, z, 0.03, 1.57, 0.03, M.gold);
      for (let at = -length / 2 + 0.08; at < length / 2 - 0.05; at += 0.085) box(x + at, FLOOR + 0.62 + r() * 0.2, z, 0.055, 0.9 - r() * 0.15, 0.42, good());
    };
    const table = (x, z, top) => {
      box(x, FLOOR, z, 0.9, 0.42, 0.55, M.white);
      box(x, FLOOR + 0.42, z, 0.96, 0.04, 0.6, top);
      for (let i = 0; i < 7; i++) box(x - 0.36 + i * 0.12, FLOOR + 0.46, z + (r() - 0.5) * 0.25, 0.07, 0.08 + r() * 0.16, 0.07, good());
    };

    const side = w / 2;
    if (trade === 'fashion') {
      mannequin(-side + 0.7, -0.75);
      vase(-side + 0.3, -0.45);
      rail(side - 0.85, -1.5, 1.2);
      shelves(-0.2, side - 0.15, 1.3);
      for (const x of [-0.3, 0.25]) mesh(new THREE.CircleGeometry(0.16, 24), M.dark, -side + 0.9 + x, 2.35 + x * 0.6, back + 0.09);
      if (width > 5) { mannequin(0.9, -0.9); rail(-0.6, -2.1, 1.6); }
    } else if (trade === 'cosmetics') {
      shelves(-side + 0.15, side * 0.45, 0.8);
      table(-side * 0.35, -0.8, M.pink);
      counter(side - 0.6, -1.7, 0.9);
      box(0, 2.85, back + 0.1, w * 0.55, 0.28, 0.04, M.pink);
    } else if (trade === 'electronics') {
      for (let x = -side + 0.55; x < side - 0.3; x += 0.95) {
        for (const y of [1.45, 2.2]) {
          box(x, y, back + 0.1, 0.82, 0.5, 0.05, M.dark);
          box(x, y + 0.03, back + 0.13, 0.76, 0.44, 0.02, M.screen);
        }
      }
      table(-side * 0.4, -0.9, M.dark);
      counter(side * 0.35, -1.6, 1.1);
    } else if (trade === 'tiles') {
      for (let x = -side + 0.4, i = 0; x < side - 0.2; x += 0.62, i++) {
        box(x, FLOOR + 0.15, back + 0.13, 0.52, 2.3, 0.05, [M.warmWall, M.dark, M.floor, M.shelf, M.white][i % 5]);
      }
      table(0, -1.0, M.shelf);
      vase(side - 0.35, -0.55);
    } else if (trade === 'bakery') {
      shelves(-side + 0.15, side - 0.15, 1.4, () => GOODS[[2, 5, 6][Math.floor(r() * 3)]]);
      counter(0, -1.1, w * 0.7, M.clear);
      for (let x = -w * 0.3; x < w * 0.3; x += 0.22) box(x, FLOOR + 0.91, -1.1, 0.16, 0.1, 0.22, GOODS[r() < 0.5 ? 5 : 2]);
    } else if (trade === 'jewellery') {
      for (const x of [-side + 0.65, side - 0.65]) {
        counter(x, -0.9, 0.9, M.gold);
        box(x, FLOOR + 0.9, -0.9, 0.84, 0.3, 0.45, M.clear);
        for (let i = 0; i < 5; i++) box(x - 0.3 + i * 0.15, FLOOR + 0.91, -0.9, 0.07, 0.06, 0.07, M.gold);
      }
      shelves(-side * 0.5, side * 0.5, 0.7, () => (r() < 0.6 ? M.gold : M.white));
    } else if (trade === 'decor') {
      shelves(-side + 0.15, side * 0.3, 1.6);
      vase(side - 0.45, -0.8);
      vase(side - 0.9, -1.6);
      table(-side * 0.3, -0.9, M.shelf);
    } else {
      // footwear, opticals, gifts, pharmacy: walls of small stock and a counter
      const pale = () => (r() < 0.55 ? M.white : good());
      shelves(-side + 0.15, side - 0.15, trade === 'opticals' ? 0.75 : 1.1, trade === 'pharmacy' ? pale : good);
      counter(side * 0.35, -1.5, 1.1);
      table(-side * 0.45, -0.8, trade === 'gifts' ? M.pink : M.white);
    }
  }
  return { fit, clear: M.clear, handle: M.handle, materials: [...Object.values(M), ...GOODS].filter((m) => m.userData.glow) };
}
