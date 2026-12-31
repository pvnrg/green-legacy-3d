// three.js view: the building from outside, one unit as a dollhouse, or walking inside it.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { walls } from './geo.js';

const EYE = 1.6;

export function createViewer(container, onFloorClick) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#dce8f5');
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8f99', 2.2));
  const sun = new THREE.DirectionalLight('#ffffff', 1);
  sun.position.set(30, 60, 20);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 5000);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.maxPolarAngle = Math.PI / 2 - 0.02;

  let content = new THREE.Group();
  scene.add(content);
  let mode = 'building';
  let rooms = [];
  const look = { yaw: 0, pitch: 0 };
  const keys = new Set();
  const textures = new Map();

  function texture(url) {
    if (!textures.has(url)) {
      const t = new THREE.TextureLoader().load(url);
      t.colorSpace = THREE.SRGBColorSpace;
      textures.set(url, t);
    }
    return textures.get(url);
  }

  const material = (url, color) =>
    url ? new THREE.MeshBasicMaterial({ map: texture(url) }) : new THREE.MeshLambertMaterial({ color });

  // Corners as seen by the viewer: bottom-left, bottom-right, top-right, top-left.
  function quad(corners, mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }

  const upright = ([ax, az], [bx, bz], height, mat) =>
    quad([[ax, 0, az], [bx, 0, bz], [bx, height, bz], [ax, height, az]], mat);

  function loop(points, y, color) {
    const g = new THREE.BufferGeometry().setFromPoints(points.map(([x, z]) => new THREE.Vector3(x, y, z)));
    return new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color }));
  }

  function ground(size) {
    const group = new THREE.Group();
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshLambertMaterial({ color: '#c3c9b8' }),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -0.03;
    const grid = new THREE.GridHelper(size, Math.round(size / 2), '#9aa18e', '#b2b9a6');
    grid.position.y = -0.02;
    const north = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, -1), new THREE.Vector3(size * 0.35, 0.1, 0), size * 0.12, '#d0342c',
    );
    group.add(plane, grid, north);
    return group;
  }

  function clear() {
    content.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    scene.remove(content);
    content = new THREE.Group();
    scene.add(content);
  }

  function frame(cx, cz, radius, height) {
    camera.fov = 55;
    camera.updateProjectionMatrix();
    camera.position.set(cx + radius * 1.3, height + radius * 0.9, cz + radius * 1.7);
    orbit.target.set(cx, height / 3, cz);
    orbit.update();
  }

  function showBuilding(project, floor, refit) {
    mode = 'building';
    orbit.enabled = true;
    clear();
    const pts = project.footprint;
    const h = project.floorHeight;
    const height = project.floors * h;
    const radius = Math.max(8, ...pts.map(([x, z]) => Math.hypot(x, z)));
    content.add(ground(Math.ceil(radius * 5)));

    walls(pts).forEach((w, i) => {
      const mesh = upright(w.a, w.b, height, material(project.wallPhotos[i], '#e7e1d6'));
      mesh.userData.wall = i;
      content.add(mesh);
    });

    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const roof = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshLambertMaterial({ color: '#8d8f96', side: THREE.DoubleSide }),
    );
    roof.rotation.x = -Math.PI / 2;
    roof.position.y = height;
    content.add(roof);

    for (let f = 0; f <= project.floors; f++) content.add(loop(pts, f * h, '#5b6270'));
    if (floor) {
      // Slightly larger than the footprint so the highlight sits outside the walls.
      walls(pts).forEach((w) => {
        const shift = ([x, z]) => [x + w.normal[0] * 0.05, z + w.normal[1] * 0.05];
        const band = upright(shift(w.a), shift(w.b), h, new THREE.MeshBasicMaterial({
          color: '#3567d6', transparent: true, opacity: 0.25, depthWrite: false,
        }));
        band.position.y = (floor - 1) * h;
        content.add(band);
      });
    }
    if (refit) frame(0, 0, radius, height);
  }

  function buildRooms(unit) {
    for (const r of unit.rooms) {
      const x0 = r.x;
      const x1 = r.x + r.w;
      const z0 = r.z;
      const z1 = r.z + r.d;
      const p = r.photos;
      content.add(quad([[x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]], material(p.floor, '#b89d7c')));
      if (mode === 'walk') {
        content.add(quad(
          [[x0, r.h, z0], [x1, r.h, z0], [x1, r.h, z1], [x0, r.h, z1]], material(p.ceiling, '#f4f4f2'),
        ));
      }
      // Each wall faces into the room, so the near walls vanish when seen from outside.
      content.add(upright([x0, z0], [x1, z0], r.h, material(p.north, '#e9e4da')));
      content.add(upright([x1, z0], [x1, z1], r.h, material(p.east, '#ded8cc')));
      content.add(upright([x1, z1], [x0, z1], r.h, material(p.south, '#e9e4da')));
      content.add(upright([x0, z1], [x0, z0], r.h, material(p.west, '#ded8cc')));
      content.add(loop([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], r.h, '#5b6270'));
    }
  }

  function showUnit(unit, refit) {
    mode = 'unit';
    orbit.enabled = true;
    clear();
    rooms = unit.rooms;
    if (!rooms.length) return;
    buildRooms(unit);
    const xs = rooms.flatMap((r) => [r.x, r.x + r.w]);
    const zs = rooms.flatMap((r) => [r.z, r.z + r.d]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const radius = Math.max(3, Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    if (refit) frame(cx, cz, radius * 0.6, radius * 0.6);
  }

  function goToRoom(r) {
    camera.position.set(r.x + r.w / 2, Math.min(EYE, r.h - 0.2), r.z + r.d / 2);
    look.yaw = 0;
    look.pitch = 0;
  }

  function showWalk(unit, refit) {
    mode = 'walk';
    orbit.enabled = false;
    clear();
    rooms = unit.rooms;
    if (!rooms.length) return;
    buildRooms(unit);
    camera.fov = 75;
    camera.updateProjectionMatrix();
    if (refit) goToRoom(rooms[0]);
  }

  const canvas = renderer.domElement;
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (mode !== 'walk') return;
    look.yaw += dx * 0.004;
    look.pitch = Math.max(-1.3, Math.min(1.3, look.pitch + dy * 0.004));
  });
  canvas.addEventListener('pointerup', (e) => {
    const clicked = drag && drag.moved < 5;
    drag = null;
    if (!clicked || mode !== 'building') return;
    const box = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1),
      camera,
    );
    const hit = ray.intersectObjects(content.children).find((h) => h.object.userData.wall !== undefined);
    if (hit) onFloorClick(hit.point.y);
  });

  const typing = (e) => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]');
  addEventListener('keydown', (e) => {
    if (mode !== 'walk' || typing(e)) return;
    if (/^(Key[WASD]|Arrow)/.test(e.code)) {
      keys.add(e.code);
      e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // A small box around the viewer must lie within the rooms, so touching rooms connect.
  const covered = (x, z) => rooms.some(
    (r) => x >= r.x - 0.001 && x <= r.x + r.w + 0.001 && z >= r.z - 0.001 && z <= r.z + r.d + 0.001,
  );
  const inRoom = (x, z) => [-0.15, 0.15].every((dx) => [-0.15, 0.15].every((dz) => covered(x + dx, z + dz)));

  function walkStep(dt) {
    const held = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
    const forward = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
    const side = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
    const fx = -Math.sin(look.yaw);
    const fz = -Math.cos(look.yaw);
    const x = camera.position.x + (fx * forward - fz * side) * 2 * dt;
    const z = camera.position.z + (fz * forward + fx * side) * 2 * dt;
    if ((forward || side) && inRoom(x, z)) {
      camera.position.x = x;
      camera.position.z = z;
    }
    camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
  }

  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }).observe(container);

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (mode === 'walk') walkStep(dt);
    renderer.render(scene, camera);
  });

  async function exportGLB() {
    // glTF has no Lambert material or line loop we want: export meshes only, with standard materials.
    const copy = content.clone(true);
    const lines = [];
    copy.traverse((o) => {
      if (o.isLine) lines.push(o);
      else if (o.material?.isMeshLambertMaterial) {
        const { color, side } = o.material;
        o.material = new THREE.MeshStandardMaterial({ color, side, roughness: 1, metalness: 0 });
      }
    });
    lines.forEach((l) => l.removeFromParent());
    return new GLTFExporter().parseAsync(copy, { binary: true });
  }

  return { showBuilding, showUnit, showWalk, goToRoom, exportGLB };
}
