/* =========================================================================
   NIKAN RUN — Procedural Humanoid Rig Pose Layer (Runs AFTER mixer.update)
   Provides:
     1) Superman horizontal flying pose on Jetpack (right arm forward!)
     2) Sideways Snowboard / Hoverboard carving stance
     3) Crisp athletic low Slide / Duck for characters without slide.glb (Fereshteh)
     4) Head-turn anticipation & torso bank during lane-switch micro-hops
   All bone math works cleanly across the shared 52-joint Mixamo/Meshy rig.
   ========================================================================= */

import * as THREE from 'three';

const _boneCache = new WeakMap();
const _vCur = new THREE.Vector3();
const _vChildW = new THREE.Vector3();
const _vSelfW = new THREE.Vector3();
const _vDirW = new THREE.Vector3();
const _qParentW = new THREE.Quaternion();
const _qSelfW = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _qTargetL = new THREE.Quaternion();
const _qModelInv = new THREE.Quaternion();
const _qRotTmp = new THREE.Quaternion();
const _vAxis = new THREE.Vector3();

// Smooth blend weights (persist across frames, zero allocations)
const poseState = {
  jetpack: 0,
  board: 0,
  boardSlide: 0,
  boardJump: 0,
  slide: 0,
};

function getRigBones(model) {
  if (_boneCache.has(model)) return _boneCache.get(model);
  const map = {};
  model.traverse((obj) => {
    if (obj.isBone || /^(hips|spine|neck|head|left|right)/i.test(obj.name)) {
      map[obj.name] = obj;
    }
  });
  const rig = {
    hips: map.Hips || null,
    hipsRestY: map.Hips ? map.Hips.position.y : 0,
    spine: map.Spine || map.Spine01 || null,
    spine1: map.Spine01 || map.Spine02 || null,
    neck: map.neck || map.Neck || null,
    head: map.Head || null,
    lArm: map.LeftArm || null,
    lFore: map.LeftForeArm || null,
    lHand: map.LeftHand || null,
    rArm: map.RightArm || null,
    rFore: map.RightForeArm || null,
    rHand: map.RightHand || null,
    lUpLeg: map.LeftUpLeg || null,
    lLeg: map.LeftLeg || null,
    lFoot: map.LeftFoot || null,
    rUpLeg: map.RightUpLeg || null,
    rLeg: map.RightLeg || null,
    rFoot: map.RightFoot || null,
  };
  _boneCache.set(model, rig);
  return rig;
}

/**
 * Rotates `bone` so the vector pointing to `child` aligns with `targetDirModel`
 * expressed in `model` local space (+Z=front/face, +Y=up, +X=character left).
 */
function aimBone(bone, child, model, tx, ty, tz, weight) {
  if (!bone || !child || !bone.parent || weight <= 0.005) return;
  model.updateMatrixWorld(true);
  bone.getWorldPosition(_vSelfW);
  child.getWorldPosition(_vChildW);
  _vCur.subVectors(_vChildW, _vSelfW);
  if (_vCur.lengthSq() < 1e-6) return;
  _vCur.normalize();

  // Convert desired direction from model local space -> world space
  model.getWorldQuaternion(_qModelInv);
  _vDirW.set(tx, ty, tz).normalize().applyQuaternion(_qModelInv);

  _qDelta.setFromUnitVectors(_vCur, _vDirW);
  bone.getWorldQuaternion(_qSelfW);
  _qTargetL.multiplyQuaternions(_qDelta, _qSelfW);

  // Convert back to bone.parent local space and slerp by blend weight
  bone.parent.getWorldQuaternion(_qParentW).invert();
  _qTargetL.premultiply(_qParentW).normalize();
  bone.quaternion.slerp(_qTargetL, Math.min(1, weight));
  bone.updateMatrixWorld(true);
}

/**
 * Applies a yaw rotation around model-space +Y axis on a bone (e.g. head look).
 */
function yawBoneModel(bone, model, yawRad, weight) {
  if (!bone || !bone.parent || Math.abs(yawRad) < 0.002 || weight <= 0.005) return;
  model.getWorldQuaternion(_qModelInv);
  _vAxis.set(0, 1, 0).applyQuaternion(_qModelInv).normalize();
  _qRotTmp.setFromAxisAngle(_vAxis, yawRad * weight);
  bone.getWorldQuaternion(_qSelfW);
  _qTargetL.multiplyQuaternions(_qRotTmp, _qSelfW);
  bone.parent.getWorldQuaternion(_qParentW).invert();
  _qTargetL.premultiply(_qParentW).normalize();
  bone.quaternion.slerp(_qTargetL, 1.0);
  bone.updateMatrixWorld(true);
}

export function resetPoseWeights() {
  poseState.jetpack = 0;
  poseState.board = 0;
  poseState.boardSlide = 0;
  poseState.boardJump = 0;
  poseState.slide = 0;
}

/**
 * Main procedural pose pass — call right AFTER animCtx.mixer.update(dt).
 */
