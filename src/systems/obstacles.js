/* =========================================================================
   NIKAN RUN — Pooled Obstacles, Blender/Synty Templates & Pattern Spawner
   ========================================================================= */

import * as THREE from 'three';
import { LANES } from '../core/constants.js';
import { scene, mats, sharedLoader, treeSlots } from '../world/scene.js';
import { rt } from '../core/state.js';
import { buildPatternPlan } from './spawn.js';

export const obstacles = [];

const obstaclePools = {
  low: [],
  high: [],
  tram: [],
  jeep: [],
  ramp: [],
  swing: [],
  pit: [],
  chain: [],
  crumb: [],
};

let propTramTemplate = null;
let propBarrierTemplate = null;
let propTeddyTemplate = null;
let propJeepTemplate = null;
let propTreeTemplate = null;
let teddyTemplateVersion = 0;

export function getPropTeddyTemplate() {
  return propTeddyTemplate;
}

export function getTeddyTemplateVersion() {
  return teddyTemplateVersion;
}

function flushPool(poolKey) {
  const pool = obstaclePools[poolKey];
  if (!pool) return;
  for (const obj of pool) {
    scene.remove(obj);
  }
  pool.length = 0;
}

export function loadProps() {
  sharedLoader.load('./assets/prop_tram.glb', (gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    model.position.y -= box.min.y;
    propTramTemplate = model;
    flushPool('tram');
  });

  sharedLoader.load('./assets/prop_barrier.glb', (gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    model.position.y -= box.min.y;
    propBarrierTemplate = model;
    flushPool('low');
  });

  sharedLoader.load('./assets/prop_teddy_coin.glb', (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    box.getCenter(center);
    model.position.sub(center);
    propTeddyTemplate = model;
    teddyTemplateVersion += 1;
  });

  sharedLoader.load('./assets/prop_jeep.glb', (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetH = 2.05;
    model.scale.setScalar(size.y > 0.001 ? targetH / size.y : 1);
    model.updateMatrixWorld(true);
    const g = new THREE.Box3().setFromObject(model);
    const c = new THREE.Vector3();
    g.getCenter(c);
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= g.min.y;
    propJeepTemplate = model;
    flushPool('jeep');
  });

  sharedLoader.load('./assets/prop_tree.glb', (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetH = 6.2;
    model.scale.setScalar(size.y > 0.001 ? targetH / size.y : 1);
    model.updateMatrixWorld(true);
    const g = new THREE.Box3().setFromObject(model);
    const c = new THREE.Vector3();
    g.getCenter(c);
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= g.min.y;
    propTreeTemplate = model;
    treeSlots.forEach((slot) => {
      slot.clear();
      slot.position.y = 0.04;
      const t = propTreeTemplate.clone(true);
      t.rotation.y = Math.random() * Math.PI * 2;
      slot.add(t);
    });
  });
}

function buildLowBarrierMesh() {
  const g = new THREE.Group();
  if (propBarrierTemplate) {
    g.add(propBarrierTemplate.clone(true));
    for (const sx of [-0.88, 0.88]) {
      const halo = new THREE.Sprite(mats.lampGlow);
      halo.position.set(sx, 0.98, 0);
      halo.scale.set(0.95, 0.95, 1);
      g.add(halo);
    }
    g.userData = { type: 'low', poolKey: 'low', halfW: 0.98, height: 0.98, halfD: 0.28, cullRadius: 1.8 };
    return g;
  }
  for (const sx of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 0.56), mats.steel);
    leg.position.set(sx, 0.46, 0);
    leg.castShadow = true;
    g.add(leg);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mats.neonA);
    beacon.position.set(sx, 1.0, 0);
    g.add(beacon);
    const halo = new THREE.Sprite(mats.lampGlow);
    halo.position.set(sx, 1.0, 0);
    halo.scale.set(0.9, 0.9, 1);
    g.add(halo);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.48, 0.18), mats.hazard);
  board.position.y = 0.68;
  board.castShadow = true;
  g.add(board);
  const lowBar = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.14), mats.steel);
  lowBar.position.y = 0.28;
  g.add(lowBar);
  g.userData = { type: 'low', poolKey: 'low', halfW: 0.98, height: 0.98, halfD: 0.28, cullRadius: 1.8 };
  return g;
}

function buildOverheadGateMesh() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.9, 0.28), mats.steel);
    leg.position.set(s * 1.06, 1.45, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.32, 1.06, 0.36), mats.hazard);
  panel.position.y = 2.1;
  panel.castShadow = true;
  g.add(panel);
  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.1, 0.42), mats.steel);
  trimTop.position.y = 2.64;
  g.add(trimTop);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.12, 0.42), mats.neonB);
  glow.position.y = 1.54;
  g.add(glow);
  g.userData = { type: 'high', poolKey: 'high', halfW: 1.02, minY: 1.46, maxY: 2.75, halfD: 0.28, cullRadius: 2.4 };
  return g;
}

