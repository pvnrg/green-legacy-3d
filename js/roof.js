// Tower roofs, the setback terraces under the bronze screens, and the planted terrace over the shops,
// after the brochure's aerial view (page 9), upper floors (page 18) and street renders (pages 7 and 22).
import { site } from './units.js';

/** The roof of one stretch of outside wall: parapet and the beige frame posts that rise past it. */
export function parapet({ b, M }, base, length, top) {
  b.add(base, 0, top, -0.12, length, 1, 0.24, M.cream);
  b.add(base, 0, top + 1, -0.12, length + 0.04, 0.08, 0.34, M.white);
  if (length < 3) return;
  for (const s of [-1, 1]) b.add(base, s * (length / 2 - 0.22), top - 0.4, 0.25, 0.44, 3, 1.1, M.cream);
}

/** The open terrace two floors below the roof: long glass rail, pots and a hanging chair. */
export function crownTerrace({ b, M }, base, x, width, y, chance) {
  b.add(base, x, y - 0.2, 1.05, width, 0.4, 2.3, M.cream);
  b.add(base, x, y + 0.2, 2.14, width, 1, 0.04, M.rail);
  b.add(base, x, y + 1.2, 2.14, width, 0.08, 0.1, M.louvre);
  for (let k = x - width / 2; k <= x + width / 2 + 0.01; k += width / Math.ceil(width / 1.6)) b.add(base, k, y + 0.2, 2.14, 0.05, 1, 0.07, M.frame);
  for (let k = x - width / 2 + 0.5; k < x + width / 2 - 0.3; k += 0.8) {
    if (chance() > 0.55) continue;
    const tall = 0.35 + chance() * 0.6;
    b.add(base, k, y + 0.2, 1.85, 0.32, 0.34, 0.32, M.screen);
    b.add(base, k, y + 0.54, 1.85, 0.42, tall, 0.38, M.leafy);
  }
  const chair = x + width * (chance() - 0.5) * 0.5;
  b.add(base, chair, y + 1.55, 1.7, 0.05, 1.1, 0.05, M.frame);
  b.add(base, chair, y + 0.75, 1.7, 0.85, 0.8, 0.5, M.timber);
  b.add(base, chair, y + 0.82, 1.82, 0.62, 0.3, 0.36, M.white);
}

/** Lift and stair head: tall beige boxes of different heights with a slatted screen and a lit door between. */
export function stairHead({ b, M, origin }, rect, top) {
  const [x1, z1] = site(rect[0], rect[1]);
  const [x2, z2] = site(rect[2], rect[3]);
  const [cx, cz, w, d] = [(x1 + x2) / 2, (z1 + z2) / 2, x2 - x1, z2 - z1];
  const along = w >= d;
  const long = along ? w : d;
  const short = (along ? d : w) - 0.6;
  /** A box placed `a` along the core's long side and `s` across it. */
  const put = (a, s, y, la, h, sh, material) => (along
    ? b.add(origin, cx + a, y, cz + s, la, h, sh, material)
    : b.add(origin, cx + s, y, cz + a, sh, h, la, material));
  const head = (a, s, width, depth, height) => {
    put(a, s, top, width, height, depth, M.cream);
    put(a, s, top + height, width + 0.2, 0.18, depth + 0.2, M.white);
  };
  head(-long * 0.29, -short * 0.08, long * 0.34, short * 0.82, 6.8);
  head(long * 0.3, short * 0.05, long * 0.32, short * 0.72, 5.6);
  head(long * 0.02, short * 0.2, long * 0.2, short * 0.45, 3.4);
  put(long * 0.01, -short * 0.2, top, long * 0.22, 5.8, 0.2, M.screen);
  for (let a = -long * 0.09; a <= long * 0.11; a += 0.24) put(a, -short * 0.2 - 0.16, top, 0.08, 6.2, 0.12, M.louvre);
  const face = short * 0.2 + short * 0.225;
  put(long * 0.02, face + 0.04, top, 1.1, 2.2, 0.08, M.louvre);
  put(long * 0.02, face + 0.09, top + 2.35, 0.7, 0.12, 0.08, M.glow);
}

/** Tiles, and tall planters behind the slatted parapet of the terrace over the shops. */
export function podiumTerrace({ b, M, origin, green, tiles }, y) {
  const slab = (px1, pz1, px2, pz2, level, height, material) => {
    const [x1, z1] = site(px1, pz1);
    const [x2, z2] = site(px2, pz2);
    b.add(origin, (x1 + x2) / 2, level, (z1 + z2) / 2, x2 - x1, height, z2 - z1, material);
  };
  slab(186, 239, 499, 737, y, 0.04, tiles);
  slab(186, 737, 1050, 883, y, 0.04, tiles);
  // Kept low in front of the first floor's terraces, so that the seating behind can be seen.
  const planter = (px1, pz1, px2, pz2, low = false) => {
    slab(px1, pz1, px2, pz2, y, low ? 0.35 : 0.9, M.screen);
    const [x1, z1] = site(px1, pz1);
    const [x2, z2] = site(px2, pz2);
    const alongX = x2 - x1 > z2 - z1;
    for (let k = 0.5; k < Math.max(x2 - x1, z2 - z1) - 0.3; k += 0.75) {
      green.shrub(alongX ? x1 + k : (x1 + x2) / 2, alongX ? (z1 + z2) / 2 : z1 + k, low ? 0.38 : 0.8, y + (low ? 0.3 : 0.85));
    }
  };
  for (let px = 259; px <= 980; px += 65) planter(px, 862, px + 47, 871, px < 271);
  for (let py = 269; py <= 680; py += 58) planter(199, py, 208, py + 40, true);
}
