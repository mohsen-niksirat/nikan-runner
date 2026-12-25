/* =========================================================================
   NIKAN RUN — Three.js Scene, Renderer, PBR Textures, City Chunks & FX Pools
   ========================================================================= */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROAD_WIDTH, CHUNK_LEN, CHUNK_COUNT, MOODS, MOOD_ORDER } from '../core/constants.js';
import { save, getActiveBoard } from '../data/save.js';
import { rt } from '../core/state.js';
import { createSpeedStreaks, createNeonMaterial, patchWetRoadMaterial } from './shaders.js';
import { ParticleSystem } from './particles.js';
import { PostFXPipeline } from './postfx.js';

export const canvas = document.getElementById('game-canvas');

/* ---------- Renderer ---------- */
export const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: (window.devicePixelRatio || 1) <= 1.6,
  preserveDrawingBuffer: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

export const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(MOODS.dusk.fogColor, MOODS.dusk.fogDensity);

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.55;

export const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 340);
camera.position.set(0, 3.8, 8.2);

export const postfx = new PostFXPipeline(renderer, scene, camera);

export const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.dampingFactor = 0.06;
orbit.enablePan = false;
orbit.minDistance = 2.4;
orbit.maxDistance = 13;
orbit.maxPolarAngle = Math.PI * 0.49;
orbit.enabled = false;

/* ---------- Atmospheric GLSL Procedural Sky Dome (Zero Textures!) ---------- */
export const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTop: { value: new THREE.Color(MOODS.dusk.skyTop) },
    uMid: { value: new THREE.Color(MOODS.dusk.skyMid) },
    uHorizon: { value: new THREE.Color(MOODS.dusk.skyHorizon) },
    uSunColor: { value: new THREE.Color(MOODS.dusk.sunColor) },
    uSunDir: { value: new THREE.Vector3(0.08, 0.1, -1.0).normalize() },
    uTime: { value: 0 },
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTop;
    uniform vec3 uMid;
    uniform vec3 uHorizon;
    uniform vec3 uSunColor;
    uniform vec3 uSunDir;
    uniform float uTime;
    varying vec3 vWorldPos;
    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = dir.y;
      // Rich 3-stop SHUTO sunset gradient
      vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.24, h));
      col = mix(col, uTop, smoothstep(0.18, 0.68, h));
      // Warm atmospheric horizon band
      float band = exp(-pow(max(h + 0.01, 0.0) * 7.2, 2.0));
      col += mix(uHorizon, uSunColor, 0.5) * band * 0.42;
      // Mie forward-scattering glow around low sun
      float mu = max(dot(dir, normalize(uSunDir)), 0.0);
      float halo = pow(mu, 10.0) * 0.48 + pow(mu, 64.0) * 0.65;
      // Crisp stylized low-volume sunset disc with soft edge
      float disc = smoothstep(0.9962, 0.9982, mu) * smoothstep(-0.015, 0.02, h);
      col += uSunColor * halo + vec3(1.15, 0.92, 0.72) * disc * 1.15;
      // Lightweight stylized cloud wisps (2-octave trig — zero texture reads!)
      float cloudMask = smoothstep(0.05, 0.22, h) * (1.0 - smoothstep(0.28, 0.52, h));
      if (cloudMask > 0.005) {
        vec2 uv = dir.xz / max(h + 0.14, 0.08);
        float w = sin(uv.x * 1.3 + uTime * 0.02) * cos(uv.y * 0.9 + 1.2);
        w += 0.5 * sin(uv.x * 2.7 - uv.y * 1.6 + uTime * 0.03);
        float wisp = smoothstep(0.35, 1.1, w) * cloudMask;
        col = mix(col, mix(uMid, uSunColor, 0.68 + mu * 0.3), wisp * 0.28);
      }
      // Subtle twinkling high stars near zenith
      float starMask = smoothstep(0.45, 0.78, h);
      if (starMask > 0.01) {
        vec2 st = floor(dir.xz * 120.0);
        float sh = fract(sin(dot(st, vec2(12.9898, 78.233))) * 43758.5453);
        float twinkle = 0.65 + 0.35 * sin(uTime * 1.8 + sh * 40.0);
        col += vec3(0.85, 0.92, 1.0) * step(0.996, sh) * starMask * twinkle * 0.7;
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(260, 28, 18), skyMat));

/* ---------- SHUTO Sunset Lights (Low Warm Key + Cool Shadow Fill + Tight Player Shadow) ---------- */
export const hemiLight = new THREE.HemisphereLight(MOODS.dusk.hemiSky, MOODS.dusk.hemiGround, MOODS.dusk.hemiIntensity);
scene.add(hemiLight);

export const sunLight = new THREE.DirectionalLight(MOODS.dusk.sunColor, MOODS.dusk.sunIntensity);
sunLight.position.set(12, 11, -24); // Low sunset key light down the avenue
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(512, 512);
// Tight frustum strictly covering player + nearby chaser for razor-sharp cheap shadows!
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 48;
sunLight.shadow.camera.left = -7.5;
sunLight.shadow.camera.right = 7.5;
sunLight.shadow.camera.top = 9.0;
sunLight.shadow.camera.bottom = -7.5;
sunLight.shadow.bias = -0.0007;
scene.add(sunLight);
scene.add(sunLight.target);

