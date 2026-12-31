import {
  parseLocation, pickBuilding, rectangle, simplify, signedArea, walls, homography, orderCorners,
} from './geo.js';
import { createViewer } from './scene.js';

const $ = (id) => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2, 9);
const SIDES = ['north', 'east', 'south', 'west', 'floor', 'ceiling'];

const blank = () => ({
  mapText: '',
  footprint: rectangle(18, 12),
  floors: 4,
  floorHeight: 3,
  wallPhotos: {},
  units: [],
});

let project = blank();
let mode = 'building';
let floor = 1;
let unitId = null;

const viewer = createViewer($('view'), (y) => {
  floor = Math.min(project.floors, Math.floor(y / project.floorHeight) + 1);
  unitId = project.units.find((u) => u.floor === floor)?.id ?? null;
  update();
  say(`Floor ${floor}. ${unitId ? 'Press "Unit" to look inside.' : 'No units here yet: press "Add unit".'}`);
});

const say = (text) => { $('status').textContent = text; };
const unit = () => project.units.find((u) => u.id === unitId);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// ---------- storage ----------
function database() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('property3d', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('projects');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

async function store(method, ...args) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', method === 'get' ? 'readonly' : 'readwrite');
    const request = tx.objectStore('projects')[method](...args);
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
  });
}

let saveTimer;
function autosave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    store('put', project, 'current').catch(() => say('Could not autosave. Use "Save file".'));
  }, 300);
}

/** Accept only the fields and types this app writes; photos must be embedded images. */
function clean(data) {
  const photo = (v) => (typeof v === 'string' && v.startsWith('data:image/') ? v : undefined);
  const n = (v, fallback) => (Number.isFinite(v) ? v : fallback);
  if (!Array.isArray(data?.footprint) || data.footprint.length < 3
    || !data.footprint.every((p) => Array.isArray(p) && p.every(Number.isFinite))) {
    throw new Error('This is not a Property 3D file.');
  }
  return {
    mapText: String(data.mapText ?? ''),
    footprint: data.footprint.map(([x, z]) => [x, z]),
    floors: Math.max(1, Math.min(100, Math.round(n(data.floors, 1)))),
    floorHeight: Math.max(2, Math.min(8, n(data.floorHeight, 3))),
    wallPhotos: Object.fromEntries(Object.entries(data.wallPhotos ?? {}).filter(([, v]) => photo(v))),
    units: (data.units ?? []).map((u) => ({
      id: uid(),
      name: String(u.name ?? 'Unit'),
      floor: n(u.floor, 1),
      rooms: (u.rooms ?? []).map((r) => ({
        id: uid(),
        name: String(r.name ?? 'Room'),
        w: n(r.w, 4), d: n(r.d, 3), h: n(r.h, 2.8), x: n(r.x, 0), z: n(r.z, 0),
        photos: Object.fromEntries(SIDES.filter((s) => photo(r.photos?.[s])).map((s) => [s, r.photos[s]])),
      })),
    })),
  };
}

// ---------- rendering ----------
function render(refit = false) {
  const u = unit();
  if (mode !== 'building' && !u?.rooms.length) mode = 'building';
  if (mode === 'building') viewer.showBuilding(project, floor, refit);
  else if (mode === 'unit') viewer.showUnit(u, refit);
  else viewer.showWalk(u, refit);

  for (const b of document.querySelectorAll('nav [data-mode]')) b.classList.toggle('on', b.dataset.mode === mode);
  $('roomJump').replaceChildren(
    ...(mode === 'walk' ? u.rooms.map((r) => el('button', { textContent: r.name, onclick: () => viewer.goToRoom(r) })) : []),
  );
}

function photoButton(label, has, onclick) {
  return el('button', { textContent: label, className: has ? 'done' : '', onclick });
}