function buildJeepMesh() {
  const g = new THREE.Group();
  g.add(propJeepTemplate.clone(true));
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), mats.headlightPool);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.03, 4.4);
  g.add(beam);
  g.userData = { type: 'tram', poolKey: 'jeep', halfW: 1.04, height: 2.08, halfD: 2.35, cullRadius: 4.5 };
  return g;
}

function buildCyberTramMesh() {
  const g = new THREE.Group();
  if (propTramTemplate) {
    g.add(propTramTemplate.clone(true));
    const len = 8.8;
    for (const sx of [-0.66, 0.66]) {
      const halo = new THREE.Sprite(mats.lampGlow);
      halo.position.set(sx, 0.82, len * 0.5 + 0.52);
      halo.scale.set(1.9, 1.9, 1);
      g.add(halo);
    }
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 6.2), mats.headlightPool);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.03, len * 0.5 + 3.2);
    g.add(beam);
    g.userData = { type: 'tram', poolKey: 'tram', halfW: 1.06, height: 2.68, halfD: len * 0.5 + 0.15, cullRadius: 6.2 };
    return g;
  }
  const len = 8.8;
  const h = 2.55;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.34, len - 0.3), mats.steel);
  chassis.position.y = 0.24;
  g.add(chassis);
  for (const wz of [-3.2, -1.8, 1.8, 3.2]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.12, 10), mats.roof);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.24, wz);
    g.add(wheel);
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.18, h - 0.32, len), mats.tramBody);
  body.position.y = h * 0.5 + 0.18;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.28, 0.65), mats.tramBody);
  nose.position.set(0, 0.96, len * 0.5 + 0.18);
  nose.rotation.x = -0.18;
  g.add(nose);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.82, len - 0.4), mats.tramGlass);
  cabin.position.y = h * 0.68;
  g.add(cabin);
  for (const az of [-2.0, 1.8]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.24, 1.4), mats.steel);
    ac.position.set(0, h + 0.16, az);
    g.add(ac);
  }
  const roofStrip = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.07, len - 0.6), mats.neonB);
  roofStrip.position.y = h + 0.09;
  g.add(roofStrip);
  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.12, len - 0.2), mats.neonA);
  sideStripe.position.y = 1.02;
  g.add(sideStripe);
  for (const sx of [-0.68, 0.68]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.1), mats.neonA);
    light.position.set(sx, 0.84, len * 0.5 + 0.48);
    g.add(light);
    const halo = new THREE.Sprite(mats.lampGlow);
    halo.position.set(sx, 0.84, len * 0.5 + 0.55);
    halo.scale.set(1.8, 1.8, 1);
    g.add(halo);
  }
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 6.2), mats.headlightPool);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.03, len * 0.5 + 3.2);
  g.add(beam);

  g.userData = {
    type: 'tram',
    poolKey: 'tram',
    halfW: 1.06,
    height: h + 0.14,
    halfD: len * 0.5 + 0.15,
    cullRadius: 6.2,
  };
  return g;
}

function buildRampTramMesh() {
  const g = new THREE.Group();
  const len = 7.4;
  const h = 2.4;
  const rampStartZ = 5.8;
  const rampEndZ = 1.2;
  const bodyEndZ = -6.2;

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.14, h, len), mats.tramBody);
  body.position.set(0, h * 0.5, -2.5);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, len - 0.5), mats.tramGlass);
  cabin.position.set(0, h * 0.68, -2.5);
  g.add(cabin);
  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.08, len), mats.steel);
  roofDeck.position.set(0, h + 0.04, -2.5);
  g.add(roofDeck);
  for (const sx of [-0.94, 0.94]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len - 0.2), mats.neonB);
    rail.position.set(sx, h + 0.09, -2.5);
    g.add(rail);
  }

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(rampStartZ - rampEndZ, 0);
  shape.lineTo(rampStartZ - rampEndZ, h);
  shape.closePath();
  const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.08, bevelEnabled: false });
  wedgeGeo.translate(0, 0, -1.04);
  wedgeGeo.rotateY(Math.PI / 2);
  wedgeGeo.translate(0, 0, rampStartZ);
  const wedge = new THREE.Mesh(wedgeGeo, mats.steel);
  wedge.castShadow = true;
  wedge.receiveShadow = true;
  g.add(wedge);

  const slopeLen = Math.hypot(rampStartZ - rampEndZ, h);
  const slopeAng = Math.atan2(h, rampStartZ - rampEndZ);
  for (const sx of [-0.96, 0.96]) {
    const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, slopeLen), mats.neonA);
    sRail.position.set(sx, h * 0.5 + 0.04, (rampStartZ + rampEndZ) * 0.5);
    sRail.rotation.x = slopeAng;
    g.add(sRail);
  }
  const chev = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, slopeLen - 0.35), mats.hazard);
  chev.position.set(0, h * 0.5 + 0.025, (rampStartZ + rampEndZ) * 0.5);
  chev.rotation.x = slopeAng;
  g.add(chev);

  g.userData = {
    type: 'ramp',
    poolKey: 'ramp',
    halfW: 1.04,
    height: h,
    halfD: 6.2,
    rampStartZ,
    rampEndZ,
    bodyEndZ,
    cullRadius: 7.4,
  };
  return g;
}

