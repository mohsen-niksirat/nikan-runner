/* =========================================================================
   NIKAN RUN — Pooled Teddy Coins, Power-Ups & Mystery Boxes (Zero Hot-Loop GC)
   ========================================================================= */

import * as THREE from 'three';
import { LANES, GRAVITY, JUMP_VEL } from '../core/constants.js';
import { scene, mats, mysteryBoxMat, getPowerupMats, spawnBurst, particles } from '../world/scene.js';
import { save, persistSave, getActiveChar, getActiveBoard, haptic } from '../data/save.js';
import { rt } from '../core/state.js';
import { sfx } from './audio.js';
import { getPropTeddyTemplate, getTeddyTemplateVersion } from './obstacles.js';
import { getProgressionSpeed } from '../core/physics.js';
import { computeComboMultiplier, computeCoinScore } from '../core/scoring.js';

export const coins = [];
export const powerups = [];

const coinPool = [];
const powerupPools = new Map();
let pooledCoinTemplateVersion = -1;

const teddyTemplate = (() => {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.11, 18), mats.gold);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.11, 12), mats.gold);
    ear.rotation.x = Math.PI / 2;
    ear.position.set(s * 0.29, 0.31, 0);
    g.add(ear);
  }
  return g;
})();

const POWERUP_TYPES = [
  { id: 'magnet', color: 0xff5e7e, label: 'آهنربا' },
  { id: 'sneakers', color: 0x73ffd8, label: 'پرش بلند' },
  { id: 'board', color: 0x48e5ff, label: 'هاوربورد' },
  { id: 'jetpack', color: 0xffb347, label: 'جت‌پک 🚀' },
  { id: 'mystery', color: 0xc28cff, label: 'جعبه شانس 🎁' },
];

function syncCoinPoolTemplate() {
  const ver = getTeddyTemplateVersion();
  if (ver !== pooledCoinTemplateVersion) {
    pooledCoinTemplateVersion = ver;
    for (const c of coinPool) scene.remove(c);
    coinPool.length = 0;
  }
}

export function releaseCoin(c) {
  c.visible = false;
  if (c.userData.templateVer === pooledCoinTemplateVersion) {
    coinPool.push(c);
  } else {
    scene.remove(c);
  }
}

export function spawnCoin(lane, z, y = 1.02) {
  syncCoinPoolTemplate();
  let c = coinPool.pop();
  if (!c) {
    c = (getPropTeddyTemplate() || teddyTemplate).clone(true);
    const halo = new THREE.Sprite(mats.coinGlow);
    halo.scale.set(1.25, 1.25, 1);
    c.add(halo);
    c.userData = { baseY: y, phase: 0, cullRadius: 0.9, templateVer: pooledCoinTemplateVersion };
    scene.add(c);
  }
  c.visible = true;
  c.position.set(LANES[lane], y, z);
  c.rotation.y = 0;
  c.userData.baseY = y;
  c.userData.phase = z * 0.3;
  coins.push(c);
}

export function spawnCoinLine(lane, startZ, count, spacing = 2.0, arc = false, baseY = 1.02) {
  const progSpd = getProgressionSpeed(rt.distance + Math.max(0, -startZ));
  if (arc) {
    const g = Math.abs(GRAVITY);
    const tAir = (2 * JUMP_VEL) / g;
    const peakH = (JUMP_VEL * JUMP_VEL) / (2 * g);
    const arcLen = Math.max(6.8, progSpd * tAir * 0.9);
    const step = count > 1 ? arcLen / (count - 1) : 0;
    const centerStart = startZ - (count > 1 ? step * (count - 1) * 0.5 : 0);
    const startOffset = centerStart + arcLen * 0.5;
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? i / (count - 1) : 0.5;
      const parabola = 4 * u * (1 - u);
      const y = 0.95 + (peakH - 0.13) * parabola;
      spawnCoin(lane, startOffset - i * step, y);
    }
    return;
  }
  const scaledSpacing = spacing * Math.max(1.0, progSpd / 20);
  for (let i = 0; i < count; i++) {
    spawnCoin(lane, startZ - i * scaledSpacing, baseY);
  }
}

function releasePowerup(p) {
  p.visible = false;
  const id = p.userData.id;
  if (!powerupPools.has(id)) powerupPools.set(id, []);
  powerupPools.get(id).push(p);
}

export function spawnPowerup(lane, z) {
  const pick = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
  const pool = powerupPools.get(pick.id);
  let g = pool ? pool.pop() : null;
  if (!g) {
    g = new THREE.Group();
    if (pick.id === 'mystery') {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), mysteryBoxMat));
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), mats.gold));
    } else {
      const pm = getPowerupMats(pick.color);
      g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), pm.core));
      g.add(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 22), pm.ring));
    }
    g.userData = { ...pick, baseY: 1.25, cullRadius: 1.0 };
    scene.add(g);
  }
  g.visible = true;
  g.position.set(LANES[lane], 1.25, z);
  g.rotation.y = 0;
  powerups.push(g);
}