function panel() {
  $('location').value = project.mapText;
  $('floors').value = project.floors;
  $('floorHeight').value = project.floorHeight;

  $('walls').replaceChildren(...walls(project.footprint).map((w, i) => el(
    'li', {},
    el('span', { textContent: `${i + 1}. ${w.name} wall, ${w.length.toFixed(1)} m` }),
    photoButton('Photo', project.wallPhotos[i], () => choosePhoto(
      `${w.name} wall`, w.length / (project.floors * project.floorHeight), project.wallPhotos, i,
    )),
  )));

  $('floorSelect').replaceChildren(
    ...Array.from({ length: project.floors }, (_, i) => el('option', { value: i + 1, textContent: i + 1 })),
  );
  $('floorSelect').value = floor;

  $('units').replaceChildren(...project.units.filter((u) => u.floor === floor).map((u) => el(
    'li', {},
    el('button', {
      textContent: u.name,
      className: u.id === unitId ? 'on' : '',
      onclick: () => { unitId = u.id; mode = 'unit'; update(true); },
    }),
    el('button', {
      textContent: 'Delete',
      onclick: () => {
        if (!confirm(`Delete ${u.name} and its photos?`)) return;
        project.units = project.units.filter((x) => x !== u);
        if (unitId === u.id) unitId = null;
        update(true);
      },
    }),
  )));

  const u = unit();
  $('unitEditor').hidden = !u;
  if (!u) return;
  $('unitName').value = u.name;
  $('rooms').replaceChildren(...u.rooms.map((r) => roomCard(u, r)));
}

function roomCard(u, r) {
  const field = (label, key, min) => el('label', {}, label, el('input', {
    type: 'number', step: 0.1, value: r[key], min: min ?? '',
    onchange: (e) => {
      const v = Number(e.target.value);
      if (e.target.value !== '' && (min === undefined || v >= min)) r[key] = v;
      update();
    },
  }));
  const ratio = {
    north: r.w / r.h, south: r.w / r.h, east: r.d / r.h, west: r.d / r.h, floor: r.w / r.d, ceiling: r.w / r.d,
  };
  return el(
    'div', { className: 'room' },
    el('input', { value: r.name, ariaLabel: 'Room name', onchange: (e) => { r.name = e.target.value || 'Room'; update(); } }),
    el('div', { className: 'row' }, field('Width m', 'w', 1), field('Depth m', 'd', 1), field('Height m', 'h', 2)),
    el('div', { className: 'row' }, field('From west m', 'x'), field('From north m', 'z')),
    el('div', { className: 'surfaces' }, ...SIDES.map((s) => photoButton(
      s[0].toUpperCase() + s.slice(1), r.photos[s], () => choosePhoto(`${r.name}: ${s}`, ratio[s], r.photos, s),
    ))),
    el('button', {
      className: 'remove',
      textContent: 'Remove room',
      onclick: () => {
        if (!confirm(`Remove ${r.name} and its photos?`)) return;
        u.rooms = u.rooms.filter((x) => x !== r);
        update(true);
      },
    }),
  );
}

function update(refit = false) {
  floor = Math.min(floor, project.floors);
  panel();
  render(refit);
  autosave();
}

// ---------- building outline ----------
function setFootprint(points) {
  if (Object.keys(project.wallPhotos).length
    && !confirm('Changing the outline removes the outside photos. Continue?')) return false;
  project.footprint = points;
  project.wallPhotos = {};
  mode = 'building';
  update(true);
  return true;
}

$('location').onchange = (e) => { project.mapText = e.target.value; autosave(); };

$('fetch').onclick = async () => {
  project.mapText = $('location').value;
  const at = parseLocation(project.mapText);
  if (!at) {
    say('Could not read coordinates. For a short maps.app.goo.gl link, open it and copy the full address.');
    return;
  }
  say('Searching OpenStreetMap…');
  $('fetch').disabled = true;
  try {
    const around = `(around:60,${at.lat},${at.lng})`;
    const query = `[out:json][timeout:25];(way["building"]${around};relation["building"]${around};);out geom;`;
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST', body: new URLSearchParams({ data: query }),
    });
    if (!response.ok) throw new Error(`OpenStreetMap server answered ${response.status}. Try again shortly.`);
    const found = pickBuilding(await response.json(), at);
    if (!found) {
      say('No building is mapped within 60 m. Use a box or draw the outline.');
      return;
    }
    const levels = Number.parseInt(found.tags['building:levels'], 10);
    if (!setFootprint(found.points)) return;
    if (levels > 0) project.floors = Math.min(100, levels);
    update(true);
    say(`Outline loaded (© OpenStreetMap contributors)${found.distance ? `, ${found.distance.toFixed(0)} m from your point` : ''}. Check it is the right building.`);
  } catch (error) {
    say(`Outline search failed: ${error.message}`);
  } finally {
    $('fetch').disabled = false;
  }
};

$('box').onclick = () => {
  const w = Number($('width').value);
  const d = Number($('depth').value);
  if (w >= 1 && d >= 1) setFootprint(rectangle(w, d));
};

