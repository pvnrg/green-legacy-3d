// The small high windows of the attached toilets, and the open side of the wash area, where the brochure's
// unit plans draw them. Each is a pane mounted on the wall's inner face, with a painted day or dusk picture.
import * as THREE from 'three';

/** Per unit type: room -> [wall of the room, from, to] with from/to as fractions along that wall. */
export const VENTS = {
  '01': { 'Toilet (bed 2)': ['n', 0.44, 0.7], 'Toilet (bed 3)': ['n', 0.44, 0.7], Wash: ['e', 0.15, 0.85] },
  '02': { 'Toilet (bed 2)': ['e', 0.47, 0.72], 'Toilet (bed 3)': ['w', 0.23, 0.73], Wash: ['e', 0.15, 0.85] },
  '03': { 'Toilet (bed 2)': ['s', 0.04, 0.39], 'Toilet (bed 3)': ['s', 0.62, 0.97], Wash: ['s', 0.15, 0.85] },
  '05': { 'Toilet (bed 2)': ['n', 0.27, 0.54], 'Toilet (bed 3)': ['n', 0.04, 0.31], Wash: ['n', 0.15, 0.85] },
};

function picture(evening, frosted) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  const stops = evening
    ? [[0, '#26427a'], [0.45, '#8a7398'], [0.72, '#f0a274'], [1, '#3c3448']]
    : [[0, '#a9c8ea'], [0.6, '#e6eef5'], [0.75, '#f2f1ec'], [1, '#b7c2a8']];
  for (const [at, colour] of stops) sky.addColorStop(at, colour);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 256);
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (frosted) { // only soft shapes come through: a glow or two after dusk
    for (let i = 0; i < (evening ? 14 : 8); i++) {
      const [x, y, r] = [rand() * 256, 130 + rand() * 100, 14 + rand() * 30];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, evening ? 'rgba(255,205,130,0.75)' : 'rgba(150,170,130,0.35)');
      g.addColorStop(1, 'rgba(255,205,130,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.fillStyle = evening ? 'rgba(130,140,175,0.4)' : 'rgba(255,255,255,0.5)'; // milky, so only light comes through
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { // the grain of the glass
      ctx.fillStyle = `rgba(255,255,255,${rand() * 0.1})`;
      ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  } else { // buildings across the way
    for (let x = 0; x < 256; x += 18 + rand() * 20) {
      const [w, h] = [16 + rand() * 22, 40 + rand() * 75];
      ctx.fillStyle = evening ? '#2c2a44' : '#bdbcb6';
      ctx.fillRect(x, 256 - h, w, h);
      for (let wy = 256 - h + 6; wy < 250; wy += 11) {
        for (let wx = x + 3; wx < x + w - 4; wx += 8) {
          if (evening && rand() > 0.35) continue;
          ctx.fillStyle = evening ? '#ffcb80' : '#7d8890';
          ctx.fillRect(wx, wy, 4, 6);
        }
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const pictures = new Map();
const cached = (evening, frosted) => {
  const key = `${evening}${frosted}`;
  if (!pictures.has(key)) pictures.set(key, picture(evening, frosted));
  return pictures.get(key);
};

/** Mounts a flat's panes and returns a switch between their day and evening pictures. */
export function addVents(parent, plan) {
  const frame = new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.35, metalness: 0.7 });
  const stone = new THREE.MeshStandardMaterial({ color: '#35302c', roughness: 0.18 });
  const pane = (frosted) => new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.25, emissive: '#ffffff', emissiveMap: cached(false, frosted) });
  const glass = { true: pane(true), false: pane(false) };
  for (const room of plan.rooms) {
    const vent = VENTS[plan.type]?.[room.name];
    if (!vent) continue;
    const [wall, from, to] = vent;
    const frosted = room.name !== 'Wash';
    const [sill, head] = frosted ? [1.72, 2.2] : [1.74, 2.42]; // the wash's sits above the detergent shelf
    const [x1, y1, x2, y2] = room.area;
    const along = wall === 'n' || wall === 's'; // the wall runs along x
    const [start, end] = along ? [x1, x2] : [y1, y2];
    const [a, b] = [start + (end - start) * from, start + (end - start) * to];
    const face = { n: y1, s: y2, w: x1, e: x2 }[wall];
    const inward = wall === 'n' || wall === 'w' ? 1 : -1;
    const [width, middle] = [(b - a) / plan.ppm, (a + b) / 2];
    /** A box `out` metres into the room, `shift` metres along the wall from the pane's middle. */
    const part = (material, w, h, depth, y, out, shift = 0) => {
      const s = middle + shift * plan.ppm;
      const d = face + inward * out * plan.ppm;
      const [x, z] = plan.toM(along ? s : d, along ? d : s);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(along ? w : depth, h, along ? depth : w), material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
    };
    const tall = head - sill;
    part(glass[frosted], width, tall, 0.012, sill + tall / 2, 0.026);
    part(stone, width + 0.12, 0.028, 0.1, sill - 0.03, 0.05); // a ledge under the pane
    for (const y of [sill, head]) part(frame, width + 0.04, 0.035, 0.05, y, 0.03);
    for (const s of [-1, 1]) part(frame, 0.035, tall, 0.05, sill + tall / 2, 0.03, (s * width) / 2);
    if (frosted) { // louvre blades
      for (let k = 1; k < 5; k++) part(frame, width, 0.008, 0.02, sill + (tall * k) / 5, 0.04);
    } else { // a safety grille
      const bars = Math.max(3, Math.round(width / 0.13));
      for (let k = 1; k < bars; k++) part(frame, 0.012, tall, 0.012, sill + tall / 2, 0.05, -width / 2 + (width * k) / bars);
    }
  }
  return (evening) => {
    for (const frosted of [true, false]) glass[frosted].emissiveMap = cached(evening, frosted);
  };
}