/* ---------- Phase 2 Procedural Hazards (Zero New GLB Assets!) ---------- */

function buildSwingArmMesh() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.75, 10), mats.steel);
  base.position.set(-1.12, 1.37, 0);
  g.add(base);
  const pivot = new THREE.Group();
  pivot.position.set(-1.12, 1.28, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.34, 0.26), mats.hazard);
  arm.position.set(1.14, 0, 0);
  pivot.add(arm);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.08, 0.3), mats.neonA);
  strip.position.set(1.14, -0.17, 0);
  pivot.add(strip);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mats.neonA);
  tip.position.set(2.28, 0, 0);
  pivot.add(tip);
  g.add(pivot);
  g.userData = {
    type: 'swing',
    poolKey: 'swing',
    pivot,
    phase: Math.random() * Math.PI * 2,
    halfW: 1.02,
    minY: 1.06,
    maxY: 1.62,
    halfD: 0.3,
    cullRadius: 2.8,
  };
  return g;
}

function buildElectricPitMesh() {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.08, 3.2), mats.steel);
  frame.position.y = 0.02;
  g.add(frame);
  const core = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 2.82), mats.neonB);
  core.rotation.x = -Math.PI / 2;
  core.position.y = 0.065;
  g.add(core);
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.05, 0.09), mats.hazard);
    bar.position.set(0, 0.075, i * 0.56);
    g.add(bar);
  }
  const glow = new THREE.Sprite(mats.lampGlow);
  glow.position.set(0, 0.36, 0);
  glow.scale.set(2.6, 1.4, 1);
  g.add(glow);
  g.userData = {
    type: 'pit',
    poolKey: 'pit',
    halfW: 0.96,
    height: 0.72,
    halfD: 1.45,
    cullRadius: 2.6,
  };
  return g;
}

function buildTramChainMesh() {
  const g = new THREE.Group();
  const offsets = [-4.9, 4.9];
  for (const oz of offsets) {
    const car = buildCyberTramMesh();
    car.position.set(0, 0, oz);
    g.add(car);
  }
  const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 1.8), mats.neonB);
  coupler.position.set(0, 0.9, 0);
  g.add(coupler);
  g.userData = {
    type: 'tram',
    poolKey: 'chain',
    halfW: 1.06,
    height: 2.68,
    halfD: 9.45,
    cullRadius: 10.6,
  };
  return g;
}

function buildCrumbDeckMesh() {
  const g = new THREE.Group();
  const h = 1.65;
  const rampStartZ = 5.4;
  const rampEndZ = 1.6;
  const bodyEndZ = -6.8;

  const rampSlope = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.14, 4.15), mats.steel);
  rampSlope.position.set(0, h * 0.5, (rampStartZ + rampEndZ) * 0.5);
  rampSlope.rotation.x = Math.atan2(h, rampStartZ - rampEndZ);
  g.add(rampSlope);

  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, h, -2.6);
  const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.16, 8.4), mats.neonB);
  deckGroup.add(deckSlab);
  for (const sx of [-0.98, 0.98]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 8.4), mats.hazard);
    rail.position.set(sx, 0.11, 0);
    deckGroup.add(rail);
  }
  g.add(deckGroup);

  g.userData = {
    type: 'crumb',
    poolKey: 'crumb',
    deckGroup,
    halfW: 1.02,
    height: h,
    halfD: 6.4,
    rampStartZ,
    rampEndZ,
    bodyEndZ,
    stepped: false,
    crumbling: false,
    crumbleTime: 0,
    cullRadius: 7.8,
  };
  return g;
}

function acquireObstacle(poolKey, builder) {
  const pool = obstaclePools[poolKey];
  let obj = pool.pop();
  if (!obj) {
    obj = builder();
    scene.add(obj);
  }
  obj.visible = true;
  obj.userData.oncomingSpeed = 0;
  obj.userData.nearMissed = false;
  return obj;
}