export const rimLight = new THREE.DirectionalLight(MOODS.dusk.rimColor, MOODS.dusk.rimIntensity);
rimLight.position.set(-14, 9, -20);
scene.add(rimLight);

export const playerSpot = new THREE.PointLight(0xffdfbf, 1.65, 13, 1.5);
playerSpot.position.set(0, 3.0, 2.0);
scene.add(playerSpot);

export const danceLight = new THREE.PointLight(0x48e5ff, 0, 12, 1.4);
danceLight.position.set(0, 3.2, 2.6);
scene.add(danceLight);

/* ---------- Procedural PBR Textures ---------- */
function makeWetAsphaltMaps() {
  const size = 512;
  const colC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  colC.width = rghC.width = size;
  colC.height = rghC.height = size;
  const c = colC.getContext('2d');
  const r = rghC.getContext('2d');

  c.fillStyle = '#1b1f29';
  c.fillRect(0, 0, size, size);
  r.fillStyle = '#999999';
  r.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 22 + Math.floor(Math.random() * 24);
    c.fillStyle = `rgb(${v},${v + 2},${v + 7})`;
    c.fillRect(x, y, 2, 2);
  }

  const lanesX = [size * 0.25, size * 0.5, size * 0.75];
  lanesX.forEach((lx) => {
    for (const off of [-28, 28]) {
      const grad = c.createLinearGradient(lx + off - 18, 0, lx + off + 18, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, 'rgba(10,12,18,0.42)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = grad;
      c.fillRect(lx + off - 18, 0, 36, size);
    }
  });

  for (let i = 0; i < 16; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rx = 28 + Math.random() * 68;
    const ry = 48 + Math.random() * 110;
    const g = r.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(54,54,54,0.92)');
    g.addColorStop(0.65, 'rgba(84,84,84,0.55)');
    g.addColorStop(1, 'rgba(155,155,155,0)');
    r.fillStyle = g;
    r.save();
    r.translate(px, py);
    r.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    r.beginPath();
    r.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
    r.fill();
    r.restore();

    c.fillStyle = 'rgba(8,12,20,0.22)';
    c.beginPath();
    c.ellipse(px, py, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    c.fill();
  }

  c.fillStyle = 'rgba(235,240,255,0.78)';
  for (const x of [size * 0.37, size * 0.63]) {
    for (let y = 16; y < size; y += 128) c.fillRect(x - 3, y, 6, 62);
  }
  c.fillStyle = 'rgba(255,215,170,0.55)';
  c.fillRect(22, 0, 7, size);
  c.fillRect(size - 29, 0, 7, size);

  const map = new THREE.CanvasTexture(colC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughMap = new THREE.CanvasTexture(rghC);
  roughMap.wrapS = roughMap.wrapT = THREE.RepeatWrapping;
  roughMap.repeat.set(1, 2);
  return { map, roughMap };
}

function makeFacadeTextures(variant) {
  const c = document.createElement('canvas');
  const e = document.createElement('canvas');
  c.width = e.width = 256;
  c.height = e.height = 512;
  const ctx = c.getContext('2d');
  const em = e.getContext('2d');

  ctx.fillStyle = variant === 0 ? '#1d2433' : variant === 1 ? '#292731' : '#18212f';
  ctx.fillRect(0, 0, 256, 512);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, 256, 512);

  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 2, 512);
  for (let y = 0; y < 512; y += 24) ctx.fillRect(0, y, 256, 2);

  const rows = variant === 1 ? 18 : 24;
  const cols = variant === 1 ? 6 : 8;
  const cw = 256 / cols;
  const ch = 512 / rows;

  for (let ry = 0; ry < rows; ry++) {
    const floorLitBias = Math.random() * 0.55 + 0.15;
    for (let cx = 0; cx < cols; cx++) {
      const lit = Math.random() < floorLitBias;
      const wx = cx * cw + 4;
      const wy = ry * ch + 4;
      const ww = cw - 8;
      const wh = ch - 8;
      ctx.fillStyle = lit ? '#3a4f70' : '#101624';
      ctx.fillRect(wx, wy, ww, wh);
      if (lit) {
        // Multi-color SHUTO neon window variety (warm amber, cyan, soft coral, mint)
        const tintPick = Math.random();
        const a = (0.42 + Math.random() * 0.58).toFixed(2);
        if (tintPick < 0.5) em.fillStyle = `rgba(255, 206, 148, ${a})`;
        else if (tintPick < 0.78) em.fillStyle = `rgba(110, 232, 255, ${a})`;
        else if (tintPick < 0.92) em.fillStyle = `rgba(255, 122, 178, ${a})`;
        else em.fillStyle = `rgba(128, 255, 208, ${a})`;
        em.fillRect(wx, wy, ww, wh);
      }
    }
    // Occasional glowing horizontal neon floor strip / lobby ribbon
    if (ry === rows - 2 || (variant === 0 && ry === Math.floor(rows * 0.35))) {
      em.fillStyle = variant === 1 ? 'rgba(72, 229, 255, 0.85)' : 'rgba(255, 130, 92, 0.85)';
      em.fillRect(0, ry * ch + ch - 4, 256, 3);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(e);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

function makeHighwaySignTexture(labelA, labelB) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d2624';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d4f5ee';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#f2fffc';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(labelA, 256, 58);
  ctx.fillStyle = '#73ffd8';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(labelB, 256, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.25, 'rgba(255,210,165,0.45)');
  g.addColorStop(1, 'rgba(255,160,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function makeHazardStripeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b202d';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ff6b4a';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeReflectionStripTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 128, 6, 64, 128, 120);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  return new THREE.CanvasTexture(c);
}

function makeSoftShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.88)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.46)');
  g.addColorStop(0.78, 'rgba(0,0,0,0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const asphaltMaps = makeWetAsphaltMaps();
const facadeSets = [makeFacadeTextures(0), makeFacadeTextures(1), makeFacadeTextures(2)];
const signTexA = makeHighwaySignTexture('SHUTO EXPRESSWAY  ↑', 'NIKAN DISTRICT · C1');
const signTexB = makeHighwaySignTexture('EDENFALL BAY  ↗', 'OUTER LOOP · 24H');
const glowTex = makeGlowSpriteTexture();
const hazardTex = makeHazardStripeTexture();
const reflTex = makeReflectionStripTexture();
const softShadowTex = makeSoftShadowTexture();

export const sharedTime = { value: 0 };
const roadShaderUniforms = {
  sunColor: { value: new THREE.Color(MOODS.dusk.sunColor) },
  neonA: { value: new THREE.Color(MOODS.dusk.neonA) },
  neonB: { value: new THREE.Color(MOODS.dusk.neonB) },
  time: sharedTime,
};

/* ---------- Materials ---------- */
export const mats = {
  road: new THREE.MeshStandardMaterial({
    map: asphaltMaps.map,
    roughnessMap: asphaltMaps.roughMap,
    color: MOODS.dusk.roadTint,
    roughness: MOODS.dusk.roadRoughness,
    metalness: MOODS.dusk.roadMetalness,
    bumpMap: asphaltMaps.roughMap,
    bumpScale: 0.025,
  }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x353947, roughness: 0.82, metalness: 0.1 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.34, metalness: 0.78 }),
  neonA: createNeonMaterial(MOODS.dusk.neonA, sharedTime, 0.22, 2.2),
  neonB: createNeonMaterial(MOODS.dusk.neonB, sharedTime, 0.18, 1.7),
  facades: facadeSets.map(
    (f) =>
      new THREE.MeshStandardMaterial({
        map: f.map,
        emissiveMap: f.emissiveMap,
        emissive: new THREE.Color(MOODS.dusk.facadeEmissive),
        emissiveIntensity: MOODS.dusk.facadeIntensity,
        roughness: 0.38,
        metalness: 0.42,
      })
  ),
  roof: new THREE.MeshStandardMaterial({ color: 0x1d2230, roughness: 0.78, metalness: 0.14 }),
  sidewalk: new THREE.MeshStandardMaterial({ color: 0x181c28, roughness: 0.94, metalness: 0.03 }),
  treeTrunk: new THREE.MeshStandardMaterial({ color: 0x3a2c2b, roughness: 0.92 }),
  treeBloom: new THREE.MeshStandardMaterial({
    color: MOODS.dusk.treeColor,
    emissive: new THREE.Color(MOODS.dusk.treeColor),
    emissiveIntensity: 0.14,
    roughness: 0.75,
  }),
  gold: new THREE.MeshStandardMaterial({
    color: 0xffd15c,
    emissive: 0xff9b21,
    emissiveIntensity: 0.6,
    roughness: 0.18,
    metalness: 0.9,
  }),
  tramBody: new THREE.MeshStandardMaterial({ color: 0xe6ebf5, roughness: 0.22, metalness: 0.55 }),
  tramGlass: new THREE.MeshStandardMaterial({
    color: 0x122238,
    emissive: 0x1f477a,
    emissiveIntensity: 0.38,
    roughness: 0.08,
    metalness: 0.92,
  }),
  barrierBody: new THREE.MeshStandardMaterial({ color: 0x252a38, roughness: 0.48, metalness: 0.48 }),
  lampGlow: new THREE.SpriteMaterial({
    map: glowTex,
    color: MOODS.dusk.neonA,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  hazard: new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.36,
    metalness: 0.35,
    emissive: new THREE.Color(0xff522e),
    emissiveMap: hazardTex,
    emissiveIntensity: 0.56,
  }),
  reflA: new THREE.MeshBasicMaterial({
    map: reflTex,
    color: MOODS.dusk.neonA,
    transparent: true,
    opacity: 0.065,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  reflB: new THREE.MeshBasicMaterial({
    map: reflTex,
    color: MOODS.dusk.neonB,
    transparent: true,
    opacity: 0.065,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  headlightPool: new THREE.MeshBasicMaterial({
    map: reflTex,
    color: 0xffd6b0,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  coinGlow: new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd15c,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
};

// Inject cheap wet-puddle sunset reflection & neon sheen into road PBR material
patchWetRoadMaterial(mats.road, roadShaderUniforms);

// Fullscreen GLSL edge speed streaks (added to scene, gated by quality & speed)
export const speedStreaks = createSpeedStreaks();
scene.add(speedStreaks.mesh);

/* ---------- Shared GLTF + Draco Loader ---------- */
export const sharedDraco = new DRACOLoader();
sharedDraco.setDecoderPath('./vendor/draco/');
export const sharedLoader = new GLTFLoader();
sharedLoader.setDRACOLoader(sharedDraco);

/* ---------- Cached Power-Up Materials ---------- */
export const mysteryBoxMat = new THREE.MeshStandardMaterial({
  color: 0x9b5cff,
  emissive: 0x7d3cff,
  emissiveIntensity: 0.72,
  roughness: 0.22,
  metalness: 0.6,
});
const powerupMatCache = new Map();
export function getPowerupMats(color) {
  if (!powerupMatCache.has(color)) {
    powerupMatCache.set(color, {
      core: new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.78,
        roughness: 0.18,
        metalness: 0.7,
      }),
      ring: new THREE.MeshBasicMaterial({ color }),
    });
  }
  return powerupMatCache.get(color);
}

/* ---------- City Chunks ---------- */
export const chunks = [];
export const treeSlots = [];
export const worldGroup = new THREE.Group();
scene.add(worldGroup);

export const distantGroup = new THREE.Group();
const winBeaconGeo = new THREE.PlaneGeometry(1.1, 0.55);
const winBeaconMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const SKYLINE_LIGHTS = 180;
const skylineWinInst = new THREE.InstancedMesh(winBeaconGeo, winBeaconMat, SKYLINE_LIGHTS);
const _dummy = new THREE.Object3D();
const _wCol = new THREE.Color();
const neonPalette = [0xffb470, 0x48e5ff, 0xff6ea8, 0x80ffd9];
let _wIdx = 0;

for (let i = 0; i < 30; i++) {
  const angle = (i / 30) * Math.PI * 2;
  const radius = 105 + (i % 3) * 18;
  const w = 12 + ((i * 7) % 10);
  const h = 34 + ((i * 19) % 58);
  const d = 12 + ((i * 5) % 9);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.roof);
  const tx = Math.cos(angle) * radius;
  const tz = Math.sin(angle) * radius - 60;
  tower.position.set(tx, h * 0.5 - 6, tz);
  distantGroup.add(tower);

  // Add 6 InstancedMesh glowing skyline window/beacon markers per distant tower (1 draw call total!)
  for (let j = 0; j < 6 && _wIdx < SKYLINE_LIGHTS; j++) {
    const faceX = tx - Math.cos(angle) * (w * 0.54);
    const faceZ = tz - Math.sin(angle) * (d * 0.54);
    _dummy.position.set(
      faceX + (Math.random() - 0.5) * (w * 0.5),
      6 + Math.random() * (h - 10),
      faceZ + (Math.random() - 0.5) * (d * 0.5)
    );
    _dummy.lookAt(0, _dummy.position.y, 0);
    _dummy.scale.set(1.2 + Math.random() * 2.2, 0.8 + Math.random() * 0.9, 1);
    _dummy.updateMatrix();
    skylineWinInst.setMatrixAt(_wIdx, _dummy.matrix);
    _wCol.setHex(neonPalette[(_wIdx + i) % neonPalette.length]);
    skylineWinInst.setColorAt(_wIdx, _wCol);
    _wIdx += 1;
  }
}
skylineWinInst.instanceMatrix.needsUpdate = true;
if (skylineWinInst.instanceColor) skylineWinInst.instanceColor.needsUpdate = true;
distantGroup.add(skylineWinInst);
scene.add(distantGroup);

function buildTree(x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 2.2, 7), mats.treeTrunk);
  trunk.position.y = 1.1;
  g.add(trunk);
  const offsets = [
    [0, 2.9, 0, 1.15],
    [-0.7, 2.55, 0.35, 0.78],
    [0.72, 2.65, -0.3, 0.82],
    [0.1, 3.45, 0.25, 0.74],
  ];
  offsets.forEach(([ox, oy, oz, rad]) => {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), mats.treeBloom);
    puff.position.set(ox, oy, oz);
    puff.scale.set(1.1, 0.76, 1.05);
    g.add(puff);
  });
  g.position.set(x, 0.32, z);
  return g;
}

