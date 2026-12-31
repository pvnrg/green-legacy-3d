// The living room mirrored in its polished floor. The room is photographed once into a cube and the
// floor looks it up along the reflected ray, so it costs next to nothing each frame, unlike a mirror.
import * as THREE from 'three';

export function createReflection(renderer) {
  const target = new THREE.WebGLCubeRenderTarget(256, {
    type: THREE.HalfFloatType,
    generateMipmaps: true, // the smaller copies blur the image, as a floor short of a mirror does
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const eye = new THREE.CubeCamera(0.05, 30, target);
  const uniforms = {
    reflectMap: { value: target.texture },
    reflectMin: { value: new THREE.Vector3() },
    reflectMax: { value: new THREE.Vector3() },
    reflectAt: { value: new THREE.Vector3() },
    reflectShare: { value: 0 },
  };
  const patched = new Set();

  /** Give a floor material the reflection. It shows only inside the room that was photographed. */
  function patch(material) {
    if (patched.has(material)) return;
    patched.add(material);
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey.bind(material);
    material.onBeforeCompile = (shader, r) => {
      before.call(material, shader, r);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vReflectFrom;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvReflectFrom = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vReflectFrom;
          uniform samplerCube reflectMap;
          uniform vec3 reflectMin, reflectMax, reflectAt;
          uniform float reflectShare;`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          {
            vec3 along = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
            // where the reflected ray meets the walls or ceiling, seen from where the picture was taken
            vec3 far = max((reflectMax - vReflectFrom) / along, (reflectMin - vReflectFrom) / along);
            vec3 seen = vReflectFrom + along * min(min(far.x, far.y), far.z) - reflectAt;
            vec2 in0 = smoothstep(reflectMin.xz - 0.15, reflectMin.xz + 0.15, vReflectFrom.xz);
            vec2 in1 = 1.0 - smoothstep(reflectMax.xz - 0.15, reflectMax.xz + 0.15, vReflectFrom.xz);
            float share = reflectShare * in0.x * in0.y * in1.x * in1.y;
            vec3 mirrored = textureLod(reflectMap, vec3(-seen.x, seen.yz), 1.6).rgb;
            radiance = mix(radiance, mirrored, share);
            #ifdef USE_CLEARCOAT
              clearcoatRadiance = mix(clearcoatRadiance, textureLod(reflectMap, vec3(-seen.x, seen.yz), 0.8).rgb, share);
            #endif
          }`);
    };
    material.customProgramCacheKey = () => `${key()}|reflect`;
    material.needsUpdate = true;
  }

  /** Photograph the room in `box` (world metres) for the floors that were patched. */
  function capture(scene, box) {
    box.getCenter(eye.position);
    eye.position.y = 1.1;
    uniforms.reflectMin.value.copy(box.min);
    uniforms.reflectMax.value.copy(box.max);
    uniforms.reflectAt.value.copy(eye.position);
    // the floors themselves are left out: they cannot be drawn into the picture they are reading
    for (const m of patched) m.visible = false;
    eye.update(renderer, scene);
    for (const m of patched) m.visible = true;
    uniforms.reflectShare.value = 1;
  }

  const clear = () => { uniforms.reflectShare.value = 0; };
  return { patch, capture, clear };
}
