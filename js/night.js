// Light that only shows after dusk: warm pools on the paving under the shops, trees, name walls and street
// lamps, as in the developer's evening render (page 22). They are painted light, not real lamps.
import * as THREE from 'three';
import { drawn } from './indoor.js';

export const NIGHT = []; // groups shown only in the evening

const falloff = drawn(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
});

/** `spots` are [x, z, width, depth] in metres. */
export function lightPools(parent, spots, y, colour = '#ffb968', strength = 0.5) {
  const material = new THREE.MeshBasicMaterial({
    map: falloff, color: colour, opacity: strength, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, spots.length);
  spots.forEach(([x, z, w, d], i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(w, 1, d).setPosition(x, y, z)));
  const group = new THREE.Group();
  group.add(mesh);
  group.visible = false;
  parent.add(group);
  NIGHT.push(group);
}