function buildSkyscraper(side, idx, k) {
  const g = new THREE.Group();
  const w = 7 + ((idx * 3 + k * 5 + (side > 0 ? 2 : 0)) % 7);
  const d = 9 + ((idx * 4 + k * 3) % 8);
  const h = 18 + ((idx * 11 + k * 15 + (side > 0 ? 6 : 0)) % 34);
  const facadeMat = mats.facades[(idx + k + (side > 0 ? 1 : 0)) % mats.facades.length];

  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  main.position.y = h * 0.5;
  g.add(main);

  if (h > 26) {
    const topW = w * 0.72;
    const topD = d * 0.7;
    const topH = 4 + (idx % 5);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(topW, topH, topD), facadeMat);
    crown.position.y = h + topH * 0.5;
    g.add(crown);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 5.5, 6), mats.steel);
    mast.position.set(topW * 0.18, h + topH + 2.75, 0);
    g.add(mast);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), mats.neonA);
    beacon.position.set(topW * 0.18, h + topH + 5.5, 0);
    g.add(beacon);
  }

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.45, d + 0.3), mats.roof);
  parapet.position.y = h + 0.15;
  g.add(parapet);

  if ((idx + k) % 2 === 0) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, h * 0.78, 0.2),
      (idx + (side > 0 ? 1 : 0)) % 2 === 0 ? mats.neonB : mats.neonA
    );
    strip.position.set(side < 0 ? w * 0.5 + 0.08 : -w * 0.5 - 0.08, h * 0.44, d * 0.24);
    g.add(strip);
  }

  if (k === 0 && idx % 2 === 1) {
    const bb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 5.2), side < 0 ? mats.neonB : mats.neonA);
    bb.position.set(side < 0 ? w * 0.5 + 0.16 : -w * 0.5 - 0.16, 7.2, 0);
    g.add(bb);
  }

  return g;
}