export function releaseObstacle(obj) {
  obj.visible = false;
  obj.userData.oncomingSpeed = 0;
  obj.userData.nearMissed = false;
  obj.userData.heroPair = false;
  obj.userData.heroTriggered = false;
  if (obj.userData.pivot) obj.userData.pivot.rotation.y = 0;
  if (obj.userData.deckGroup) {
    obj.userData.deckGroup.position.y = obj.userData.height;
    obj.userData.deckGroup.rotation.set(0, 0, 0);
    obj.userData.stepped = false;
    obj.userData.crumbling = false;
    obj.userData.crumbleTime = 0;
  }
  const key = obj.userData.poolKey;
  if (key && obstaclePools[key]) {
    obstaclePools[key].push(obj);
  } else {
    scene.remove(obj);
  }
}

export function makeSwingArm() {
  return acquireObstacle('swing', buildSwingArmMesh);
}

export function makeElectricPit() {
  return acquireObstacle('pit', buildElectricPitMesh);
}

export function makeTramChain() {
  return acquireObstacle('chain', buildTramChainMesh);
}

export function makeCrumbDeck() {
  return acquireObstacle('crumb', buildCrumbDeckMesh);
}

export function updateDynamicObstacles(dt, now, playerX, onCrumble) {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    const d = o.userData;
    if (d.type === 'swing' && d.pivot) {
      // Clear readable horizontal gate sweep — opens briefly, closes with glowing tip
      d.pivot.rotation.y = Math.sin(now * 0.0022 + d.phase) * 0.62;
    } else if (d.type === 'crumb' && d.deckGroup) {
      const localZ = -o.position.z;
      if (Math.abs(playerX - o.position.x) < d.halfW + 0.35 && localZ <= d.rampEndZ && localZ >= d.bodyEndZ) {
        d.stepped = true;
      }
      if (d.stepped && localZ < d.bodyEndZ - 0.2 && !d.crumbling) {
        d.crumbling = true;
        if (onCrumble) onCrumble(o.position);
      }
      if (d.crumbling) {
        d.crumbleTime += dt;
        d.deckGroup.position.y = d.height - d.crumbleTime * d.crumbleTime * 11.5;
        d.deckGroup.rotation.x = d.crumbleTime * 0.7;
        d.deckGroup.rotation.z = Math.sin(d.crumbleTime * 28) * 0.14;
      }
    }
  }
}

export function makeLowBarrier() {
  return acquireObstacle('low', buildLowBarrierMesh);
}

export function makeOverheadGate() {
  return acquireObstacle('high', buildOverheadGateMesh);
}

export function makeCyberTram() {
  if (propJeepTemplate && Math.random() < 0.3) {
    return acquireObstacle('jeep', buildJeepMesh);
  }
  return acquireObstacle('tram', buildCyberTramMesh);
}

export function makeRampTram() {
  return acquireObstacle('ramp', buildRampTramMesh);
}

export function spawnPattern(z, { spawnCoinLine, spawnPowerup }) {
  const plan = buildPatternPlan({
    z,
    level: rt.currentLevel,
    runMode: rt.runMode,
    distance: rt.distance + Math.max(0, -z),
    targetDistance: rt.currentLevel.targetDistance,
    modifier: rt.dailyModifier || null,
  });

  for (const item of plan.obstacles) {
    let obj = null;
    if (item.kind === 'low') obj = makeLowBarrier();
    else if (item.kind === 'pit') obj = makeElectricPit();
    else if (item.kind === 'high') obj = makeOverheadGate();
    else if (item.kind === 'swing') obj = makeSwingArm();
    else if (item.kind === 'tram') obj = makeCyberTram();
    else if (item.kind === 'chain') obj = makeTramChain();
    else if (item.kind === 'ramp') obj = makeRampTram();
    else if (item.kind === 'crumb') obj = makeCrumbDeck();
    if (!obj) continue;
    obj.position.set(LANES[item.lane], 0, item.z);
    obj.userData.oncomingSpeed = item.oncomingSpeed || 0;
    obj.userData.heroPair = !!item.heroPair;
    obstacles.push(obj);
  }
  for (const c of plan.coins) {
    spawnCoinLine(c.lane, c.startZ, c.count, c.spacing, c.arc, c.baseY);
  }
  for (const p of plan.powerups) {
    spawnPowerup(p.lane, p.z);
  }
  return plan.advanceZ;
}

export function clearObstacles() {
  for (let i = obstacles.length - 1; i >= 0; i--) {
    releaseObstacle(obstacles[i]);
  }
  obstacles.length = 0;
}
