/* =========================================================================
   NIKAN RUN — Environment GLSL Shaders: Speed Streaks, Neon Flicker, Wet Road
   ========================================================================= */

import * as THREE from 'three';

/**
 * Fullscreen clip-space speed streaks quad (zero textures, AdditiveBlending).
 * Rendered only along viewport margins when speed climbs; center stays clear.
 */
export function createSpeedStreaks() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColorA: { value: new THREE.Color(0x48e5ff) },
      uColorB: { value: new THREE.Color(0xff9a54) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        if (uIntensity <= 0.004) discard;
        vec2 p = vUv * 2.0 - 1.0;
        float dist = length(p * vec2(0.85, 1.0));
        // Clear center corridor so player & obstacles remain crisp
        float edgeMask = smoothstep(0.56, 1.08, dist);
        if (edgeMask <= 0.001) discard;
        float ang = atan(p.y, p.x);
        float lane = floor((ang + 3.14159265) * 9.0);
        float hash = fract(sin(lane * 127.1 + 311.7) * 43758.5453);
        float pulse = fract(dist * 1.4 - uTime * (3.2 + hash * 2.4) + hash * 5.0);
        float spoke = pow(max(sin(ang * 18.0 + hash * 6.2831), 0.0), 12.0);
        float streak = spoke * smoothstep(0.55, 0.92, pulse) * (1.0 - smoothstep(0.92, 1.0, pulse));
        vec3 col = mix(uColorA, uColorB, step(0.55, hash));
        float alpha = streak * edgeMask * uIntensity * 0.62;
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 50;
  mesh.visible = false;
  return { mesh, mat };
}

/**
 * GPU-driven emissive neon material with travelling pulse & pseudo-random flicker.
 * Zero CPU per-mesh loop: all animation runs from a shared uTime uniform.
 */
export function createNeonMaterial(hexColor, sharedTimeUniform, flickerStrength = 0.22, travelSpeed = 1.6) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uTime: sharedTimeUniform,
      uFlicker: { value: flickerStrength },
      uSpeed: { value: travelSpeed },
      uGain: { value: 1.35 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vWorldZ;
      varying float vWorldX;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldZ = wp.z;
        vWorldX = wp.x;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uFlicker;
      uniform float uSpeed;
      uniform float uGain;
      varying vec2 vUv;
      varying float vWorldZ;
      varying float vWorldX;
      void main() {
        float seg = floor(vWorldZ * 0.12 + vWorldX * 0.25);
        float h = fract(sin(seg * 91.7) * 43758.5453);
        // Subtle GPU pseudo-random flicker per building/strip segment
        float fl = 1.0 - uFlicker * step(0.84, fract(sin(floor(uTime * 10.0 + h * 40.0) * 19.3) * 4375.5));
        // Travelling neon pulse along roadside/vertical strips
        float pulse = 0.85 + 0.30 * sin(vWorldZ * 0.35 + vUv.y * 6.2831 - uTime * uSpeed + h * 12.0);
        gl_FragColor = vec4(uColor * uGain * pulse * fl, 1.0);
      }
    `,
  });
}

/**
 * Cheap pseudo wet-asphalt sunset specular sheen & puddle neon shimmer
 * injected directly into MeshStandardMaterial (no Reflection Probe needed).
 */
export function patchWetRoadMaterial(roadMat, sharedUniforms) {
  roadMat.onBeforeCompile = (shader) => {
    shader.uniforms.uRoadSunColor = sharedUniforms.sunColor;
    shader.uniforms.uRoadNeonA = sharedUniforms.neonA;
    shader.uniforms.uRoadNeonB = sharedUniforms.neonB;
    shader.uniforms.uRoadTime = sharedUniforms.time;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRoadWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vRoadWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRoadSunColor;
        uniform vec3 uRoadNeonA;
        uniform vec3 uRoadNeonB;
        uniform float uRoadTime;
        varying vec3 vRoadWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
        // Cheap wet-puddle sunset reflection streak down the horizon corridor
        float wetness = clamp(1.0 - roughnessFactor, 0.0, 1.0);
        vec3 viewDirR = normalize(cameraPosition - vRoadWorldPos);
        vec3 sunRefl = normalize(vec3(-0.08, 0.14, 1.0));
        float sunSpec = pow(max(dot(viewDirR, sunRefl), 0.0), 18.0);
        float laneGlow = exp(-pow(vRoadWorldPos.x * 0.24, 2.0));
        // Subtle moving shimmer across wet tire tracks
        float shimmer = 0.85 + 0.15 * sin(vRoadWorldPos.z * 0.9 - uRoadTime * 2.5 + vRoadWorldPos.x * 1.7);
        vec3 edgeNeon = mix(uRoadNeonA, uRoadNeonB, smoothstep(-5.2, 5.2, vRoadWorldPos.x));
        float edgeMask = smoothstep(2.6, 5.2, abs(vRoadWorldPos.x));
        gl_FragColor.rgb += uRoadSunColor * sunSpec * laneGlow * (0.28 + wetness * 0.55) * shimmer;
        gl_FragColor.rgb += edgeNeon * edgeMask * wetness * 0.20;
        #include <dithering_fragment>
        `
      );
  };
  roadMat.customProgramCacheKey = () => 'nikan-wet-road-v1';
}
