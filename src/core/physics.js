/* =========================================================================
   NIKAN RUN — Physics, Lane Switch, Jump/Slide, Collisions & Rival Avoidance
   ========================================================================= */

import * as THREE from 'three';
import { LANES, GRAVITY, JUMP_VEL, SUPER_JUMP_VEL } from './constants.js';
import { GAMEPLAY_BALANCE } from '../config.js';
import { computeNearMissStreakBonus } from './scoring.js';
import { save, persistSave, getActiveChar, getActiveBoard, haptic } from '../data/save.js';
import { rt } from './state.js';
import { sfx } from '../systems/audio.js';
import { animCtx, playAnim } from './animations.js';
import { pickJumpAnim, pickSlideAnim } from './anim-select.js';
import { spawnBurst, hoverboardGroup, applyEquippedBoardStyle, ghostGroup } from '../world/scene.js';
import { obstacles, releaseObstacle } from '../systems/obstacles.js';
import { computeDifficultyState } from '../systems/spawn.js';

const _vImpact = new THREE.Vector3();
let _boardHintAt = 0;

function hintLockedAction(onToast) {
  if (!onToast) return;
  const now = performance.now();
  if (now - _boardHintAt < 1600) return;
  _boardHintAt = now;
  onToast('روی جت‌پک فقط تغییر لاین فعاله 🚀');
}

export function getEffectiveGround() {
  const boardHoverY = rt.activeBoardTimer > 0 ? (getActiveBoard().id === 'sky' && !rt.isSliding ? 1.15 : 0.22) : 0;
  return rt.jetpackTimer > 0 ? 4.1 : Math.max(rt.groundY, boardHoverY);
}

export function getProgressionSpeed(atDistance = rt.distance) {
  return computeDifficultyState({
    level: rt.currentLevel,
    runMode: rt.runMode,
    distance: atDistance,
    targetDistance: rt.currentLevel.targetDistance,
    modifier: rt.dailyModifier || null,
  }).speedTarget;
}

export function moveLane(dir) {
  if (rt.state !== 'playing') return;
  const next = Math.max(0, Math.min(2, rt.laneIdx + dir));
  if (next !== rt.laneIdx) {
    rt.laneIdx = next;
    // Trigger crisp anticipation head-turn + athletic side micro-hop!
    rt.laneTurnDir = dir;
    rt.laneTurnTimer = 0.32;
    if (rt.playerY <= rt.groundY + 0.35 && rt.jetpackTimer <= 0) {
      rt.laneHopTimer = 0.25;
      rt.laneHopDuration = 0.25;
    }
    sfx.lane();
  }
}

export const COYOTE_TIME_SEC = GAMEPLAY_BALANCE.coyoteTimeSec; // ~80ms after leaving a ramp/deck edge
export const INPUT_BUFFER_SEC = GAMEPLAY_BALANCE.inputBufferSec; // ~100ms before landing

export function canExecuteJump(playerY, groundY, coyoteTimer) {
  return playerY <= groundY + 0.12 || coyoteTimer > 0;
}

export function doJump(onToast) {
  if (rt.state !== 'playing') return;
  if (rt.jetpackTimer > 0) {
    hintLockedAction(onToast);
    return;
  }
  const ground = getEffectiveGround();
  if (canExecuteJump(rt.playerY, ground, rt.coyoteTimer || 0)) {
    rt.coyoteTimer = 0;
    rt.isSliding = false;
    rt.slideTimer = 0;
    rt.slideBuffer = 0;
    rt.playerVelY = rt.sneakerTimer > 0 ? SUPER_JUMP_VEL : JUMP_VEL;
    sfx.jump();
    if (rt.activeBoardTimer > 0) {
      // Crisp ollie spark burst under the deck; procedural grab/tuck handles the pose!
      _vImpact.set(rt.playerX, rt.playerY + 0.12, 0.25);
      spawnBurst(_vImpact, getActiveBoard().glowColor, 10, 6.0);
    } else if (animCtx.isRigged) {
      const hasLowAhead = obstacles.some(
        (o) =>
          (o.userData.type === 'low' || o.userData.type === 'pit') &&
          Math.abs(o.position.x - rt.playerX) < 1.25 &&
          o.position.z < 1.0 &&
          o.position.z > -12.0
      );
      const avail = ['hurdle', 'jump'].filter((k) => !!animCtx.animActions[k]);
      const chosen = pickJumpAnim({
        available: avail,
        hasLowAhead,
        superJump: rt.sneakerTimer > 0,
        onElevated: rt.groundY > 0.3,
        lastJump: rt.lastJumpAnim || '',
      });
      if (chosen) {
        rt.lastJumpAnim = chosen;
        if (chosen === 'hurdle') {
          playAnim('hurdle', 1.45, 0.06);
        } else {
          const ch = getActiveChar();
          playAnim('jump', ch.jumpTimeScale || 1.32, 0.06);
          if (ch.jumpStartSec) animCtx.animActions.jump.time = ch.jumpStartSec;
        }
      }
    }
  } else {
    rt.jumpBuffer = INPUT_BUFFER_SEC;
  }
}