export function updateCollectibles(dt, now, { onToast, onBoardCount }) {
  const chPerk = getActiveChar().perk;
  const pullActive = rt.magnetTimer > 0 || (rt.activeBoardTimer > 0 && getActiveBoard().id === 'cyber');
  const pullRangeZ = chPerk === 'magnet_bonus' ? -15 : -11;
  const pullLerp = 1 - Math.exp(-dt * (chPerk === 'magnet_bonus' ? 18 : 14));
  const pullLerpY = 1 - Math.exp(-dt * 14);

  for (let i = coins.length - 1; i >= 0; i--) {
    const c = coins[i];
    c.position.z += rt.speed * dt;
    c.rotation.y += 3.2 * dt;
    c.position.y = c.userData.baseY + Math.sin(now * 0.004 + c.userData.phase) * 0.12;
    if (pullActive && c.position.z > pullRangeZ && c.position.z < 3) {
      c.position.x += (rt.playerX - c.position.x) * pullLerp;
      c.position.y += (rt.playerY + 0.9 - c.position.y) * pullLerpY;
    }
    const hitX = Math.abs(c.position.x - rt.playerX) < 0.72;
    const hitZ = Math.abs(c.position.z) < 0.82;
    const hitY = Math.abs(c.position.y - (rt.playerY + 0.88)) < 0.92;
    if (hitX && hitZ && hitY) {
      const coinGain = rt.dailyModifier?.coinMult >= 2 ? 2 : 1;
      rt.runCoins += coinGain;
      save.stats.totalCollected = (save.stats.totalCollected || 0) + coinGain;
      rt.comboTimer = chPerk === 'combo_longer' ? 3.8 : 2.6;
      rt.multiplier = computeComboMultiplier(rt.runCoins);
      rt.maxCombo = Math.max(rt.maxCombo || 1, rt.multiplier);
      rt.score += computeCoinScore(rt.multiplier) * (rt.dailyModifier?.coinMult === 1.5 ? 1.5 : 1);
      sfx.coin(rt.multiplier);
      haptic(8);
      particles.emitCoinPop(c.position);
      releaseCoin(c);
      coins.splice(i, 1);
      continue;
    }
    if (c.position.z > 2.2) {
      releaseCoin(c);
      coins.splice(i, 1);
    }
  }

  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.position.z += rt.speed * dt;
    p.rotation.y += 2.6 * dt;
    const hitPX = Math.abs(p.position.x - rt.playerX) < 0.82;
    const hitPZ = Math.abs(p.position.z) < 0.95;
    const hitPY = Math.abs(p.position.y - (rt.playerY + 0.9)) < 1.05;
    if (hitPX && hitPZ && hitPY) {
      const id = p.userData.id;
      const magDur = 6 + ((save.upgrades.magnet || 1) - 1) * 2.0;
      const snkDur = 6 + ((save.upgrades.sneakers || 1) - 1) * 2.0;
      if (id === 'magnet') rt.magnetTimer = magDur;
      else if (id === 'sneakers') rt.sneakerTimer = snkDur;
      else if (id === 'jetpack') {
        rt.jetpackTimer = 6.0;
        rt.jetpackMaxTime = 6.0;
        rt.jetpackWarnStep = 0;
      } else if (id === 'board') {
        rt.boardsOwned += 1;
        save.boardStock = rt.boardsOwned;
        onBoardCount(rt.boardsOwned);
        persistSave();
      } else if (id === 'mystery') {
        save.stats.boxesOpened = (save.stats.boxesOpened || 0) + 1;
        const r = Math.random();
        if (r < 0.4) {
          rt.runCoins += 25;
          save.totalCoins += 25;
          onToast('جعبه شانس: +۲۵ خرس طلایی! 🎁');
        } else if (r < 0.72) {
          rt.boardsOwned += 2;
          save.boardStock = rt.boardsOwned;
          onBoardCount(rt.boardsOwned);
          onToast('جعبه شانس: +۲ هاوربورد! 🛹');
        } else {
          rt.jetpackTimer = 5.5;
          rt.jetpackMaxTime = 5.5;
          rt.jetpackWarnStep = 0;
          onToast('جعبه شانس: جت‌پک پرواز! 🚀');
        }
        persistSave();
      }
      sfx.powerup();
      haptic([14, 24, 14]);
      spawnBurst(p.position, p.userData.color, 14, 7);
      if (id !== 'mystery') onToast(`${p.userData.label} گرفتی!`);
      releasePowerup(p);
      powerups.splice(i, 1);
      continue;
    }
    if (p.position.z > 2.2) {
      releasePowerup(p);
      powerups.splice(i, 1);
    }
  }
}

export function clearCollectibles() {
  for (let i = coins.length - 1; i >= 0; i--) releaseCoin(coins[i]);
  coins.length = 0;
  for (let i = powerups.length - 1; i >= 0; i--) releasePowerup(powerups[i]);
  powerups.length = 0;
}
