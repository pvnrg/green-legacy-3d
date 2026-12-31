// "Photo" mode: ray-traces the current view inside a flat, so light bounces, shadows soften and floors
// reflect as they do in an architect's render. The picture sharpens the longer it runs.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const LIBRARY = 'https://cdn.jsdelivr.net/npm/three-gpu-pathtracer@0.0.23/build/index.module.js';

/** World-space texture coordinates, matching what the live view does in its shader (see realism.tiled). */
function bakeTiling(geometry, size, turned) {
  const { position, normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
    const [u, v] = ny > nx && ny > nz ? [x, z] : nx > nz ? [z, y] : [x, y];
    uv[i * 2] = (turned ? v : u) / size;
    uv[i * 2 + 1] = (turned ? u : v) / size;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// The fine surface relief shades wrongly when ray-traced, so the photo uses the flat surface.
const plainCopies = new Map();
function plain(material) {
  // Tiny, very bright lamps are hit by chance and leave specks, so they are toned down too.
  // A clear coat (the wardrobe doors) traces almost black, so the photo uses the finish under it.
  if (!material.normalMap && !(material.emissiveIntensity > 1) && !(material.clearcoat > 0)) return material;
  if (!plainCopies.has(material)) {
    const copy = material.clone();
    copy.normalMap = null;
    if (copy.clearcoat) copy.clearcoat = 0;
    copy.emissiveIntensity = Math.min(copy.emissiveIntensity, 1);
    plainCopies.set(material, copy);
  }
  return plainCopies.get(material);
}

/** A sign or light strip as the ray tracer understands it: black, giving out its own colour. */
const glowing = (m) => new THREE.MeshStandardMaterial({ color: '#000000', roughness: 1, emissive: m.map ? '#ffffff' : m.color, emissiveMap: m.map });

/** The same lamp where it really is, also in a mirrored flat. Lamps that are switched off are left out. */
function lampCopy(o) {
  if (!(o.intensity > 0)) return null;
  const at = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const panel = o.userData.photoPanel;
  if (panel) { // one panel lights the room from under the fitting, another the ceiling from above it
    const facing = (y, turn, strength) => {
      const lamp = new THREE.RectAreaLight(o.color, (o.intensity * strength) / panel.size ** 2, panel.size, panel.size);
      lamp.position.set(at.x, y, at.z);
      lamp.rotation.x = turn;
      return lamp;
    };
    return [facing(at.y - panel.drop, -Math.PI / 2, 1.6), facing(at.y + panel.rise, Math.PI / 2, 0.8)];
  }
  if (o.isPointLight) {
    const lamp = new THREE.PointLight(o.color, o.intensity * (o.userData.photo ?? 1), o.distance, o.decay);
    lamp.position.copy(at);
    return [lamp];
  }
  if (o.isSpotLight) { // the warm pools from the ceiling fittings
    const lamp = new THREE.SpotLight(o.color, o.intensity, o.distance, o.angle, o.penumbra, o.decay);
    lamp.position.copy(at);
    lamp.target.position.setFromMatrixPosition(o.target.matrixWorld);
    return [lamp, lamp.target];
  }
  if (o.isRectAreaLight) { // daylight at the windows, the kitchen strip, the balcony panels
    const lamp = new THREE.RectAreaLight(o.color, o.intensity, Math.abs(o.width), o.height);
    lamp.position.copy(at);
    lamp.up.set(0, 1, 0).transformDirection(o.matrixWorld);
    lamp.lookAt(new THREE.Vector3(0, 0, -1).transformDirection(o.matrixWorld).add(at));
    return [lamp];
  }
  return null;
}

/** A frozen copy of what is visible, in world space, with only what the ray tracer understands. */
function snapshot(scene, reaches, signs = false) {
  const copy = new THREE.Scene();
  plainCopies.clear(); // day and evening change what some surfaces show
  scene.updateMatrixWorld(true);
  scene.traverseVisible((o) => {
    if (o.isLight) {
      const lamp = lampCopy(o);
      // every extra lamp adds grain, so those shut away behind walls are left out
      if (lamp && reaches(lamp[0].position)) copy.add(...lamp);
    }
    // Sprites are labels, and unlit planes are the soft floor shadows: real shadows replace them.
    // (in a lobby the unlit ones are signs and light strips, which glow)
    if (!o.isMesh || (o.material.isMeshBasicMaterial && !signs) || o.material.visible === false) return;
    const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (o.matrixWorld.determinant() < 0) { // a mirrored flat: turn the triangles back the right way
      if (!geometry.index) geometry.setIndex([...Array(geometry.attributes.position.count).keys()]);
      const index = geometry.index.array;
      for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    }
    if (o.material.userData.tile) bakeTiling(geometry, o.material.userData.tile, o.material.userData.turned);
    copy.add(new THREE.Mesh(geometry, o.material.isMeshBasicMaterial ? glowing(o.material) : plain(o.material)));
  });
  return copy;
}

/** Lays a cube map out as one latitude-longitude picture whose pixels can be read. */
function unroll(renderer, cube, width, height) {
  const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.FloatType });
  const material = new THREE.ShaderMaterial({
    uniforms: { cube: { value: cube } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform samplerCube cube; varying vec2 at;
      void main() {
        float lon = (at.x - 0.5) * 6.28318530718;
        float lat = (at.y - 0.5) * 3.14159265359;
        gl_FragColor = textureCube(cube, vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon)));
      }`,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.Camera());
  const data = new Float32Array(width * height * 4);
  renderer.readRenderTargetPixels(target, 0, 0, width, height, data);
  for (let i = 0; i < data.length; i++) data[i] = Math.min(data[i], 6); // a glaring sun would speckle the room
  renderer.setRenderTarget(null);
  target.dispose();
  material.dispose();
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.wrapS = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Removes the grain of an unfinished ray trace: isolated bright specks are replaced by the middle value
 * of their neighbours, then similar neighbours are averaged so that edges stay sharp.
 */
function cleanUp() {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, tolerance: { value: 0.1 } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float tolerance; varying vec2 at;
      float brightness(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
      // 0..1 scale on which equal steps look roughly equal.
      vec3 seen(vec3 c) { return sqrt(c / (1.0 + c)); }
      void main() {
        vec2 px = 1.0 / vec2(textureSize(map, 0));
        vec3 near[9];
        for (int i = 0; i < 9; i++) near[i] = texture2D(map, at + px * vec2(i % 3 - 1, i / 3 - 1)).rgb;
        for (int i = 1; i < 9; i++) { // sort by brightness
          vec3 v = near[i];
          int j = i - 1;
          while (j >= 0 && brightness(near[j]) > brightness(v)) { near[j + 1] = near[j]; j--; }
          near[j + 1] = v;
        }
        vec3 middle = near[4];
        vec3 sum = vec3(0.0);
        float weight = 0.0;
        float ceiling = brightness(middle) * 1.8 + 0.03;
        for (int x = -4; x <= 4; x++) {
          for (int y = -4; y <= 4; y++) {
            vec3 c = texture2D(map, at + px * vec2(x, y)).rgb;
            c *= min(1.0, ceiling / max(brightness(c), 1e-4));
            vec3 d = seen(c) - seen(middle);
            float w = exp(-float(x * x + y * y) / 12.0 - dot(d, d) / (2.0 * tolerance * tolerance));
            sum += c * w;
            weight += w;
          }
        }
        gl_FragColor = vec4(weight > 1e-4 ? sum / weight : middle, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function createPhotoMode(renderer) {
  let library = null;
  let tracer = null;
  let surroundings = null;

  /** What is outside the flat, as one all-round picture: it lights the room through the windows. */
  function outside(site, eye, turn, mirrored) {
    const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
    const probe = new THREE.CubeCamera(1, 8000, cube);
    probe.position.copy(eye);
    probe.rotation.y = turn;
    site.add(probe);
    const background = site.backgroundRotation.clone();
    probe.update(renderer, site);
    site.remove(probe);
    site.backgroundRotation.copy(background);
    const texture = unroll(renderer, cube.texture, 1024, 512);
    if (mirrored) {
      const { data, width, height } = texture.image;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width / 2; x++) {
          for (let c = 0; c < 4; c++) {
            const a = (y * width + x) * 4 + c;
            const b = (y * width + width - 1 - x) * 4 + c;
            [data[a], data[b]] = [data[b], data[a]];
          }
        }
      }
      texture.needsUpdate = true;
    }
    cube.dispose();
    return texture;
  }

  async function ready() {
    library ??= await import(LIBRARY);
  }

  function make() {
    if (tracer) return;
    tracer = new library.WebGLPathTracer(renderer);
    tracer.tiles.set(1, 1);
    tracer.bounces = 4;
    tracer.filterGlossyFactor = 1; // blurs glints that would otherwise leave bright specks
    tracer.textureSize.set(1024, 1024);
    tracer.renderDelay = 0;
    tracer.fadeDuration = 0;
    tracer.minSamples = 1;
    tracer.dynamicLowRes = true;
    const smooth = new FullScreenQuad(cleanUp());
    tracer.renderToCanvasCallback = (target) => {
      const { uniforms } = smooth.material;
      uniforms.map.value = target.texture;
      // Smooth boldly while the picture is young, gently once it has settled.
      uniforms.tolerance.value = Math.max(0.07, 0.8 / Math.sqrt(tracer.samples + 1));
      smooth.render(renderer);
    };
  }

  return {
    /** A closed room such as a lift lobby: only its own lamps and glowing things light it. */
    async startRoom({ scene, camera }) {
      await ready();
      make();
      tracer.renderScale = 1 / renderer.getPixelRatio();
      surroundings?.dispose();
      // plain, but of a real size: the preview drawn while the tracer gets ready cannot use a single pixel
      const sky = new Float32Array(64 * 32 * 4).map((_, i) => [0.6, 0.57, 0.52, 1][i % 4]);
      surroundings = new THREE.DataTexture(sky, 64, 32, THREE.RGBAFormat, THREE.FloatType);
      surroundings.mapping = THREE.EquirectangularReflectionMapping;
      surroundings.needsUpdate = true;
      const copy = snapshot(scene, () => true, true);
      copy.environment = copy.background = surroundings;
      copy.environmentIntensity = 0.5; // what little comes down the open stairwell
      tracer.setScene(copy, camera);
    },
    async start({ home, camera, site, eye, turn, mirrored, exposure, reaches = () => true, view = 1 }) {
      await ready();
      make();
      tracer.renderScale = 1 / renderer.getPixelRatio();
      surroundings?.dispose();
      surroundings = outside(site, eye, turn, mirrored);
      const scene = snapshot(home, reaches);
      scene.environment = scene.background = surroundings;
      scene.environmentIntensity = exposure;
      scene.backgroundIntensity = exposure * 0.62 * view; // the view itself: held back, as in the live picture
      tracer.setScene(scene, camera);
    },
    /** Adds one more pass to the picture and returns how many there are. */
    step() {
      tracer.renderSample();
      return Math.floor(tracer.samples);
    },
  };
}
