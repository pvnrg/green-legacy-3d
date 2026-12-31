// Which flat is where, read off the developer brochure's ground and typical floor plans.
// Positions are brochure plan pixels (north up); +x east, +z south, towards the front road.
import { PLANS } from './flat.js';

export const SCALE = 14.8; // plan pixels per metre (from the shop dimensions printed on the plan)
export const site = (px, py) => [(px - 630) / SCALE, (py - 548) / SCALE];
export const TOWER = { ground: 4.6, floor: 3, floors: 13 }; // ground floor is shops; 13 x 11 = 143 flats

// balcony: the way it faces. along: balcony centre on that side of the footprint.
// drawing: which end of the flat the drawing room is at. Both are read from the typical floor plan.
const flat = (number, type, rect, balcony, along, drawing) => ({ number, type, rect, balcony, along, drawing });
export const TOWERS = [
  {
    name: 'Tower A',
    core: [437, 305, 500, 480],
    flats: [
      flat(1, '01', [500, 228, 640, 404], 'e', 355, 's'),
      flat(2, '01', [500, 404, 640, 586], 'e', 450, 'n'),
      flat(3, '02', [297, 404, 437, 572], 'w', 450, 'n'),
      flat(4, '01', [297, 228, 437, 404], 'w', 355, 's'),
    ],
  },
  {
    name: 'Tower B',
    core: [437, 672, 610, 737],
    flats: [
      flat(1, '04', [477, 737, 667, 866], 's', 505, 'w'),
      flat(2, '03', [277, 737, 477, 866], 's', 452, 'e'),
      flat(3, '02', [297, 572, 437, 737], 'w', 715, 's'),
    ],
  },
  {
    name: 'Tower C',
    core: [745, 672, 985, 737],
    flats: [
      flat(1, '05', [768, 486, 915, 672], 'w', 650, 's'),
      flat(2, '05', [915, 486, 1062, 672], 'e', 650, 's'),
      flat(3, '03', [865, 737, 1062, 866], 's', 890, 'w'),
      flat(4, '04', [672, 737, 865, 866], 's', 838, 'e'),
    ],
  },
];

/** The traced plan for a type: 04 is type 03 seen in a mirror. */
export const planOf = (type) => PLANS[type === '04' ? '03' : type];
// Where a plan's "south" points once it is turned so that its balcony faces the right way.
const TURNED_SOUTH = { w: 's', s: 'e', e: 'n' };
const OPPOSITE = { n: 's', s: 'n', e: 'w', w: 'e' };

export const OUTWARD = { w: [-1, 0], e: [1, 0], s: [0, 1] };

export function unit(towerIndex, floor, number) {
  const tower = TOWERS[towerIndex];
  const f = tower.flats[number - 1];
  const [x1, y1, x2, y2] = f.rect;
  const [minX, minZ] = site(x1, y1);
  const [maxX, maxZ] = site(x2, y2);
  const [facadeX, facadeZ] = site(
    ...{ w: [x1, f.along], e: [x2, f.along], s: [f.along, y2] }[f.balcony],
  );
  return {
    tower: towerIndex,
    floor,
    flat: number,
    type: f.type,
    mirror: f.drawing !== (planOf(f.type).drawingNorth ? OPPOSITE[TURNED_SOUTH[f.balcony]] : TURNED_SOUTH[f.balcony]),
    drawing: f.drawing,
    balcony: f.balcony,
    name: `${tower.name}, floor ${floor}, flat ${floor * 100 + number}`,
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    width: maxX - minX,
    depth: maxZ - minZ,
    y: TOWER.ground + (floor - 1) * TOWER.floor,
    facadeX,
    facadeZ,
  };
}

/** The flat at a point on (or just off) a tower's surface, or null for roofs and shops. */
export function unitAt(x, y, z) {
  const floor = Math.floor((y - TOWER.ground) / TOWER.floor) + 1;
  if (floor < 1 || floor > TOWER.floors) return null;
  let best = null;
  TOWERS.forEach((tower, t) => tower.flats.forEach((f) => {
    const u = unit(t, floor, f.number);
    const out = Math.hypot(Math.max(0, Math.abs(x - u.x) - u.width / 2), Math.max(0, Math.abs(z - u.z) - u.depth / 2));
    const centre = Math.hypot(x - u.x, z - u.z);
    if (out <= 2 && (!best || out < best.out || (out === best.out && centre < best.centre))) best = { u, out, centre };
  }));
  return best && best.u;
}