function buildChunk(idx) {
  const g = new THREE.Group();
  g.position.z = -idx * CHUNK_LEN;

  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LEN), mats.road);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  g.add(road);

  const detailGroup = new THREE.Group();
  g.add(detailGroup);
  g.userData.detailGroup = detailGroup;

  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, CHUNK_LEN), mats.concrete);
    curb.position.set(side * (ROAD_WIDTH * 0.5 + 0.46), 0.22, 0);
    curb.receiveShadow = true;
    g.add(curb);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, CHUNK_LEN), mats.steel);
    rail.position.set(side * (ROAD_WIDTH * 0.5 + 0.35), 0.92, 0);
    g.add(rail);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, CHUNK_LEN), side < 0 ? mats.neonA : mats.neonB);
    strip.position.set(side * (ROAD_WIDTH * 0.5 + 0.02), 0.44, 0);
    g.add(strip);

    const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(44, CHUNK_LEN), mats.sidewalk);
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(side * (ROAD_WIDTH * 0.5 + 22.9), 0.04, 0);
    g.add(sidewalk);

    const lampZ = -CHUNK_LEN * 0.22;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 6.2, 8), mats.steel);
    pole.position.set(side * (ROAD_WIDTH * 0.5 + 1.05), 3.1, lampZ);
    detailGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.12), mats.steel);
    arm.position.set(side * (ROAD_WIDTH * 0.5 + 0.12), 6.12, lampZ);
    detailGroup.add(arm);

    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.22), side < 0 ? mats.neonA : mats.neonB);
    fixture.position.set(side * (ROAD_WIDTH * 0.5 - 0.55), 6.06, lampZ);
    detailGroup.add(fixture);

    const halo = new THREE.Sprite(mats.lampGlow);
    halo.position.set(side * (ROAD_WIDTH * 0.5 - 0.55), 5.85, lampZ);
    halo.scale.set(4.2, 4.2, 1);
    detailGroup.add(halo);

    const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 12.5), side < 0 ? mats.reflA : mats.reflB);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(side * (ROAD_WIDTH * 0.5 - 1.55), 0.02, lampZ);
    detailGroup.add(pool);

    if (idx % 2 === 0 || side > 0) {
      const slot = buildTree(side * (ROAD_WIDTH * 0.5 + 3.2), CHUNK_LEN * 0.18);
      detailGroup.add(slot);
      treeSlots.push(slot);
    }

    for (let k = 0; k < 2; k++) {
      const b = buildSkyscraper(side, idx, k);
      const xOff = ROAD_WIDTH * 0.5 + 8.5 + k * 11.2;
      const zOff = (k - 0.5) * (CHUNK_LEN * 0.48);
      b.position.set(side * xOff, 0, zOff);
      g.add(b);
    }
  }

  if (idx % 2 === 0) {
    const gantry = new THREE.Group();
    gantry.position.z = -CHUNK_LEN * 0.5;
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 8.1, 0.52), mats.steel);
      leg.position.set(side * (ROAD_WIDTH * 0.5 + 1.2), 4.05, 0);
      gantry.add(leg);
    }
    const trussTop = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.0, 0.46, 0.58), mats.steel);
    trussTop.position.set(0, 7.9, 0);
    gantry.add(trussTop);

    const signMat = new THREE.MeshBasicMaterial({ map: idx % 4 === 0 ? signTexA : signTexB });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.65), signMat);
    sign.position.set(0, 7.85, 0.32);
    gantry.add(sign);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 1.4, 0.08, 0.12),
      idx % 4 === 0 ? mats.neonB : mats.neonA
    );
    strip.position.set(0, 7.56, 0.3);
    gantry.add(strip);
    g.add(gantry);
    g.userData.gantry = gantry;
  }

  worldGroup.add(g);
  return g;
}