export function applyProceduralPose(
  dt,
  model,
  characterAnchor,
  jetpackGroup,
  hoverboardGroup,
  rt,
  hasSlideClip,
  flip180,
  effectiveGround = rt.groundY
) {
  if (!model || rt.state !== 'playing') {
    resetPoseWeights();
    return { extraRotX: 0, extraRotY: 0, extraRotZ: 0, offsetY: 0, offsetZ: 0 };
  }

  const rig = getRigBones(model);
  const blendIn = 1 - Math.exp(-dt * 12);
  const blendOut = 1 - Math.exp(-dt * 10);

  const wantJet = rt.jetpackTimer > 0 ? 1 : 0;
  const onBoard = !wantJet && rt.activeBoardTimer > 0;
  const wantBoardSlide = onBoard && rt.isSliding ? 1 : 0;
  const wantBoardJump = onBoard && !rt.isSliding && rt.playerY > effectiveGround + 0.14 ? 1 : 0;
  const wantBoard = onBoard && !rt.isSliding ? 1 : 0;
  const wantSlide = !wantJet && !onBoard && rt.isSliding && !hasSlideClip ? 1 : 0;

  poseState.jetpack += (wantJet - poseState.jetpack) * (wantJet ? blendIn : blendOut);
  poseState.board += (wantBoard - poseState.board) * (wantBoard ? blendIn : 1 - Math.exp(-dt * 16));
  poseState.boardSlide +=
    (wantBoardSlide - poseState.boardSlide) * (wantBoardSlide ? 1 - Math.exp(-dt * 20) : blendOut);
  poseState.boardJump += (wantBoardJump - poseState.boardJump) * (wantBoardJump ? 1 - Math.exp(-dt * 16) : blendOut);
  poseState.slide += (wantSlide - poseState.slide) * (wantSlide ? 1 - Math.exp(-dt * 18) : blendOut);

  let extraRotX = 0;
  let extraRotY = 0;
  const extraRotZ = 0;
  let offsetY = 0;
  let offsetZ = 0;

  // 1) Superman Jetpack Horizontal Flight (Right arm punched straight ahead!)
  if (poseState.jetpack > 0.01) {
    const w = poseState.jetpack;
    extraRotX += 1.24 * w; // Pitch forward horizontally toward -Z world!
    // Right arm straight ahead past the head; Left arm swept back along body
    aimBone(rig.rArm, rig.rFore, model, -0.06, 0.98, 0.14, w);
    aimBone(rig.rFore, rig.rHand, model, -0.04, 0.99, 0.1, w);
    aimBone(rig.lArm, rig.lFore, model, 0.22, -0.94, -0.22, w);
    aimBone(rig.lFore, rig.lHand, model, 0.14, -0.97, -0.18, w);
    // Legs straight back heroically
    aimBone(rig.lUpLeg, rig.lLeg, model, 0.06, -0.98, -0.16, w);
    aimBone(rig.lLeg, rig.lFoot, model, 0.04, -0.94, -0.32, w);
    aimBone(rig.rUpLeg, rig.rLeg, model, -0.06, -0.98, -0.14, w);
    aimBone(rig.rLeg, rig.rFoot, model, -0.04, -0.95, -0.28, w);
    // Lift head up so character looks forward down the expressway!
    aimBone(rig.neck, rig.head, model, 0.0, 0.45, 0.89, w * 0.95);
  }

  // Keep jetpack mesh strapped flush right on the flyer's horizontal back (playerRoot has no PI flip)!
  if (jetpackGroup) {
    jetpackGroup.rotation.x = THREE.MathUtils.lerp(0, -1.32, poseState.jetpack);
    jetpackGroup.position.set(
      0,
      THREE.MathUtils.lerp(0, 0.08, poseState.jetpack),
      THREE.MathUtils.lerp(0, 0.56, poseState.jetpack)
    );
  }

  // 2) Snowboard / Hoverboard Sideways Carving Stance (+ Ollie Grab Jump!)
  if (poseState.board > 0.01) {
    const w = poseState.board;
    const jw = poseState.boardJump;
    extraRotY += 1.02 * w; // Turn torso sideways like a real snowboarder!
    // Athletic bent-knee stance planted on front & back of deck (tucks higher during ollie jump!)
    const kneeDrop = -0.78 + jw * 0.34;
    aimBone(rig.lUpLeg, rig.lLeg, model, 0.18, kneeDrop, 0.58, w);
    aimBone(rig.lLeg, rig.lFoot, model, 0.1, -0.92, -0.36 - jw * 0.25, w);
    aimBone(rig.rUpLeg, rig.rLeg, model, -0.18, kneeDrop, -0.56, w);
    aimBone(rig.rLeg, rig.rFoot, model, -0.1, -0.92, -0.36 - jw * 0.25, w);
    // Arms wide out for balance; right hand reaches down toward deck rail on ollie grab!
    aimBone(rig.lArm, rig.lFore, model, 0.65, -0.35 + jw * 0.48, 0.66, w);
    aimBone(rig.lFore, rig.lHand, model, 0.72, -0.15 + jw * 0.35, 0.66, w);
    aimBone(rig.rArm, rig.rFore, model, -0.65 + jw * 0.22, -0.35 - jw * 0.42, -0.66 + jw * 0.45, w);
    aimBone(rig.rFore, rig.rHand, model, -0.72 + jw * 0.35, -0.15 - jw * 0.38, -0.66 + jw * 0.55, w);
    // Rotate head back forward so eyes watch the incoming obstacles!
    yawBoneModel(rig.neck, model, -0.55, w);
    yawBoneModel(rig.head, model, -0.48, w);
    extraRotX += 0.18 * jw;
  }

  // 2b) Hoverboard Lie-Flat Slide (aerodynamic prone tuck flush along the deck!)
  if (poseState.boardSlide > 0.01) {
    const w = poseState.boardSlide;
    extraRotX += 1.32 * w; // Lay flat forward along the hoverboard length!
    offsetY += 0.25 * w; // Hover cleanly right on top of the board deck surface
    offsetZ += 0.72 * w; // Center torso directly over deck middle (feet on tail, head over nose)
    // Arms reach forward & DOWN (+Z local = toward deck!) gripping the front edges of the board!
    aimBone(rig.lArm, rig.lFore, model, 0.36, 0.86, 0.34, w);
    aimBone(rig.lFore, rig.lHand, model, 0.16, 0.8, 0.56, w);
    aimBone(rig.rArm, rig.rFore, model, -0.36, 0.86, 0.34, w);
    aimBone(rig.rFore, rig.rHand, model, -0.16, 0.8, 0.56, w);
    // Legs straight together resting over the tail
    aimBone(rig.lUpLeg, rig.lLeg, model, 0.08, -0.98, -0.04, w);
    aimBone(rig.lLeg, rig.lFoot, model, 0.06, -0.98, -0.1, w);
    aimBone(rig.rUpLeg, rig.rLeg, model, -0.08, -0.98, -0.04, w);
    aimBone(rig.rLeg, rig.rFoot, model, -0.06, -0.98, -0.1, w);
    // Lift head up so runner keeps eyes forward under the overhead gate (-Z local = up when pitched +X)!
    aimBone(rig.neck, rig.head, model, 0.0, 0.86, -0.5, w * 0.95);
  }

  // 3) Crisp Parkour / Baseball Slide (fixes Fereshteh Bean missing slide.glb!)
  if (poseState.slide > 0.01) {
    const w = poseState.slide;
    // Drop hips closer to the wet asphalt so she truly slides low under gates!
    if (rig.hips) {
      rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, rig.hipsRestY * 0.52, w);
    }
    extraRotX -= 0.78 * w; // Lean back, feet shooting forward!
    // Right leg extended straight forward sliding
    aimBone(rig.rUpLeg, rig.rLeg, model, -0.06, -0.18, 0.98, w);
    aimBone(rig.rLeg, rig.rFoot, model, -0.04, -0.16, 0.98, w);
    // Left leg tucked cleanly underneath
    aimBone(rig.lUpLeg, rig.lLeg, model, 0.24, -0.62, 0.74, w);
    aimBone(rig.lLeg, rig.lFoot, model, 0.14, -0.72, -0.68, w);
    // Arms braced outward/back for balance
    aimBone(rig.lArm, rig.lFore, model, 0.72, -0.48, -0.48, w);
    aimBone(rig.rArm, rig.rFore, model, -0.72, -0.48, -0.48, w);
    // Head eyes locked forward down the lane
    aimBone(rig.neck, rig.head, model, 0.0, 0.78, 0.62, w);
  }

  // 4) Lane-Switch Head Turn Anticipation (head turns toward target lane FIRST!)
  if (rt.laneTurnTimer > 0 && rt.laneTurnDir !== 0 && poseState.slide < 0.3) {
    const tNorm = Math.min(1, rt.laneTurnTimer / 0.32);
    const turnWeight = Math.sin(tNorm * Math.PI); // crisp lead-in and recover
    const dirSign = flip180 ? -rt.laneTurnDir : rt.laneTurnDir;
    yawBoneModel(rig.neck, model, dirSign * -0.28, turnWeight);
    yawBoneModel(rig.head, model, dirSign * -0.34, turnWeight);
  }

  // Hoverboard deck carve roll + dynamic ollie pitch on jump!
  if (hoverboardGroup && hoverboardGroup.visible) {
    const targetPitch =
      poseState.boardJump > 0.05 ? THREE.MathUtils.clamp(rt.playerVelY * 0.032, -0.26, 0.34) * poseState.boardJump : 0;
    hoverboardGroup.rotation.x = THREE.MathUtils.lerp(hoverboardGroup.rotation.x, targetPitch, 1 - Math.exp(-dt * 16));
    hoverboardGroup.rotation.z = THREE.MathUtils.lerp(
      hoverboardGroup.rotation.z,
      -(rt.lastDx || 0) * 0.14,
      1 - Math.exp(-dt * 14)
    );
  }

  return { extraRotX, extraRotY, extraRotZ, offsetY, offsetZ };
}
