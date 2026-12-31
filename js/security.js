// CCTV cameras. The brochure lists them as an amenity but shows none, so where they are and how many are our
// own illustration, not the developer's design.
import * as THREE from 'three';
import { TOWERS, site } from './units.js';

const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const white = std('#eef0f2', 0.35, 0.2);
const dark = std('#14171b', 0.15, 0.6);

/** Bullet cameras: [plan x, plan y, height, heading it looks towards]. */
export function cameras(group, list) {
  const part = (parent, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  for (const [px, pz, y, heading] of list) {
    const g = new THREE.Group();
    const [x, z] = site(px, pz);
    g.position.set(x, y, z);
    g.rotation.y = heading;
    group.add(g);
    part(g, new THREE.BoxGeometry(0.16, 0.16, 0.05), white, 0, 0.12, -0.2); // wall plate
    part(g, new THREE.BoxGeometry(0.05, 0.05, 0.24), white, 0, 0.1, -0.08); // arm
    const head = new THREE.Group();
    head.rotation.x = 0.3; // tipped down
    g.add(head);
    part(head, new THREE.CylinderGeometry(0.085, 0.085, 0.34, 20), white, 0, 0, 0.1).rotation.x = Math.PI / 2;
    part(head, new THREE.CylinderGeometry(0.062, 0.062, 0.03, 20), dark, 0, 0, 0.28).rotation.x = Math.PI / 2;
    part(head, new THREE.BoxGeometry(0.19, 0.025, 0.4), white, 0, 0.095, 0.12); // sun hood
  }
}
