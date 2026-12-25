/* =========================================================================
   NIKAN RUN — Villain Chaser (sword f — 113-joint Rigged Model)
   ========================================================================= */

import * as THREE from 'three';
import { sharedLoader, chaserAnchor, chaserRoot } from '../world/scene.js';

export const chaserState = {
  mixer: null,
  action: null,
  ready: false,
  z: 12,
  x: 0,
  targetZ: 12,
  alertTimer: 0,
  slowdownTimer: 0,
};

export function loadChaser() {
  sharedLoader.load('./assets/chaser_model.glb', (gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.001 ? 2.15 / size.y : 1;
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);
    const g = new THREE.Box3().setFromObject(model);
    const c = new THREE.Vector3();
    g.getCenter(c);
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= g.min.y;

    chaserAnchor.rotation.y = Math.PI;
    chaserAnchor.add(model);

    sharedLoader.load(
      './assets/chaser_run.glb',
      (animGltf) => {
        if (animGltf.animations && animGltf.animations.length > 0) {
          chaserState.mixer = new THREE.AnimationMixer(model);
          chaserState.action = chaserState.mixer.clipAction(animGltf.animations[0]);
          chaserState.action.enabled = true;
          chaserState.action.paused = false;
          chaserState.action.timeScale = 1.05;
          chaserState.action.play();
        }
        chaserState.ready = true;
      },
      undefined,
      () => {
        chaserState.ready = true;
      }
    );
  });
}

export function resetChaserForStart() {
  chaserState.alertTimer = 1.65;
  chaserState.slowdownTimer = 0;
  chaserState.z = 5.4;
  chaserState.targetZ = 6.2;
  chaserState.x = -1.25;
  chaserRoot.position.set(chaserState.x, 0, chaserState.z);
  chaserRoot.visible = chaserState.ready;
}

export function pushBackChaser(targetZ = 14) {
  chaserState.alertTimer = 0;
  chaserState.slowdownTimer = 0;
  chaserState.targetZ = targetZ;
}

export function engageChaserStumble(playerX) {
  chaserState.alertTimer = 8.5;
  chaserState.slowdownTimer = 1.25;
  chaserState.x = playerX;
  chaserState.z = Math.min(chaserState.z, 5.2);
  chaserState.targetZ = 2.05;
  chaserRoot.visible = chaserState.ready;
}

export function snapChaserCatch(playerX) {
  chaserState.z = 1.55;
  chaserState.x = playerX;
  chaserRoot.position.set(chaserState.x, 0, chaserState.z);
  chaserRoot.visible = chaserState.ready;
}

export function updateChaser(dt, speed, playerX, groundY) {
  if (chaserState.alertTimer > 0) {
    chaserState.alertTimer -= dt;
    chaserState.targetZ =
      chaserState.slowdownTimer > 0 ? 2.15 : 4.2 + Math.max(0, (8.5 - chaserState.alertTimer) * 0.28);
  } else {
    chaserState.targetZ = 15.5;
  }
  const retreatRate = chaserState.slowdownTimer > 0 ? 5.0 : chaserState.alertTimer <= 0 ? 3.8 : 2.6;
  chaserState.z += (chaserState.targetZ - chaserState.z) * (1 - Math.exp(-dt * retreatRate));
  const followTargetX = chaserState.alertTimer > 0 ? playerX : playerX - 1.6;
  chaserState.x += (followTargetX - chaserState.x) * (1 - Math.exp(-dt * 5.8));
  chaserRoot.position.set(chaserState.x, groundY > 0 ? groundY * 0.35 : 0, chaserState.z);
  chaserAnchor.rotation.z = -(playerX - chaserState.x) * 0.08;
  chaserRoot.visible = chaserState.ready && chaserState.z < 12.2;
  if (chaserState.action) {
    const chSpd = chaserState.slowdownTimer > 0 ? speed * 1.2 : speed;
    chaserState.action.timeScale = Math.max(1.05, Math.min(1.55, 0.82 + chSpd * 0.02));
  }
}

export function updateChaserMixer(dt) {
  if (chaserState.mixer) chaserState.mixer.update(dt);
}

export function hideChaser() {
  chaserRoot.visible = false;
}