for (let i = 0; i < CHUNK_COUNT; i++) chunks.push(buildChunk(i));

/* ---------- Ambient Sky-Traffic Light Trails ---------- */
export const skyTrails = [];
for (let i = 0; i < 16; i++) {
  const isCyan = i % 2 === 0;
  const trail = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.14, 7 + Math.random() * 8),
    isCyan ? mats.neonB : mats.neonA
  );
  const side = Math.random() > 0.5 ? 1 : -1;
  trail.position.set(side * (12 + Math.random() * 24), 11 + Math.random() * 22, -Math.random() * 180);
  trail.userData = { spd: (18 + Math.random() * 26) * (Math.random() > 0.4 ? 1 : -1) };
  scene.add(trail);
  skyTrails.push(trail);
}

/* ---------- Finish Gate Arch ---------- */
export const finishArch = new THREE.Group();
for (const side of [-1, 1]) {
  const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.2, 0.65), mats.gold);
  col.position.set(side * (ROAD_WIDTH * 0.5 - 0.1), 3.1, 0);
  finishArch.add(col);
}
const archBeam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.0, 0.9, 0.7), mats.gold);
archBeam.position.set(0, 6.1, 0);
finishArch.add(archBeam);
const finishLine = new THREE.Mesh(
  new THREE.PlaneGeometry(ROAD_WIDTH, 1.4),
  new THREE.MeshBasicMaterial({ color: 0xffd15c, transparent: true, opacity: 0.75 })
);
finishLine.rotation.x = -Math.PI / 2;
finishLine.position.y = 0.04;
finishArch.add(finishLine);
finishArch.visible = false;
scene.add(finishArch);