/**
 * Where to stand in each room (plan pixels) and which way to face: as far back as
 * possible from the room's biggest piece of furniture, looking towards it.
 */
export function roomSpots(plan) {
  const { ppm, canStand } = plan;
  return plan.rooms.map((room) => {
    // Bedrooms are seen as in the brochure: level, from a lower eye, through a narrower lens.
    const view = plan.views?.[room.name];
    if (view) return { name: room.name, size: room.size, pitch: -0.05, eye: 1.3, fov: 68, ...view };
    const [x1, y1, x2, y2] = room.area;
    let focus = [(x1 + x2) / 2, (y1 + y2) / 2];
    let largest = 0;
    for (const [fx1, fy1, fx2, fy2] of plan.furniture) {
      const x = (fx1 + fx2) / 2;
      const y = (fy1 + fy2) / 2;
      const area = (fx2 - fx1) * (fy2 - fy1);
      if (x > x1 && x < x2 && y > y1 && y < y2 && area > largest) {
        focus = [x, y];
        largest = area;
      }
    }
    let best = null;
    const step = ppm / 20;
    for (const margin of [0.27, 0.12]) { // keep off the walls if the room is big enough
      for (let x = x1; x <= x2; x += step) {
        for (let y = y1; y <= y2; y += step) {
          const d = Math.hypot(x - focus[0], y - focus[1]);
          if ((!best || d > best.d) && canStand(x, y, margin)) best = { x, y, d };
        }
      }
      if (best) break;
    }
    if (!best) return null;
    const yaw = Math.atan2(best.x - focus[0], best.y - focus[1]);
    return { name: room.name, size: room.size, x: best.x, y: best.y, yaw };
  });
}

const within = ([x1, y1, x2, y2], x, y) => x >= x1 && x <= x2 && y >= y1 && y <= y2;

/** The room at plan pixel (x, y): null in a passage, undefined in a doorway (neither room yet). */
export function roomAt(plan, x, y) {
  const room = plan.rooms.find((r) => within(r.area, x, y));
  if (room) return room;
  return plan.doors.some((door) => within(door, x, y)) ? undefined : null;
}

/** The brochure's `16'0" x 11'0"` as it is written, in metres, and as an area in square feet. */
export function roomSize(size) {
  const [w, d] = [...size.matchAll(/(\d+)'(\d+)"/g)].map(([, feet, inches]) => Number(feet) + Number(inches) / 12);
  return {
    feet: size.replace(' x ', ' × '),
    metres: `${(w * 0.3048).toFixed(2)} × ${(d * 0.3048).toFixed(2)} m`,
    area: Math.round(w * d),
  };
}

/** Which end of an open door leaf is hung in the doorway: -1 its low x or y end, 1 its high end. */
export function hingeAt([x1, y1, x2, y2], doors) {
  const wide = x2 - x1 >= y2 - y1;
  const [cx, cy] = [(x1 + x2) / 2, (y1 + y2) / 2];
  const reach = ([x, y]) => Math.min(...doors.map(([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d))));
  return reach(wide ? [x1, cy] : [cx, y1]) <= reach(wide ? [x2, cy] : [cx, y2]) ? -1 : 1;
}

const apart = ([ax1, ay1, ax2, ay2], [bx1, by1, bx2, by2]) => Math.hypot(Math.max(bx1 - ax2, 0, ax1 - bx2), Math.max(by1 - ay2, 0, ay1 - by2));

/** The flat's entrance: the ordinary door on the drawing room. */
export function mainDoor(plan) {
  const drawing = plan.rooms.find((r) => r.name === 'Drawing room').area;
  return plan.doors.find((d) => Math.max(d[2] - d[0], d[3] - d[1]) <= 2 * plan.ppm && apart(d, drawing) <= 0.2 * plan.ppm);
}

/** The door leaf that hangs in this doorway. */
export function leafOf(plan, door) {
  return [...plan.leaves].sort((a, b) => apart(a, door) - apart(b, door))[0];
}
