// Pure geometry helpers: no DOM, no three.js, so they can be tested with Node.
// Ground plane is (x, z) in metres. x = east, -z = north.

/** Read latitude/longitude from a Google Maps URL or a "lat, lng" string. */
export function parseLocation(text) {
  const s = String(text).trim();
  const num = '(-?\\d+(?:\\.\\d+)?)';
  const patterns = [
    new RegExp(`!3d${num}!4d${num}`), // the pinned place, more exact than the view centre
    new RegExp(`[?&](?:q|query|ll|destination)=${num}(?:,|%2C)\\s*\\+?${num}`, 'i'),
    new RegExp(`@${num},${num}`),
    new RegExp(`/(?:search|place|dir)/${num},\\+?${num}`),
    new RegExp(`^${num}\\s*[, ]\\s*${num}$`),
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (!m) continue;
    const lat = Number(m[1]);
    const lng = Number(m[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}

export function toLocal(origin, lat, lng) {
  const x = (lng - origin.lng) * 111320 * Math.cos((origin.lat * Math.PI) / 180);
  const north = (lat - origin.lat) * 110540;
  return [x, -north];
}

export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function containsPoint(pts, [px, pz]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function segmentDistance([px, pz], [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

/** Drop repeated and nearly-straight corners so one wall is one photo, not five. */
export function simplify(pts, tolerance = 0.4) {
  const out = pts.filter((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05;
  });
  while (out.length > 3) {
    let best = -1;
    let bestDist = tolerance;
    for (let i = 0; i < out.length; i++) {
      const d = segmentDistance(out[i], out[(i + out.length - 1) % out.length], out[(i + 1) % out.length]);
      if (d < bestDist) {
        best = i;
        bestDist = d;
      }
    }
    if (best < 0) break;
    out.splice(best, 1);
  }
  return out;
}

/** Walls of a footprint. `a` is the left end and `b` the right end seen from outside. */
export function walls(pts) {
  const sign = signedArea(pts) > 0 ? 1 : -1;
  const names = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'];
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const dx = q[0] - p[0];
    const dz = q[1] - p[1];
    const length = Math.hypot(dx, dz);
    const normal = [(sign * dz) / length, (-sign * dx) / length];
    // Viewer faces -normal; their right hand points along (normal.z, -normal.x).
    const forward = dx * normal[1] - dz * normal[0] > 0;
    const bearing = (Math.atan2(normal[0], -normal[1]) * 180) / Math.PI;
    return {
      a: forward ? p : q,
      b: forward ? q : p,
      length,
      normal,
      name: names[(Math.round(bearing / 45) + 8) % 8],
    };
  });
}

/** Turn an Overpass response into the footprint at (or nearest to) the location. */
export function pickBuilding(data, origin) {
  const found = [];
  for (const el of data.elements ?? []) {
    const rings =
      el.type === 'way'
        ? [el.geometry]
        : (el.members ?? []).filter((m) => m.role === 'outer').map((m) => m.geometry);
    for (const ring of rings) {
      if (!ring || ring.length < 4) continue;
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first.lat !== last.lat || first.lon !== last.lon) continue; // open ring
      const pts = ring.slice(0, -1).map((g) => toLocal(origin, g.lat, g.lon));
      const inside = containsPoint(pts, [0, 0]);
      const distance = inside
        ? 0
        : Math.min(...pts.map((p, i) => segmentDistance([0, 0], p, pts[(i + 1) % pts.length])));
      found.push({ points: simplify(pts), distance, area: Math.abs(signedArea(pts)), tags: el.tags ?? {} });
    }
  }
  found.sort((a, b) => a.distance - b.distance || a.area - b.area);
  return found[0] ?? null;
}

export function rectangle(width, depth) {
  const w = width / 2;
  const d = depth / 2;
  return [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ];
}

/**
 * Homography mapping the four `from` points onto the four `to` points.
 * Returns a function (x, y) => [x', y'].
 */
export function homography(from, to) {
  const m = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i];
    const [u, v] = to[i];
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    m.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[pivot][c])) pivot = r;
    if (Math.abs(m[pivot][c]) < 1e-9) throw new Error('The four corners must not be in a straight line.');
    [m[c], m[pivot]] = [m[pivot], m[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k];
    }
  }
  const h = m.map((row, i) => row[8] / row[i]);
  return (x, y) => {
    const w = h[6] * x + h[7] * y + 1;
    return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
  };
}

/** Order four clicked points as top-left, top-right, bottom-right, bottom-left. */
export function orderCorners(points) {
  const cx = points.reduce((s, p) => s + p[0], 0) / 4;
  const cy = points.reduce((s, p) => s + p[1], 0) / 4;
  const ring = [...points].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  let start = 0;
  for (let i = 1; i < 4; i++) if (ring[i][0] + ring[i][1] < ring[start][0] + ring[start][1]) start = i;
  return [0, 1, 2, 3].map((i) => ring[(start + i) % 4]);
}
