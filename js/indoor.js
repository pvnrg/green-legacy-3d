// Shared by the rooms you can look into on the site (foyers, gym, games room).
import * as THREE from 'three';

export function drawn(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

/** Indoor surfaces light themselves a little: the sun cannot reach them and the site has no lamps. */
export function lit(color, roughness, glow = 0.4, extra = {}) {
  const map = extra.map ?? null;
  const material = new THREE.MeshStandardMaterial({ color, roughness, emissive: color, emissiveMap: map, emissiveIntensity: glow, envMapIntensity: 0.35, ...extra });
  material.userData.glow = glow;
  return material;
}

export const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