$('floors').onchange = (e) => {
  project.floors = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1)));
  project.units.forEach((u) => { u.floor = Math.min(u.floor, project.floors); });
  update(true);
};
$('floorHeight').onchange = (e) => {
  project.floorHeight = Math.max(2, Math.min(8, Number(e.target.value) || 3));
  update(true);
};

// ---------- drawing an outline ----------
let drawn = [];
const drawCanvas = $('drawCanvas');

function paintDrawing() {
  const ctx = drawCanvas.getContext('2d');
  const size = drawCanvas.width;
  const span = Math.max(10, Number($('span').value) || 40);
  const square = span > 100 ? 10 : 2;
  $('squareSize').textContent = square;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#e1e5ec';
  ctx.lineWidth = 1;
  for (let m = 0; m <= span; m += square) {
    const p = (m / span) * size;
    ctx.beginPath();
    ctx.moveTo(p, 0); ctx.lineTo(p, size);
    ctx.moveTo(0, p); ctx.lineTo(size, p);
    ctx.stroke();
  }
  ctx.strokeStyle = ctx.fillStyle = '#3567d6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  drawn.forEach(([x, z], i) => {
    const px = (x / span + 0.5) * size;
    const py = (z / span + 0.5) * size;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
    ctx.fillRect(px - 4, py - 4, 8, 8);
  });
  if (drawn.length > 2) ctx.closePath();
  ctx.stroke();
}

$('draw').onclick = () => { drawn = []; $('drawDialog').showModal(); paintDrawing(); };
$('span').oninput = () => { drawn = []; paintDrawing(); };
drawCanvas.onclick = (e) => {
  const box = drawCanvas.getBoundingClientRect();
  const span = Math.max(10, Number($('span').value) || 40);
  drawn.push([((e.clientX - box.left) / box.width - 0.5) * span, ((e.clientY - box.top) / box.height - 0.5) * span]);
  paintDrawing();
};
$('drawUndo').onclick = () => { drawn.pop(); paintDrawing(); };
$('drawCancel').onclick = () => $('drawDialog').close();
$('drawApply').onclick = () => {
  const points = drawn.length > 2 ? simplify(drawn, 0.2) : [];
  if (points.length < 3 || Math.abs(signedArea(points)) < 4) {
    say('Draw at least three corners around the building.');
    return;
  }
  if (setFootprint(points)) $('drawDialog').close();
};

// ---------- photos ----------
const photoCanvas = $('photoCanvas');
let photo = null; // { image (canvas), corners, aspect, target, key }

function paintPhoto() {
  const ctx = photoCanvas.getContext('2d');
  if (!photo?.image) {
    photoCanvas.width = photoCanvas.height = 0;
    return;
  }
  photoCanvas.width = photo.image.width;
  photoCanvas.height = photo.image.height;
  ctx.drawImage(photo.image, 0, 0);
  const unitSize = photo.image.width / 100;
  const points = photo.corners.length === 4 ? orderCorners(photo.corners) : photo.corners;
  ctx.strokeStyle = ctx.fillStyle = '#ff3b30';
  ctx.lineWidth = unitSize / 2;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (points.length === 4) ctx.closePath();
  ctx.stroke();
  for (const [x, y] of points) ctx.fillRect(x - unitSize, y - unitSize, unitSize * 2, unitSize * 2);
}

function choosePhoto(title, aspect, target, key) {
  photo = { image: null, corners: [], aspect, target, key };
  $('photoTitle').textContent = title;
  $('photoFile').value = '';
  $('photoRemove').hidden = !target[key];
  $('photoDialog').showModal();
  paintPhoto();
}

$('photoFile').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const image = el('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    image.getContext('2d').drawImage(bitmap, 0, 0, image.width, image.height);
    photo.image = image;
    photo.corners = [];
    paintPhoto();
  } catch {
    say('This image format is not supported. Use JPG, PNG or WebP (iPhone HEIC: export as JPG).');
  }
};

photoCanvas.onclick = (e) => {
  if (photo.corners.length >= 4) return;
  const box = photoCanvas.getBoundingClientRect();
  photo.corners.push([
    ((e.clientX - box.left) / box.width) * photoCanvas.width,
    ((e.clientY - box.top) / box.height) * photoCanvas.height,
  ]);
  paintPhoto();
};