export function doSlide(onToast) {
  if (rt.state !== 'playing') return;
  if (rt.jetpackTimer > 0) {
    hintLockedAction(onToast);
    return;
  }
  if (rt.isSliding) return;
  const ground = getEffectiveGround();
  const wasAirborne = rt.playerY > ground + 0.35;
  if (rt.playerY > ground + 0.25) {
    rt.playerVelY = Math.min(rt.playerVelY, -32);
    rt.slideBuffer = INPUT_BUFFER_SEC;
  }
  rt.isSliding = true;
  rt.slideTimer = rt.activeBoardTimer > 0 ? 0.56 : 0.46;
  sfx.slide();
  if (rt.activeBoardTimer > 0) {
    _vImpact.set(rt.playerX, rt.playerY + 0.18, 0.35);
    spawnBurst(_vImpact, getActiveBoard().glowColor, 8, 5.2);
  } else if (animCtx.isRigged) {
    const hasGateAhead = obstacles.some(
      (o) =>
        (o.userData.type === 'high' || o.userData.type === 'swing') &&
        Math.abs(o.position.x - rt.playerX) < 1.25 &&
        o.position.z < 1.0 &&
        o.position.z > -13.0
    );
    const avail = ['dive', 'slide', 'slide_roll'].filter((k) => !!animCtx.animActions[k]);
    const chosen = pickSlideAnim({
      available: avail,
      wasAirborne,
      hasGateAhead,
      speed: rt.speed,
      lastSlide: rt.lastSlideAnim || '',
    });
    if (chosen) {
      rt.lastSlideAnim = chosen;
      if (chosen === 'dive') playAnim('dive', 2.0, 0.06);
      else if (chosen === 'slide') playAnim('slide', 1.55, 0.06);
      else playAnim('slide_roll', 2.4, 0.08);
    }
  }
}

export function activateBoard({ onToast, onBoardCount }) {
  if (rt.state !== 'playing') return;
  if (rt.activeBoardTimer > 0 || rt.boardsOwned <= 0) {
    if (rt.boardsOwned <= 0) onToast('هاوربوردی نداری!');
    return;
  }
  rt.boardsOwned -= 1;
  save.boardStock = rt.boardsOwned;
  save.stats.boardsUsed = (save.stats.boardsUsed || 0) + 1;
  persistSave();

  const b = getActiveBoard();
  applyEquippedBoardStyle();
  const chPerk = getActiveChar().perk;
  const dur = 8 + ((save.upgrades.board || 1) - 1) * 2.2 + (chPerk === 'board_longer' ? 3.0 : 0);
  rt.activeBoardTimer = dur;
  rt.isSliding = false;
  rt.slideTimer = 0;
  hoverboardGroup.visible = true;
  onBoardCount(rt.boardsOwned);
  sfx.powerup();
  haptic([18, 30, 18]);
  _vImpact.set(rt.playerX, rt.playerY + 0.4, 0);
  spawnBurst(_vImpact, b.glowColor, 16, 8);
  if (animCtx.isRigged && animCtx.animActions.walk) playAnim('walk', 0.85, 0.14);
  onToast(`${b.name} فعال شد! 🛹`);
}

