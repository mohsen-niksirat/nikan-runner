/* =========================================================================
   NIKAN RUN — Pooled Obstacles, Blender/Synty Templates & Pattern Spawner
   ========================================================================= */

import * as THREE from 'three';
import { LANES } from '../core/constants.js';
import { scene, mats, sharedLoader, treeSlots } from '../world/scene.js';
import { rt } from '../core/state.js';

export const obstacles = [];

const obstaclePools = {
  low: [],
  high: [],
  tram: [],
  jeep: [],
  ramp: [],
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
  const key = obj.userData.poolKey;
  if (key && obstaclePools[key]) {
    obstaclePools[key].push(obj);
  } else {
    scene.remove(obj);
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
  const r = Math.random();
  const lanes = [0, 1, 2];
  const freeLane = Math.floor(Math.random() * 3);

  if (r < 0.28) {
    lanes.forEach((l) => {
      if (l === freeLane) spawnCoinLine(l, z + 3, 5, 2.0, false);
      else {
        const b = makeLowBarrier();
        b.position.set(LANES[l], 0, z);
        obstacles.push(b);
        if (Math.random() > 0.35) spawnCoinLine(l, z, 5, 2.0, true, 0.95);
      }
    });
    return 21;
  }
  if (r < 0.52) {
    lanes.forEach((l) => {
      if (l === freeLane) spawnCoinLine(l, z + 2, 4, 2.1, false, 0.65);
      else {
        const gate = makeOverheadGate();
        gate.position.set(LANES[l], 0, z);
        obstacles.push(gate);
        spawnCoinLine(l, z + 2, 3, 2.1, false, 0.6);
      }
    });
    return 20;
  }
  if (r < 0.76) {
    const blockedCount = Math.random() > 0.48 ? 2 : 1;
    const shuffled = [...lanes].sort(() => Math.random() - 0.5);
    const allowMoving = rt.runMode === 'endless' || rt.currentLevel.id >= 2;
    for (let i = 0; i < blockedCount; i++) {
      const tram = makeCyberTram();
      tram.position.set(LANES[shuffled[i]], 0, z);
      if (allowMoving && i === 0 && Math.random() > 0.58) {
        tram.userData.oncomingSpeed = 5.5 + Math.random() * 3.0;
        tram.position.z = z - 10;
      }
      obstacles.push(tram);
    }
    const open = shuffled[blockedCount];
    spawnCoinLine(open, z + 4, 5, 2.0, false);
    if (Math.random() > 0.7) spawnPowerup(open, z - 8);
    return 26;
  }
  const rtRamp = makeRampTram();
  rtRamp.position.set(LANES[freeLane], 0, z);
  obstacles.push(rtRamp);
  spawnCoinLine(freeLane, z - 0.2, 5, 1.65, false, 3.3);
  const sideLane = (freeLane + 1) % 3;
  const b = makeLowBarrier();
  b.position.set(LANES[sideLane], 0, z);
  obstacles.push(b);
  return 26;
}

export function clearObstacles() {
  for (let i = obstacles.length - 1; i >= 0; i--) {
    releaseObstacle(obstacles[i]);
  }
  obstacles.length = 0;
}
