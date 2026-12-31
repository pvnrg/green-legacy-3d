// Photographed materials and skies, foliage and window interiors.
// Textures and skies are from Poly Haven (polyhaven.com), released as CC0.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const BASE = 'https://dl.polyhaven.org/file/ph-assets';
const loader = new THREE.TextureLoader();
const cache = new Map();

function photo(id, kind) {
  const key = `${id}_${kind}`;
  if (!cache.has(key)) {
    const t = loader.load(`${BASE}/Textures/jpg/1k/${id}/${id}_${kind}_1k.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (kind === 'diff') t.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, t);
  }
  return cache.get(key);
}

/**
 * Dress a material in a photographed surface, tiled every `size` metres in world space,
 * so a 40 m wall and a 40 cm ledge show the grain at the same scale.
 */
export function surface(material, id, size, { colour = true, relief = 0.6 } = {}) {
  if (colour) material.map = photo(id, 'diff');
  material.normalMap = photo(id, 'nor_gl');
  material.normalScale.set(relief, relief);
  material.roughnessMap = photo(id, 'rough');
  material.roughness = 1;
  return tiled(material, size);
}

/** Repeats a material's textures every `size` metres, whatever the shape of the mesh; `turned` a quarter turn. */
export function tiled(material, size, turned = false) {
  material.userData.tile = size;
  material.userData.turned = turned; // Photo mode lays the texture out again from these two
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      {
        vec4 wp = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wn = mat3(instanceMatrix) * wn;
        #endif
        wp = modelMatrix * wp;
        wn = abs(normalize(mat3(modelMatrix) * wn));
        vec2 tile = (wn.y > wn.x && wn.y > wn.z ? wp.xz : (wn.x > wn.z ? wp.zy : wp.xy)) / ${size.toFixed(2)};
        ${turned ? 'tile = tile.yx;' : ''}
        #ifdef USE_MAP
          vMapUv = tile;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = tile;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = tile;
        #endif
      }`);
  };
  material.customProgramCacheKey = () => `tile${size}${turned ? 't' : ''}`;
  material.needsUpdate = true;
  return material;
}

function drawn(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Window glass with a hint of the room behind: curtains, blinds or darkness. */
export function windowMaterials(rand) {
  const curtains = ['#d9cdb8', '#a9b3bd', '#8c5f4a', null, null, '#e8e4da'];
  return curtains.map((cloth, i) => {
    const map = drawn(128, 128, (ctx) => {
      const room = ctx.createLinearGradient(0, 0, 0, 128);
      room.addColorStop(0, '#5d6d7c');
      room.addColorStop(1, '#232a31');
      ctx.fillStyle = room;
      ctx.fillRect(0, 0, 128, 128);
      if (!cloth) return;
      const width = 26 + rand() * 40;
      const left = i % 2 ? 0 : 128 - width;
      ctx.fillStyle = cloth;
      ctx.fillRect(left, 0, width, 128);
      ctx.fillStyle = '#00000030';
      for (let x = left + 4; x < left + width; x += 9) ctx.fillRect(x, 0, 3, 128);
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.04, metalness: 0.55, envMapIntensity: 1.5 });
  });
}

function leafTexture(rand) {
  return drawn(256, 256, (ctx) => {
    for (let i = 0; i < 110; i++) {
      // scattered round the middle, so that a card has no square outline
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 108;
      ctx.save();
      ctx.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
      ctx.rotate(rand() * Math.PI * 2);
      const light = 55 + rand() * 45;
      ctx.fillStyle = `hsl(0 0% ${light}%)`; // grey: the plant's colour tints it
      ctx.beginPath();
      ctx.moveTo(-17, 0);
      ctx.quadraticCurveTo(0, -12, 17, 0);
      ctx.quadraticCurveTo(0, 12, -17, 0);
      ctx.fill();
      ctx.strokeStyle = `hsl(0 0% ${light - 25}%)`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();
      ctx.restore();
    }
  });
}

/** A rounded bush of many small leaf cards filling a unit sphere, shaded towards its foot and heart. */
export function foliage(rand, cards = 130) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colours = [];
  const index = [];
  const centre = new THREE.Vector3();
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < cards; i++) {
    do centre.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
    while (centre.lengthSq() > 1 || centre.lengthSq() < 0.12); // most leaves near the outside
    const shade = THREE.MathUtils.clamp(0.45 + 0.4 * centre.length() + 0.38 * centre.y, 0.25, 1.15);
    u.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(0.27);
    v.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(u).normalize().multiplyScalar(0.27);
    const out = centre.clone().setY(centre.y + 0.4).normalize(); // shade the clump as one round mass
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(centre.x + u.x * a + v.x * b, centre.y + u.y * a + v.y * b, centre.z + u.z * a + v.z * b);
      normals.push(out.x, out.y, out.z);
      uvs.push((a + 1) / 2, (b + 1) / 2);
      colours.push(shade, shade, shade);
    }
    const k = i * 4;
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  const material = new THREE.MeshStandardMaterial({
    map: leafTexture(rand), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.4, vertexColors: true,
  });
  // Keep the outward normal on both sides of a card, or half the leaves render black.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = normalize(vNormal);',
    );
  };
  return { geometry, material };
}

/** A drooping palm leaf, one unit long, pointing along +z. */
export function frond() {
  const geometry = new THREE.PlaneGeometry(0.34, 1, 2, 8);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, 0, 0.5);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.35 * p.getZ(i) - 0.6 * p.getZ(i) ** 2 - Math.abs(p.getX(i)) * 0.5);
  geometry.computeVertexNormals();
  const map = drawn(64, 256, (ctx) => {
    ctx.strokeStyle = '#d0d0d0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(32, 256);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let y = 4; y < 250; y += 8) {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(32, y);
        ctx.lineTo(32 + side * 30, y + 18);
        ctx.stroke();
      }
    }
  });
  const material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 });
  return { geometry, material };
}

// ---------- photographed skies ----------
const SKIES = { day: 'kloofendal_48d_partly_cloudy_puresky', evening: 'qwantani_dusk_2_puresky' };
const skies = new Map();

/** Load a sky and find where its sun is, so shadows agree with what is in the picture. */
export function loadSky(time) {
  if (!skies.has(time)) {
    const id = SKIES[time];
    skies.set(time, new RGBELoader().setDataType(THREE.FloatType)
      .loadAsync(`${BASE}/HDRIs/hdr/2k/${id}_2k.hdr`)
      .then((texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        const { data, width, height } = texture.image;
        let best = 0;
        let at = 0;
        for (let i = 0; i < width * (height / 2); i++) {
          const light = data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2];
          if (light > best) {
            best = light;
            at = i;
          }
        }
        const elevation = (0.5 - (Math.floor(at / width) + 0.5) / height) * Math.PI;
        const phi = (((at % width) + 0.5) / width - 0.5) * Math.PI * 2;
        const azimuth = Math.atan2(Math.cos(elevation) * Math.cos(phi), Math.cos(elevation) * Math.sin(phi));
        return { texture, elevation, azimuth };
      })
      .catch((error) => {
        skies.delete(time);
        throw error;
      }));
  }
  return skies.get(time);
}