/** Warp the chosen quadrilateral into a flat rectangle with the surface's proportions. */
function straighten({ image, corners, aspect }) {
  const width = Math.round(aspect >= 1 ? 1024 : 1024 * aspect) || 1;
  const height = Math.round(aspect >= 1 ? 1024 / aspect : 1024) || 1;
  const out = el('canvas', { width, height });
  const ctx = out.getContext('2d');
  if (corners.length !== 4) {
    ctx.drawImage(image, 0, 0, width, height);
  } else {
    const map = homography([[0, 0], [width, 0], [width, height], [0, height]], orderCorners(corners));
    const src = image.getContext('2d').getImageData(0, 0, image.width, image.height);
    const dst = ctx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [u, v] = map(x + 0.5, y + 0.5);
        const sx = Math.max(0, Math.min(image.width - 1, Math.floor(u)));
        const sy = Math.max(0, Math.min(image.height - 1, Math.floor(v)));
        const from = (sy * image.width + sx) * 4;
        dst.data.set(src.data.subarray(from, from + 4), (y * width + x) * 4);
      }
    }
    ctx.putImageData(dst, 0, 0);
  }
  return out.toDataURL('image/jpeg', 0.85);
}

$('photoApply').onclick = () => {
  if (!photo.image) { say('Choose a photo first.'); $('photoDialog').close(); return; }
  if (photo.corners.length % 4) { $('photoTitle').textContent = 'Click all 4 corners, or clear them'; return; }
  try {
    photo.target[photo.key] = straighten(photo);
  } catch (error) {
    $('photoTitle').textContent = error.message;
    return;
  }
  $('photoDialog').close();
  update();
};
$('photoClear').onclick = () => { photo.corners = []; paintPhoto(); };
$('photoRemove').onclick = () => { delete photo.target[photo.key]; $('photoDialog').close(); update(); };
$('photoCancel').onclick = () => $('photoDialog').close();

// ---------- units ----------
const newRoom = (x, name) => ({ id: uid(), name, w: 4, d: 3.5, h: 2.8, x, z: 0, photos: {} });

$('floorSelect').onchange = (e) => {
  floor = Number(e.target.value);
  unitId = null;
  mode = 'building';
  update();
};
$('addUnit').onclick = () => {
  const count = project.units.filter((u) => u.floor === floor).length;
  const added = { id: uid(), name: `Unit ${floor}0${count + 1}`, floor, rooms: [newRoom(0, 'Room 1')] };
  project.units.push(added);
  unitId = added.id;
  mode = 'unit';
  update(true);
};
$('unitName').onchange = (e) => { unit().name = e.target.value || 'Unit'; update(); };
$('addRoom').onclick = () => {
  const u = unit();
  const x = Math.max(0, ...u.rooms.map((r) => r.x + r.w));
  u.rooms.push(newRoom(x, `Room ${u.rooms.length + 1}`));
  update(true);
};

document.querySelector('nav').addEventListener('click', (e) => {
  const next = e.target.dataset.mode;
  if (!next) return;
  if (next !== 'building' && !unit()?.rooms.length) {
    say('Add or pick a unit with a room first.');
    return;
  }
  mode = next;
  e.target.blur();
  render(true);
  say({
    building: 'Drag to turn, scroll to zoom. Click a wall to pick a floor.',
    unit: 'Drag to turn, scroll to zoom.',
    walk: 'Drag to look. Move with W A S D or arrow keys.',
  }[mode]);
});

// ---------- files ----------
function download(blob, name) {
  const link = el('a', { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
$('save').onclick = () => download(new Blob([JSON.stringify(project)], { type: 'application/json' }), 'property.json');
$('glb').onclick = async () => {
  download(new Blob([await viewer.exportGLB()], { type: 'model/gltf-binary' }), 'property.glb');
};
$('load').onclick = () => $('loadFile').click();
$('loadFile').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const next = clean(JSON.parse(await file.text()));
    if (!confirm('Replace the current project with this file?')) return;
    project = next;
    unitId = null;
    floor = 1;
    mode = 'building';
    update(true);
  } catch (error) {
    say(`Could not open the file: ${error.message}`);
  }
};
$('reset').onclick = () => {
  if (!confirm('Erase this project and its photos?')) return;
  project = blank();
  unitId = null;
  floor = 1;
  mode = 'building';
  update(true);
};

// ---------- start ----------
try {
  const saved = await store('get', 'current');
  if (saved) project = clean(saved);
} catch {
  say('Saved project could not be read; starting fresh.');
}
update(true);
if (!$('status').textContent) say('Drag to turn, scroll to zoom. Click a wall to pick a floor.');
