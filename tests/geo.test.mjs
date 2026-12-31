import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseLocation, toLocal, walls, simplify, pickBuilding, rectangle, homography, orderCorners,
} from '../js/geo.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('reads common Google Maps link shapes', () => {
  const want = { lat: 12.5, lng: 77.25 };
  for (const s of [
    '12.5, 77.25',
    'https://www.google.com/maps/@12.5,77.25,17z',
    'https://maps.google.com/?q=12.5,77.25',
    'https://www.google.com/maps/search/12.5,+77.25',
    'https://www.google.com/maps/place/X/@1,2,17z/data=!3m1!3d12.5!4d77.25',
  ]) assert.deepEqual(parseLocation(s), want, s);
  assert.equal(parseLocation('https://maps.app.goo.gl/abc'), null);
  assert.equal(parseLocation('999, 1'), null);
});

test('projects north to -z and east to +x', () => {
  const o = { lat: 0, lng: 0 };
  assert.ok(toLocal(o, 0.001, 0)[1] < 0);
  assert.ok(toLocal(o, 0, 0.001)[0] > 0);
});

test('names walls by compass direction, for either winding', () => {
  for (const pts of [rectangle(10, 6), rectangle(10, 6).reverse()]) {
    const w = walls(pts);
    assert.deepEqual(w.map((x) => x.name).sort(), ['East', 'North', 'South', 'West']);
    const south = w.find((x) => x.name === 'South');
    assert.ok(south.a[0] < south.b[0], 'south wall seen from outside runs west to east');
    const north = w.find((x) => x.name === 'North');
    assert.ok(north.a[0] > north.b[0], 'north wall seen from outside runs east to west');
  }
});

test('removes nearly straight corners', () => {
  assert.equal(simplify([[0, 0], [5, 0.1], [10, 0], [10, 5], [0, 5]]).length, 4);
});

test('picks the building containing the location', () => {
  const ring = (lat, lon) => [
    { lat: lat - 0.0001, lon: lon - 0.0001 },
    { lat: lat - 0.0001, lon: lon + 0.0001 },
    { lat: lat + 0.0001, lon: lon + 0.0001 },
    { lat: lat + 0.0001, lon: lon - 0.0001 },
    { lat: lat - 0.0001, lon: lon - 0.0001 },
  ];
  const data = {
    elements: [
      { type: 'way', geometry: ring(10.001, 20), tags: { name: 'far' } },
      { type: 'way', geometry: ring(10, 20), tags: { name: 'here' } },
    ],
  };
  assert.equal(pickBuilding(data, { lat: 10, lng: 20 }).tags.name, 'here');
  assert.equal(pickBuilding({ elements: [] }, { lat: 0, lng: 0 }), null);
});

test('homography maps the corners onto each other', () => {
  const from = [[0, 0], [100, 0], [100, 50], [0, 50]];
  const to = [[12, 8], [90, 20], [80, 70], [5, 60]];
  const h = homography(from, to);
  from.forEach((p, i) => h(...p).forEach((v, k) => near(v, to[i][k])));
  assert.throws(() => homography([[0, 0], [1, 1], [2, 2], [3, 3]], to));
});

test('orders clicked corners whatever the click order', () => {
  const tl = [1, 1], tr = [9, 2], br = [8, 9], bl = [2, 8];
  assert.deepEqual(orderCorners([br, tl, bl, tr]), [tl, tr, br, bl]);
});