export function updateRivalAvoidance(dt, now, normalSpd) {
  if (!(rt.runMode === 'endless' || rt.currentLevel.id >= 2)) {
    ghostGroup.visible = false;
    return;
  }
  const rivalSpd = normalSpd * (0.97 + Math.sin(now * 0.0005) * 0.05);
  rt.rivalDist += rivalSpd * dt;
  if (rt.rivalDist < rt.distance - 18) rt.rivalDist = rt.distance + 28;
  if (rt.rivalDist > rt.distance + 55) rt.rivalDist = rt.distance + 16;
  const relZ = rt.distance - rt.rivalDist;
  if (relZ > -58 && relZ < 10) {
    ghostGroup.visible = true;
    const blocked = [false, false, false];
    let mustHop = false;
    let rivalRoofY = 0;
    for (const o of obstacles) {
      const d = o.userData;
      const dz = o.position.z - relZ;
      if (dz > -14 && dz < d.halfD + 2.5) {
        const oLane = LANES.reduce(
          (best, lx, li) => (Math.abs(lx - o.position.x) < Math.abs(LANES[best] - o.position.x) ? li : best),
          0
        );
        if (d.type === 'tram' || d.type === 'high' || d.type === 'low') {
          blocked[oLane] = true;
        }
        if (Math.abs(o.position.x - ghostGroup.position.x) < d.halfW + 0.35 && Math.abs(dz) < d.halfD + 1.8) {
          if (d.type === 'low') mustHop = true;
          else if (d.type === 'tram' || d.type === 'ramp') rivalRoofY = Math.max(rivalRoofY, d.height);
        }
      }
    }
    const prefOrder = [0, 2, 1].filter((l) => l !== rt.laneIdx).concat([rt.laneIdx]);
    const safeLane = prefOrder.find((l) => !blocked[l]);
    if (safeLane !== undefined) rt.rivalLaneX = LANES[safeLane];
    ghostGroup.position.x += (rt.rivalLaneX - ghostGroup.position.x) * (1 - Math.exp(-dt * 9));
    const targetRY =
      rivalRoofY > 0 ? rivalRoofY : mustHop ? 1.25 : animCtx.rivalModel ? 0 : Math.abs(Math.sin(now * 0.012)) * 0.14;
    rt.rivalHopY += (targetRY - rt.rivalHopY) * (1 - Math.exp(-dt * 12));
    ghostGroup.position.y = rt.rivalHopY;
    ghostGroup.position.z = relZ;
  } else {
    ghostGroup.visible = false;
  }
}