/* ---------- Particles ---------- */
function createParticleLayer(count, size, color, spreadX, spreadY, spreadZ, opacity) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spreadX;
    pos[i * 3 + 1] = Math.random() * spreadY;
    pos[i * 3 + 2] = -Math.random() * spreadZ + 12;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  return { pts, mat, spreadX, spreadY, spreadZ };
}
export const rainLayer = createParticleLayer(340, 0.12, 0xc2ecff, 34, 18, 92, MOODS.dusk.rainOpacity);
export const petalLayer = createParticleLayer(130, 0.24, 0xffc6d6, 38, 15, 88, MOODS.dusk.petalOpacity);

/* ---------- Unified Pool-Based GPU ParticleSystem (1 Draw Call!) ---------- */
export const particles = new ParticleSystem(scene);
export function spawnBurst(pos, color, count = 8, speed = 6.5, shape = 0) {
  particles.burst(pos, color, count, speed, shape);
}

/* ---------- Player, Hoverboard, Jetpack, Buddy, Ghost & Chaser Roots ---------- */
export const playerRoot = new THREE.Group();
scene.add(playerRoot);
export const characterAnchor = new THREE.Group();
characterAnchor.rotation.order = 'YXZ'; // Clean yaw (facing) -> pitch (Superman/Slide) -> roll (carve)
playerRoot.add(characterAnchor);

export const shadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(1.75, 1.75),
  new THREE.MeshBasicMaterial({
    map: softShadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  })
);
shadowMesh.rotation.x = -Math.PI / 2;
shadowMesh.position.y = 0.025;
scene.add(shadowMesh);

export const hoverboardGroup = new THREE.Group();
const deckMat = new THREE.MeshStandardMaterial({ color: 0x202738, roughness: 0.28, metalness: 0.72 });
const deckGlowMat = new THREE.MeshBasicMaterial({ color: 0x48e5ff });
const deck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 2.12), deckMat);
deck.position.y = 0.14;
hoverboardGroup.add(deck);
const deckGlow = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.045, 2.18), deckGlowMat);
deckGlow.position.y = 0.1;
hoverboardGroup.add(deckGlow);
const deckNose = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.36), deckGlowMat);
deckNose.position.set(0, 0.18, -1.1);
deckNose.rotation.x = 0.22;
hoverboardGroup.add(deckNose);
hoverboardGroup.visible = false;
playerRoot.add(hoverboardGroup);

export function applyEquippedBoardStyle() {
  const b = getActiveBoard();
  deckMat.color.setHex(b.deckColor);
  deckGlowMat.color.setHex(b.glowColor);
}
applyEquippedBoardStyle();

export const jetpackGroup = new THREE.Group();
const jpBodyMat = new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.3, metalness: 0.8 });
const jpGlowMat = new THREE.MeshBasicMaterial({ color: 0xffa838, transparent: true, opacity: 0.9 });
export const jetpackFlames = [];
for (const sx of [-0.18, 0.18]) {
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.62, 12), jpBodyMat);
  tank.position.set(sx, 1.08, 0.28);
  jetpackGroup.add(tank);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.16, 10), mats.steel);
  nozzle.position.set(sx, 0.72, 0.28);
  jetpackGroup.add(nozzle);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 8), jpGlowMat);
  flame.rotation.x = Math.PI;
  flame.position.set(sx, 0.38, 0.28);
  jetpackGroup.add(flame);
  jetpackFlames.push(flame);
}
const jpBridge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.12), mats.neonB);
jpBridge.position.set(0, 1.12, 0.24);
jetpackGroup.add(jpBridge);
jetpackGroup.visible = false;
playerRoot.add(jetpackGroup);

export const buddyGroup = new THREE.Group();
const buddyHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), mats.gold);
buddyGroup.add(buddyHead);
for (const s of [-1, 1]) {
  const bEar = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mats.gold);
  bEar.position.set(s * 0.14, 0.14, 0);
  buddyGroup.add(bEar);
}
export const buddyHalo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 16), mats.neonB);
buddyHalo.rotation.x = Math.PI / 2;
buddyGroup.add(buddyHalo);
buddyGroup.position.set(0.88, 2.05, 0.15);
buddyGroup.scale.setScalar(0.68);
playerRoot.add(buddyGroup);

