import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOWERS, TOWER, OUTWARD, unit, unitAt, roomSpots, planOf, roomAt, roomSize, hingeAt, mainDoor, leafOf } from '../js/units.js';
import { PLANS } from '../js/flat.js';

test('the floor plates add up to the brochure: 143 flats', () => {
  assert.equal(TOWERS.reduce((n, t) => n + t.flats.length, 0) * TOWER.floors, 143);
});

test('a click outside any balcony leads to that flat', () => {
  TOWERS.forEach((tower, t) => {
    for (let floor = 1; floor <= TOWER.floors; floor++) {
      for (const { number, balcony } of tower.flats) {
        const u = unit(t, floor, number);
        const [dx, dz] = OUTWARD[balcony];
        assert.equal(unitAt(u.facadeX + dx * 0.8, u.y + 1.5, u.facadeZ + dz * 0.8).name, u.name);
      }
    }
  });
});

test('shops, roof and open ground are not flats', () => {
  const u = unit(1, 1, 1);
  assert.equal(unitAt(u.x, 2, u.facadeZ), null);
  assert.equal(unitAt(u.x, 60, u.facadeZ), null);
  assert.equal(unitAt(8, 10, -20), null);
});

test('each flat is turned so its drawing room is where the floor plan puts it', () => {
  const DIR = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  const ANGLE = { w: 0, s: Math.PI / 2, e: Math.PI };
  TOWERS.forEach((tower, t) => {
    for (const { number, type, balcony, drawing } of tower.flats) {
      const plan = planOf(type);
      const centre = (name) => {
        const [x1, y1, x2, y2] = plan.rooms.find((r) => r.name === name).area;
        return [(x1 + x2) / 2, (y1 + y2) / 2];
      };
      // Drawing room relative to the middle bedroom, mirrored and turned into the world.
      const mirror = unit(t, 1, number).mirror ? -1 : 1;
      const z = (centre('Drawing room')[1] - centre('Bedroom 2')[1]) * mirror;
      const a = ANGLE[balcony];
      const world = [z * Math.sin(a), z * Math.cos(a)];
      assert.ok(world[0] * DIR[drawing][0] + world[1] * DIR[drawing][1] > 0, `${tower.name} flat ${number}`);
    }
  });
});

test('every room of every plan has a spot to stand in', () => {
  for (const plan of Object.values(PLANS)) {
    for (const spot of roomSpots(plan)) assert.ok(spot && plan.canStand(spot.x, spot.y));
  }
});

test('the room card names the room you are in, and nothing in a passage or a doorway', () => {
  const plan = { rooms: [{ name: 'Wash', area: [0, 0, 10, 10] }], doors: [[10, 2, 12, 8]] };
  assert.equal(roomAt(plan, 5, 5).name, 'Wash');
  assert.equal(roomAt(plan, 11, 5), undefined);
  assert.equal(roomAt(plan, 30, 5), null);
});

test('a brochure room size is given in feet, metres and square feet', () => {
  assert.deepEqual(roomSize(`16'0" x 11'0"`), { feet: `16'0" × 11'0"`, metres: '4.88 × 3.35 m', area: 176 });
  assert.deepEqual(roomSize(`4'9" x 7'3"`), { feet: `4'9" × 7'3"`, metres: '1.45 × 2.21 m', area: 34 });
});

test('a door leaf is hung on the end that meets its doorway', () => {
  const doors = [[100, 0, 110, 80]];
  assert.equal(hingeAt([110, 0, 190, 4], doors), -1); // opening away to the right
  assert.equal(hingeAt([20, 76, 100, 80], doors), 1); // and to the left
  assert.equal(hingeAt([96, 81, 100, 160], doors), -1); // standing along the wall below
});

test('every unit type has one entrance door, on its drawing room, with its own leaf', () => {
  for (const plan of Object.values(PLANS)) {
    const door = mainDoor(plan);
    assert.ok(door, `type ${plan.type}`);
    const [x1, y1, x2, y2] = leafOf(plan, door);
    const gap = ([a, b, c, d]) => Math.hypot(Math.max(a - x2, 0, x1 - c), Math.max(b - y2, 0, y1 - d));
    const nearest = [...plan.doors].sort((a, b) => gap(a) - gap(b))[0];
    assert.equal(nearest, door, `type ${plan.type}: its leaf is nearer another doorway`);
  }
});