export function updatePlayerMotionAndCollisions(dt, { onHit, onToast }) {
  const targetX = LANES[rt.laneIdx];
  const dx = targetX - rt.playerX;
  rt.lastDx = dx;
  rt.playerX += dx * (1 - Math.exp(-dt * 12.2));

  if (rt.laneTurnTimer > 0) rt.laneTurnTimer = Math.max(0, rt.laneTurnTimer - dt);
  if (rt.laneHopTimer > 0) {
    rt.laneHopTimer = Math.max(0, rt.laneHopTimer - dt);
    const u = 1 - rt.laneHopTimer / (rt.laneHopDuration || 0.25);
    const peak = rt.activeBoardTimer > 0 ? 0.14 : 0.28;
    rt.laneHopY = Math.sin(u * Math.PI) * peak;
  } else {
    rt.laneHopY = 0;
  }

  if (rt.isSliding) {
    rt.slideTimer -= dt;
    if (rt.slideTimer <= 0) {
      rt.isSliding = false;
      if (animCtx.isRigged && rt.activeBoardTimer <= 0 && rt.playerY <= rt.groundY + 0.08) playAnim('run', 1.0, 0.14);
    }
  }

  const prevGroundY = rt.groundY;
  rt.groundY = 0;
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    const oSpd = rt.speed + (o.userData.oncomingSpeed || 0);
    o.position.z += oSpd * dt;
    const d = o.userData;
    const inX = Math.abs(rt.playerX - o.position.x) < d.halfW + 0.28;
    if (d.type === 'ramp' && inX) {
      const localZ = -o.position.z;
      if (localZ <= d.rampStartZ && localZ >= d.rampEndZ) {
        const t = (d.rampStartZ - localZ) / (d.rampStartZ - d.rampEndZ);
        rt.groundY = Math.max(rt.groundY, t * d.height);
      } else if (localZ < d.rampEndZ && localZ >= d.bodyEndZ) {
        rt.groundY = Math.max(rt.groundY, d.height);
      }
    } else if (d.type === 'crumb' && inX && !d.crumbling) {
      const localZ = -o.position.z;
      if (localZ <= d.rampStartZ && localZ >= d.rampEndZ) {
        const t = (d.rampStartZ - localZ) / (d.rampStartZ - d.rampEndZ);
        rt.groundY = Math.max(rt.groundY, t * d.height);
      } else if (localZ < d.rampEndZ && localZ >= d.bodyEndZ) {
        rt.groundY = Math.max(rt.groundY, d.height);
      }
    } else if (d.type === 'tram' && inX) {
      if (Math.abs(o.position.z) < d.halfD + 0.35 && rt.playerY >= d.height - 0.55) {
        rt.groundY = Math.max(rt.groundY, d.height);
      }
    }
    if (o.position.z > 16) {
      releaseObstacle(o);
      obstacles.splice(i, 1);
    }
  }

  const effectiveGround = getEffectiveGround();
  if (rt.nearMissStreakTimer > 0) {
    rt.nearMissStreakTimer = Math.max(0, rt.nearMissStreakTimer - dt);
    if (rt.nearMissStreakTimer <= 0) rt.nearMissStreak = 0;
  }
  // Arm coyote time briefly when walking/running off a ramp or crumbling deck edge
  if (prevGroundY > 0.3 && rt.groundY === 0 && rt.playerVelY <= 0 && rt.playerY > 0.2) {
    rt.coyoteTimer = COYOTE_TIME_SEC;
  } else if (rt.coyoteTimer > 0) {
    rt.coyoteTimer = Math.max(0, rt.coyoteTimer - dt);
  }
  if (rt.slideBuffer > 0) rt.slideBuffer = Math.max(0, rt.slideBuffer - dt);

  if (rt.jetpackTimer > 0) {
    rt.playerY += (4.1 - rt.playerY) * (1 - Math.exp(-dt * 6));
    rt.playerVelY = 0;
    rt.coyoteTimer = 0;
  } else if (rt.activeBoardTimer > 0 && rt.playerVelY <= 0 && rt.playerY <= effectiveGround + 0.3) {
    if (rt.playerVelY < -6) {
      _vImpact.set(rt.playerX, effectiveGround + 0.12, 0.2);
      spawnBurst(_vImpact, getActiveBoard().glowColor, 9, 5.4);
      sfx.land();
    }
    rt.playerY += (effectiveGround - rt.playerY) * (1 - Math.exp(-dt * 14));
    rt.playerVelY = 0;
    rt.coyoteTimer = 0;
    if (rt.jumpBuffer > 0) {
      rt.jumpBuffer = 0;
      doJump();
    } else if (rt.slideBuffer > 0 && !rt.isSliding) {
      rt.slideBuffer = 0;
      doSlide();
    }
  } else {
    rt.playerVelY += GRAVITY * dt;
    rt.playerY += rt.playerVelY * dt;
    if (rt.playerY <= effectiveGround) {
      const landed = rt.playerVelY < -6 && !rt.isSliding;
      if (landed) {
        _vImpact.set(rt.playerX, effectiveGround + 0.08, 0.1);
        spawnBurst(_vImpact, rt.activeBoardTimer > 0 ? getActiveBoard().glowColor : 0xc4efff, 8, 5.2);
        sfx.land();
      }
      rt.playerY = effectiveGround;
      rt.playerVelY = 0;
      rt.coyoteTimer = 0;
      if (landed && animCtx.isRigged && rt.activeBoardTimer <= 0) playAnim('run', 1.0, 0.12);
      if (rt.jumpBuffer > 0) {
        rt.jumpBuffer = 0;
        doJump();
      } else if (rt.slideBuffer > 0 && !rt.isSliding) {
        rt.slideBuffer = 0;
        doSlide();
      }
    } else if (rt.jumpBuffer > 0) {
      rt.jumpBuffer -= dt;
    }
  }

  const playerH = rt.isSliding ? 0.74 : 1.6;
  if (rt.jetpackTimer <= 0) {
    const boardObj = rt.activeBoardTimer > 0 ? getActiveBoard() : null;
    for (const o of obstacles) {
      const d = o.userData;
      if (d.type === 'ramp' || d.type === 'crumb') {
        const localZ = -o.position.z;
        if (
          !d.crumbling &&
          Math.abs(rt.playerX - o.position.x) < d.halfW + 0.14 &&
          localZ < d.rampEndZ - 0.1 &&
          localZ >= d.bodyEndZ
        ) {
          if (rt.playerY < d.height - 0.6) {
            _vImpact.set(rt.playerX, rt.playerY + 0.8, 0);
            onHit(_vImpact, false);
          }
        }
        continue;
      }
      if (Math.abs(rt.playerX - o.position.x) >= d.halfW + 0.14 || Math.abs(o.position.z) >= d.halfD + 0.22) {
        if (
          d.type === 'tram' &&
          !d.nearMissed &&
          Math.abs(o.position.z) < d.halfD &&
          Math.abs(rt.playerX - o.position.x) < d.halfW + 1.15 &&
          rt.playerY < d.height - 0.3
        ) {
          d.nearMissed = true;
          rt.nearMissCount = (rt.nearMissCount || 0) + 1;
          rt.nearMissStreak = (rt.nearMissStreak || 0) + 1;
          rt.nearMissStreakTimer = 3.2;
          const bonus = computeNearMissStreakBonus(rt.multiplier, rt.nearMissStreak);
          rt.score += bonus;
          rt.comboTimer = Math.max(rt.comboTimer, 2.2);
          sfx.nearMiss();
          haptic(10);
          _vImpact.set(rt.playerX, rt.playerY + 1.1, 0);
          spawnBurst(_vImpact, 0x48e5ff, 6, 4.5);
          const streakTxt = rt.nearMissStreak >= 2 ? ` ×${rt.nearMissStreak}` : '';
          onToast(`جاخالی خفن${streakTxt}! +${bonus} ⚡`);
          // Heroic moment: threading cleanly between two adjacent trams -> brief slow-motion!
          if (d.heroPair && !d.heroTriggered && Math.abs(rt.playerX) < 0.72 && rt.slowMoTimer <= 0) {
            d.heroTriggered = true;
            rt.slowMoTimer = GAMEPLAY_BALANCE.heroSlowMoSec;
            save.stats.heroThreads = (save.stats.heroThreads || 0) + 1;
            sfx.heroSlowmo();
            spawnBurst(_vImpact, 0xffd15c, 18, 9.5, 2);
            onToast('لحظه قهرمانی! ⚡');
          }
        }
        continue;
      }
      if (d.type === 'low') {
        if (rt.playerY < d.height - 0.18) {
          if (boardObj && boardObj.id === 'volt') {
            _vImpact.set(o.position.x, 0.8, o.position.z);
            spawnBurst(_vImpact, 0x5cff9d, 16, 10);
            o.position.z = 25;
            haptic(20);
            continue;
          }
          _vImpact.set(o.position.x, 0.8, o.position.z);
          onHit(_vImpact, false);
        }
      } else if (d.type === 'pit') {
        if (rt.playerY < d.height - 0.14) {
          _vImpact.set(o.position.x, 0.35, o.position.z);
          sfx.electricZap();
          spawnBurst(_vImpact, 0x48e5ff, 12, 8.0);
          onHit(_vImpact, false);
        }
      } else if (d.type === 'swing') {
        const armOpen = d.pivot ? Math.abs(d.pivot.rotation.y) > 0.42 : false;
        if (!armOpen && rt.playerY + playerH > d.minY && rt.playerY < d.maxY) {
          _vImpact.set(o.position.x, 1.3, o.position.z);
          onHit(_vImpact, false);
        }
      } else if (d.type === 'high' && rt.playerY + playerH > d.minY + 0.08 && rt.playerY < d.maxY) {
        _vImpact.set(o.position.x, 1.6, o.position.z);
        onHit(_vImpact, false);
      } else if (d.type === 'tram' && rt.playerY < d.height - 0.55) {
        _vImpact.set(rt.playerX, rt.playerY + 0.8, 0);
        onHit(_vImpact, false);
      }
    }
  }

  return dx;
}