export const chaserRoot = new THREE.Group();
chaserRoot.position.set(0, 0, 12);
chaserRoot.visible = false;
scene.add(chaserRoot);

export const chaserAnchor = new THREE.Group();
chaserRoot.add(chaserAnchor);

const chaserShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(2.1, 2.1),
  new THREE.MeshBasicMaterial({
    map: softShadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  })
);
chaserShadow.rotation.x = -Math.PI / 2;
chaserShadow.position.y = 0.025;
chaserRoot.add(chaserShadow);

const chaserGlowLight = new THREE.PointLight(0xff3355, 2.6, 10, 1.5);
chaserGlowLight.position.set(0, 1.6, 0.6);
chaserRoot.add(chaserGlowLight);

export const ghostGroup = new THREE.Group();
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x48e5ff, transparent: true, opacity: 0.34, depthWrite: false });
export const ghostBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.85, 6, 10), ghostMat);
ghostBody.position.y = 0.78;
ghostGroup.add(ghostBody);
export const ghostHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), ghostMat);
ghostHead.position.y = 1.48;
ghostGroup.add(ghostHead);
const ghostRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.5, 0.04, 6, 20),
  new THREE.MeshBasicMaterial({ color: 0x48e5ff, transparent: true, opacity: 0.55 })
);
ghostRing.rotation.x = Math.PI / 2;
ghostRing.position.y = 0.06;
ghostGroup.add(ghostRing);
ghostGroup.visible = false;
scene.add(ghostGroup);

/* ---------- Dynamic Mood Interpolation ---------- */
const cTmp = new THREE.Color();
export function lerpColor(target, hex, a) {
  cTmp.setHex(hex);
  target.lerp(cTmp, a);
}

export function resolveTargetMood() {
  if (rt.runMode === 'stage' && rt.state === 'playing') return MOODS[rt.currentLevel.mood];
  if (save.moodMode !== 'auto') return MOODS[save.moodMode];
  if (rt.state === 'menu') return MOODS[rt.currentLevel.mood];
  return MOODS[MOOD_ORDER[Math.floor(rt.distance / 260) % MOOD_ORDER.length]];
}

export function updateMood(dt, onZoneChange) {
  const target = resolveTargetMood();
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  const a = Math.max(0, Math.min(1, 1 - Math.exp(-safeDt * 1.4)));
  lerpColor(skyMat.uniforms.uTop.value, target.skyTop, a);
  lerpColor(skyMat.uniforms.uMid.value, target.skyMid, a);
  lerpColor(skyMat.uniforms.uHorizon.value, target.skyHorizon, a);
  lerpColor(skyMat.uniforms.uSunColor.value, target.sunColor, a);
  skyMat.uniforms.uTime.value += dt;
  lerpColor(scene.fog.color, target.fogColor, a);
  const fogMult = rt.state === 'playing' && rt.dailyModifier ? rt.dailyModifier.fogMult || 1 : 1;
  scene.fog.density += (target.fogDensity * fogMult - scene.fog.density) * a;
  if (rt.envWavePulse > 0) {
    rt.envWavePulse = Math.max(0, rt.envWavePulse - safeDt * 0.45);
  }
  const waveBoost = rt.envWavePulse * 0.42;
  lerpColor(sunLight.color, target.sunColor, a);
  sunLight.intensity += (target.sunIntensity - sunLight.intensity) * a;
  lerpColor(hemiLight.color, target.hemiSky, a);
  lerpColor(hemiLight.groundColor, target.hemiGround, a);
  hemiLight.intensity += (target.hemiIntensity - hemiLight.intensity) * a;
  lerpColor(rimLight.color, target.rimColor, a);
  rimLight.intensity += (target.rimIntensity - rimLight.intensity) * a;
  lerpColor(mats.road.color, target.roadTint, a);
  mats.road.roughness += (target.roadRoughness - mats.road.roughness) * a;
  mats.road.metalness += (target.roadMetalness - mats.road.metalness) * a;
  lerpColor(mats.neonA.uniforms.uColor.value, target.neonA, a);
  lerpColor(mats.neonB.uniforms.uColor.value, target.neonB, a);
  lerpColor(roadShaderUniforms.sunColor.value, target.sunColor, a);
  lerpColor(roadShaderUniforms.neonA.value, target.neonA, a);
  lerpColor(roadShaderUniforms.neonB.value, target.neonB, a);
  lerpColor(speedStreaks.mat.uniforms.uColorA.value, target.neonB, a);
  lerpColor(speedStreaks.mat.uniforms.uColorB.value, target.neonA, a);
  sharedTime.value += dt;
  lerpColor(mats.reflA.color, target.neonA, a);
  lerpColor(mats.reflB.color, target.neonB, a);
  lerpColor(mats.treeBloom.color, target.treeColor, a);
  lerpColor(mats.treeBloom.emissive, target.treeColor, a);
  lerpColor(mats.lampGlow.color, target.neonA, a);
  mats.facades.forEach((fm) => {
    lerpColor(fm.emissive, target.facadeEmissive, a);
    fm.emissiveIntensity += (target.facadeIntensity - fm.emissiveIntensity) * a;
  });
  rainLayer.mat.opacity += (Math.min(0.95, target.rainOpacity + waveBoost) - rainLayer.mat.opacity) * a;
  petalLayer.mat.opacity += (Math.min(1.0, target.petalOpacity + waveBoost * 0.5) - petalLayer.mat.opacity) * a;

  if (rt.lastZone !== target.name) {
    rt.lastZone = target.name;
    if (onZoneChange) onZoneChange(target.name, '#' + target.neonA.toString(16).padStart(6, '0'));
  }
}

/* ---------- Mobile Perf: Simple LOD, Manual Frustum Culling & DRS ---------- */
const _projScreenMatrix = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _cullSphere = new THREE.Sphere();

export function applyChunkLOD(isOrbitMode) {
  for (const ch of chunks) {
    const z = ch.position.z;
    if (isOrbitMode) {
      ch.visible = true;
      if (ch.userData.detailGroup) ch.userData.detailGroup.visible = Math.abs(z) < 120;
    } else {
      ch.visible = z < 45 && z > -210;
      if (ch.userData.detailGroup) ch.userData.detailGroup.visible = z > -125 && z < 32;
    }
  }
}

export function prepareFrustum() {
  camera.updateMatrixWorld();
  _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_projScreenMatrix);
}

export function cullEntities(list) {
  for (let i = 0; i < list.length; i++) {
    const obj = list[i];
    const z = obj.position.z;
    if (z < -120 || z > 16) {
      obj.visible = false;
      continue;
    }
    const r = obj.userData.cullRadius || 2.5;
    _cullSphere.center.copy(obj.position);
    _cullSphere.center.y += Math.min(1.5, r * 0.35);
    _cullSphere.radius = r;
    obj.visible = _frustum.intersectsSphere(_cullSphere);
  }
}

let activeMaxPixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
const MIN_PIXEL_RATIO = 0.75;
export let activeGraphicsPreset = 'high';
export function resolveGraphicsPreset(mode = save.graphicsQuality || 'auto') {
  if (mode === 'high' || mode === 'medium' || mode === 'low') return mode;
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
  return isMobile ? 'medium' : 'high';
}

export function applyGraphicsQuality(mode = save.graphicsQuality || 'auto') {
  const preset = resolveGraphicsPreset(mode);
  activeGraphicsPreset = preset;
  if (preset === 'high') {
    activeMaxPixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    sunLight.castShadow = true;
    particles.setQualityScale(1.0);
    renderer.toneMappingExposure = 0.92;
  } else if (preset === 'medium') {
    activeMaxPixelRatio = Math.min(window.devicePixelRatio || 1, 1.25);
    sunLight.castShadow = true;
    particles.setQualityScale(0.7);
    renderer.toneMappingExposure = 0.92;
  } else {
    activeMaxPixelRatio = 1.0;
    sunLight.castShadow = false;
    particles.setQualityScale(0.4);
    speedStreaks.mesh.visible = false;
    renderer.toneMappingExposure = 0.92;
  }
  rt.drsPixelRatio = activeMaxPixelRatio;
  renderer.setPixelRatio(rt.drsPixelRatio);
  particles.setPixelRatio(rt.drsPixelRatio);
  postfx.setPreset(preset);
  return preset;
}

rt.drsPixelRatio = activeMaxPixelRatio;
let _drsFrames = 0;
let _drsAccum = 0;
let _drsLowStreak = 0;
let _drsHighStreak = 0;

export function updateDynamicResolution(dt) {
  if (dt <= 0 || dt >= 0.049) return; // skip background-tab stalls
  _drsFrames += 1;
  _drsAccum += dt;
  if (_drsAccum < 0.75) return;

  const fps = _drsFrames / _drsAccum;
  rt.avgFps = Math.round(fps);
  _drsFrames = 0;
  _drsAccum = 0;

  if (fps < 48) {
    _drsLowStreak += 1;
    _drsHighStreak = 0;
    if (_drsLowStreak >= 2 && rt.drsPixelRatio > MIN_PIXEL_RATIO) {
      rt.drsPixelRatio = Math.max(MIN_PIXEL_RATIO, Number((rt.drsPixelRatio - 0.15).toFixed(2)));
      renderer.setPixelRatio(rt.drsPixelRatio);
      particles.setPixelRatio(rt.drsPixelRatio);
      postfx.setSize(window.innerWidth, window.innerHeight);
      _drsLowStreak = 0;
    }
    if (fps < 36 && sunLight.castShadow) {
      sunLight.castShadow = false;
    }
  } else if (fps > 56) {
    _drsHighStreak += 1;
    _drsLowStreak = 0;
    if (_drsHighStreak >= 4) {
      if (!sunLight.castShadow && activeGraphicsPreset !== 'low') {
        sunLight.castShadow = true;
      } else if (rt.drsPixelRatio < activeMaxPixelRatio) {
        rt.drsPixelRatio = Math.min(activeMaxPixelRatio, Number((rt.drsPixelRatio + 0.1).toFixed(2)));
        renderer.setPixelRatio(rt.drsPixelRatio);
        particles.setPixelRatio(rt.drsPixelRatio);
        postfx.setSize(window.innerWidth, window.innerHeight);
      }
      _drsHighStreak = 0;
    }
  } else {
    _drsLowStreak = 0;
    _drsHighStreak = 0;
  }
}
