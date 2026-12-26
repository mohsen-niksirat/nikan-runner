/* =========================================================================
   NIKAN RUN — Game Loop, State Machine, Input Wiring & Back-Button Guard
   ========================================================================= */

import * as THREE from 'three';
import { LEVELS, CHARACTER_ROSTER } from '../config.js';
import { CHUNK_LEN, CHUNK_COUNT, WHEEL_PRIZES } from './constants.js';
import { GAMEPLAY_BALANCE, APP_VERSION } from '../config.js';
import {
  save,
  persistSave,
  getTodayKey,
  getDailyChallengeLevel,
  getActiveChar,
  getActiveBoard,
  recordCharRun,
  recordWeeklyProgress,
  recordLevelResult,
  evaluateBadges,
  haptic,
} from '../data/save.js';
import { rt } from './state.js';
import { computeRunScoreDelta, computeStageRank } from './scoring.js';
import { sfx, MUSIC_ORDER, MUSIC_TRACKS } from '../systems/audio.js';
import {
  canvas,
  renderer,
  camera,
  orbit,
  postfx,
  chunks,
  skyTrails,
  finishArch,
  rainLayer,
  petalLayer,
  particles,
  spawnBurst,
  playerRoot,
  characterAnchor,
  shadowMesh,
  hoverboardGroup,
  applyEquippedBoardStyle,
  jetpackGroup,
  jetpackFlames,
  buddyGroup,
  buddyHalo,
  ghostGroup,
  playerSpot,
  danceLight,
  sunLight,
  speedStreaks,
  sharedTime,
  updateMood,
  activeGraphicsPreset,
  applyGraphicsQuality,
  applyChunkLOD,
  prepareFrustum,
  cullEntities,
  updateDynamicResolution,
} from '../world/scene.js';
import { animCtx, playAnim, loadCharacter, ensureFamilyRival } from './animations.js';
import { applyProceduralPose, resetPoseWeights } from './poses.js';
import {
  chaserState,
  resetChaserForStart,
  pushBackChaser,
  engageChaserStumble,
  snapChaserCatch,
  updateChaser,
  updateChaserMixer,
  hideChaser,
} from '../systems/chaser.js';
import { obstacles, spawnPattern, updateDynamicObstacles, clearObstacles } from '../systems/obstacles.js';
import {
  coins,
  powerups,
  spawnCoin,
  spawnCoinLine,
  spawnPowerup,
  updateCollectibles,
  clearCollectibles,
} from '../systems/collectibles.js';
import {
  getProgressionSpeed,
  getEffectiveGround,
  moveLane,
  doJump,
  doSlide,
  activateBoard,
  updateRivalAvoidance,
  updatePlayerMotionAndCollisions,
} from './physics.js';
import {
  dom,
  showToast,
  syncMenuStats,
  syncMusicUI,
  bindSwitch,
  renderLeaderboard,
  renderLevelsGrid,
  renderShop,
  renderMissions,
  renderCharsGrid,
  updateHUD,
  setZoneBadge,
  setBoardCount,
  anyModalOpen,
} from '../ui/overlays.js';

const _vFx = new THREE.Vector3();

function clearEntities() {
  clearObstacles();
  clearCollectibles();
}

export function cycleCharacter(dir) {
  const unlocked = CHARACTER_ROSTER.filter((c) => c.unlockedByDefault);
  if (unlocked.length <= 1) return;
  const idx = unlocked.findIndex((c) => c.id === save.selectedChar);
  const next = unlocked[(idx + dir + unlocked.length) % unlocked.length];
  save.selectedChar = next.id;
  persistSave();
  syncMenuStats();
  loadCharacter(true);
  haptic(14);
}

export function startRun(mode = rt.runMode) {
  sfx.unlock();
  rt.runMode = mode;
  clearEntities();
  rt.state = 'countdown';
  rt.countdownTimer = 2.95;
  rt.countdownLastBeep = 4;
  rt.distance = 0;
  rt.score = 0;
  rt.runCoins = 0;
  rt.dailyModifier = rt.currentLevel.modifier || null;
  rt.envWavePulse = 0;
  rt.nextEnvWaveAt = GAMEPLAY_BALANCE.envWaveIntervalMeters;
  rt.runHits = 0;
  rt.maxCombo = 1;
  rt.nearMissCount = 0;
  rt.nearMissStreak = 0;
  rt.nearMissStreakTimer = 0;
  rt.heroThreads = 0;
  rt.slowMoTimer = 0;
  rt.coyoteTimer = 0;
  rt.slideBuffer = 0;
  rt.speed = rt.runMode === 'stage' ? rt.currentLevel.baseSpeed : 16.5;
  rt.comboTimer = 0;
  rt.multiplier = 1;
  rt.laneIdx = 1;
  rt.laneHopTimer = 0;
  rt.laneHopY = 0;
  rt.laneTurnTimer = 0;
  rt.laneTurnDir = 0;
  rt.lastDx = 0;
  rt.playerX = 0;
  rt.playerY = 0;
  rt.playerVelY = 0;
  rt.groundY = 0;
  rt.isSliding = false;
  rt.slideTimer = 0;
  rt.invulnTimer = 0;
  rt.activeBoardTimer = 0;
  rt.magnetTimer = 0;
  rt.sneakerTimer = 0;
  rt.jetpackTimer = 0;
  rt.jetpackMaxTime = 6.0;
  rt.jetpackWarnStep = 0;
  rt.reviveUsed = false;
  rt.buddyGiftTimer = 12;
  rt.headstartTimer = 4.5;
  const hsBtn = document.getElementById('btn-headstart');
  if (hsBtn) hsBtn.classList.toggle('hidden', save.totalCoins < 100);
  rt.boardsOwned = save.boardStock;
  applyEquippedBoardStyle();
  hoverboardGroup.visible = false;
  hoverboardGroup.rotation.set(0, 0, 0);
  characterAnchor.position.set(0, 0, 0);
  jetpackGroup.visible = false;
  jetpackGroup.rotation.x = 0;
  resetPoseWeights();
  if (rt.dailyModifier) {
    showToast(`مود امروز: ${rt.dailyModifier.name}`);
  }
  if (getActiveChar().perk === 'start_shield') {
    rt.activeBoardTimer = 4.0;
    hoverboardGroup.visible = true;
    showToast('سپر شروعی فرشته فعال شد! 🛡️');
  }
  setBoardCount(rt.boardsOwned);
  finishArch.visible = false;
  rt.camSweepTimer = 0.72;

  resetChaserForStart();

  rt.spawnCursorZ = -26;
  for (let i = 0; i < 6; i++) {
    rt.spawnCursorZ -= spawnPattern(rt.spawnCursorZ, { spawnCoinLine, spawnPowerup });
  }

  dom.menuOverlay.classList.add('hidden');
  dom.levelsOverlay.classList.add('hidden');
  dom.shopOverlay.classList.add('hidden');
  dom.missionsOverlay.classList.add('hidden');
  dom.wheelOverlay.classList.add('hidden');
  dom.leaderboardOverlay.classList.add('hidden');
  dom.charsOverlay.classList.add('hidden');
  dom.gameoverOverlay.classList.add('hidden');
  dom.pauseOverlay.classList.add('hidden');
  dom.photoBar.classList.add('hidden');
  ghostGroup.visible = false;
  rt.rivalDist = 20;
  ensureFamilyRival();
  dom.hud.classList.remove('hidden');
  dom.stageProgressWrap.classList.toggle('hidden', rt.runMode !== 'stage');
  dom.zoneBadge.classList.toggle('hidden', rt.runMode === 'stage');
  dom.hudStageLabel.textContent = `مرحله ${rt.currentLevel.id}`;
  if (dom.hudDistGoal) dom.hudDistGoal.textContent = `0 / ${rt.currentLevel.targetDistance}m`;
  if (dom.hudStageFill) dom.hudStageFill.style.width = '0%';
  dom.touchControls.classList.toggle('hidden', !save.showTouchPad);
  if (dom.jetpackGauge) dom.jetpackGauge.classList.add('hidden');
  if (dom.countdownOverlay) {
    dom.countdownOverlay.classList.remove('hidden');
    if (dom.countdownNum) dom.countdownNum.textContent = '3';
  }
  if (!save.hasSeenSwipeTip && dom.firstRunTip) {
    save.hasSeenSwipeTip = true;
    persistSave();
    dom.firstRunTip.classList.remove('hidden');
    setTimeout(() => dom.firstRunTip && dom.firstRunTip.classList.add('hidden'), 4600);
  }
  orbit.enabled = false;
  // Breathe & look around during the 3-2-1 start countdown before sprinting!
  if (animCtx.isRigged && animCtx.animActions.idle) playAnim('idle', 1.0, 0.16);
  else if (animCtx.isRigged && animCtx.animActions.walk) playAnim('walk', 0.45, 0.16);
}

export function finishStage() {
  rt.state = 'celebrate';
  rt.celebrateTimer = 3.2;
  rt.celebrateConfettiTimer = 0.25;
  dom.hud.classList.add('hidden');
  dom.touchControls.classList.add('hidden');
  rt.jetpackTimer = 0;
  jetpackGroup.visible = false;
  if (dom.jetpackGauge) dom.jetpackGauge.classList.add('hidden');
  if (dom.countdownOverlay) dom.countdownOverlay.classList.add('hidden');
  finishArch.visible = false;
  clearEntities();
  sfx.win();
  haptic([25, 45, 25]);
  const activeChar = getActiveChar();
  spawnBurst(
    new THREE.Vector3(rt.playerX, rt.playerY + 1.8, 0),
    0xffd15c,
    activeChar.noDance ? 14 : 28,
    activeChar.noDance ? 7 : 12
  );
  if (animCtx.isRigged) {
    if (activeChar.noDance) {
      // Dignified calm stance (Short_Breathe_and_Look_Around) instead of dancing
      if (animCtx.animActions.idle) playAnim('idle', 1.0, 0.22);
      else if (animCtx.animActions.walk) playAnim('walk', 0.35, 0.25);
    } else if (animCtx.animActions.dance) {
      playAnim('dance', 1.0, 0.18);
    } else if (animCtx.animActions.walk) {
      playAnim('walk', 0.9, 0.22);
    }
  }

  const earnedStars =
    rt.runCoins >= rt.currentLevel.targetCoins
      ? 3
      : rt.runCoins >= Math.floor(rt.currentLevel.targetCoins * 0.5)
        ? 2
        : 1;
  const rankRes = computeStageRank({
    hits: rt.runHits,
    runCoins: rt.runCoins,
    targetCoins: rt.currentLevel.targetCoins,
    maxCombo: rt.maxCombo,
    nearMisses: rt.nearMissCount,
  });
  const prevStars = save.starsByLevel[rt.currentLevel.id] || 0;
  save.starsByLevel[rt.currentLevel.id] = Math.max(prevStars, earnedStars);
  save.totalCoins += rt.runCoins + rt.currentLevel.rewardCoins;
  if (rankRes.chapterStars > 0) {
    save.chapterStars = (save.chapterStars || 0) + rankRes.chapterStars;
  }
  if (rankRes.rank === 'S') {
    save.stats.rankSCount = (save.stats.rankSCount || 0) + 1;
    spawnBurst(new THREE.Vector3(rt.playerX, rt.playerY + 2.2, 0), 0x48e5ff, 26, 11);
  }
  if (rt.currentLevel.isDaily) {
    save.dailyDoneDate = getTodayKey();
  } else if (rt.currentLevel.id >= save.unlockedLevel && rt.currentLevel.id < LEVELS.length) {
    save.unlockedLevel = rt.currentLevel.id + 1;
  }
  const finalScore = Math.floor(rt.score);
  const isNewBestStage = finalScore > save.bestScore;
  if (isNewBestStage) {
    save.bestScore = finalScore;
    if (save.shareCtaEnabled !== false) rt.showLbShareCta = true;
  }
  const shareUrl = 'https://nikan.mohsen.loc.cc/';
  const starNote = rankRes.chapterStars > 0 ? ` (+${rankRes.chapterStars} ✦)` : '';
  rt.lastShareText = `در نیکان ران رتبهٔ ${rankRes.rank} گرفتم!${starNote} · امتیاز ${finalScore.toLocaleString('en-US')} — مرحله ${rt.currentLevel.id}\n${shareUrl}`;
  recordCharRun(finalScore, true);
  recordLevelResult(rt.currentLevel.id, finalScore, rankRes.rank, rankRes.noHit);
  recordWeeklyProgress({ coins: rt.runCoins, distance: Math.floor(rt.distance), nearMisses: rt.nearMissCount });
  const newBadges = evaluateBadges();
  persistSave();
  syncMenuStats();

  const rankEl = document.getElementById('go-rank');
  if (rankEl) {
    rankEl.textContent =
      rankRes.chapterStars > 0 ? `رتبه ${rankRes.rank} · +${rankRes.chapterStars} ✦` : `رتبه ${rankRes.rank}`;
    rankEl.className = `go-rank rank-${rankRes.rank.replace('+', 'plus').toLowerCase()}`;
    rankEl.classList.remove('hidden');
  }
  if (newBadges.length > 0) showToast(`نشان جدید باز شد: ${newBadges[0].title}!`);

  document.getElementById('go-kicker').textContent = 'STAGE CLEARED!';
  document.getElementById('go-title').textContent = rt.currentLevel.isDaily
    ? 'چالش روزانه کامل شد! 🎉'
    : `مرحله ${rt.currentLevel.id} تکمیل شد!`;
  const starsEl = document.getElementById('go-stars');
  starsEl.textContent = [0, 1, 2].map((i) => (i < earnedStars ? '⭐' : '☆')).join('');
  starsEl.classList.remove('hidden');
  document.getElementById('go-score').textContent = finalScore.toLocaleString('en-US');
  document.getElementById('go-best').textContent = save.bestScore.toLocaleString('en-US');
  document.getElementById('go-dist').textContent = `${Math.floor(rt.distance)}m`;
  document.getElementById('go-coins').textContent = `${rt.runCoins} (+${rt.currentLevel.rewardCoins})`;

  const reviveBtn = document.getElementById('btn-revive');
  if (reviveBtn) reviveBtn.classList.add('hidden');
  document
    .getElementById('btn-next-level')
    .classList.toggle('hidden', rt.currentLevel.isDaily || rt.currentLevel.id >= LEVELS.length);
  showToast('آفرین! 🎉');
}

export function triggerHit(impactPos, fatal = false) {
  if (rt.invulnTimer > 0) return;
  if (rt.activeBoardTimer > 0) {
    rt.activeBoardTimer = 0;
    hoverboardGroup.visible = false;
    rt.invulnTimer = 1.4;
    rt.shakeTimer = 0.28;
    pushBackChaser(14);
    dom.hitFlash.classList.add('active');
    setTimeout(() => dom.hitFlash.classList.remove('active'), 180);
    spawnBurst(impactPos || new THREE.Vector3(rt.playerX, rt.playerY + 0.6, 0), 0x48e5ff, 20, 10);
    sfx.boardBreak();
    showToast('هاوربورد نجاتت داد!');
    return;
  }

  if (!fatal && chaserState.alertTimer <= 0) {
    rt.runHits += 1;
    engageChaserStumble(rt.playerX);
    rt.stumbleRecoilTimer = 0.42;
    rt.invulnTimer = 0.95;
    rt.shakeTimer = 0.32;
    dom.hitFlash.classList.add('active');
    setTimeout(() => dom.hitFlash.classList.remove('active'), 200);
    _vFx.set(rt.playerX, rt.playerY + 0.8, 0);
    spawnBurst(impactPos || _vFx, 0xff4f6d, 14, 8);
    sfx.stumble();
    if (animCtx.isRigged && animCtx.animActions.hit) playAnim('hit', 2.0, 0.06);
    showToast('سرعتت کم شد! سریع فرار کن ⚔️');
    return;
  }

  rt.runHits += 1;
  snapChaserCatch(rt.playerX);
  rt.state = 'gameover';
  rt.shakeTimer = 0.4;
  dom.hitFlash.classList.add('active');
  setTimeout(() => dom.hitFlash.classList.remove('active'), 240);
  spawnBurst(new THREE.Vector3(rt.playerX, rt.playerY + 0.9, 0), 0xff7e57, 22, 10);
  sfx.crash();
  if (animCtx.isRigged && animCtx.animActions.knockdown) playAnim('knockdown', 1.35, 0.1);
  else if (animCtx.isRigged && animCtx.animActions.walk) playAnim('walk', 0.4, 0.25);

  const finalScore = Math.floor(rt.score);
  save.totalCoins += rt.runCoins;
  const isNewRecord = finalScore > save.bestScore;
  if (isNewRecord) {
    save.bestScore = finalScore;
    if (save.shareCtaEnabled !== false) rt.showLbShareCta = true;
  }
  rt.lastShareText = `در نیکان ران امتیاز ${finalScore.toLocaleString('en-US')} زدم! (${Math.floor(rt.distance)}m)\nhttps://nikan.mohsen.loc.cc/`;
  recordCharRun(finalScore, false);
  recordWeeklyProgress({ coins: rt.runCoins, distance: Math.floor(rt.distance), nearMisses: rt.nearMissCount });
  evaluateBadges();
  persistSave();
  syncMenuStats();
  const rankEl = document.getElementById('go-rank');
  if (rankEl) rankEl.classList.add('hidden');

  document.getElementById('go-kicker').textContent = fatal ? 'CRASHED' : 'CAUGHT BY CHASER';
  document.getElementById('go-title').textContent = isNewRecord
    ? 'رکورد جدید! 🎉'
    : fatal
      ? 'برخورد شدید!'
      : 'شکارچی بهت رسید! ⚔️';
  document.getElementById('go-stars').classList.add('hidden');
  document.getElementById('btn-next-level').classList.add('hidden');
  const reviveBtn = document.getElementById('btn-revive');
  if (reviveBtn) reviveBtn.classList.toggle('hidden', rt.reviveUsed || save.totalCoins < 150);
  document.getElementById('go-score').textContent = finalScore.toLocaleString('en-US');
  document.getElementById('go-best').textContent = save.bestScore.toLocaleString('en-US');
  document.getElementById('go-dist').textContent = `${Math.floor(rt.distance)}m`;
  document.getElementById('go-coins').textContent = rt.runCoins.toLocaleString('en-US');

  dom.touchControls.classList.add('hidden');
  if (dom.jetpackGauge) dom.jetpackGauge.classList.add('hidden');
  dom.gameoverOverlay.classList.remove('hidden');
}

export function togglePause() {
  if (rt.state === 'playing' || rt.state === 'countdown') {
    rt.prevState = rt.state;
    rt.state = 'paused';
    if (dom.countdownOverlay) dom.countdownOverlay.classList.add('hidden');
    dom.pauseOverlay.classList.remove('hidden');
    dom.touchControls.classList.add('hidden');
  } else if (rt.state === 'paused') {
    rt.state = rt.prevState === 'countdown' ? 'countdown' : 'playing';
    if (rt.state === 'countdown' && dom.countdownOverlay) dom.countdownOverlay.classList.remove('hidden');
    dom.pauseOverlay.classList.add('hidden');
    dom.touchControls.classList.toggle('hidden', !save.showTouchPad);
  }
}

export function enterPhotoMode() {
  if (rt.state === 'photo') return exitPhotoMode();
  rt.prevState = rt.state;
  rt.state = 'photo';
  dom.hud.classList.add('hidden');
  dom.menuOverlay.classList.add('hidden');
  dom.pauseOverlay.classList.add('hidden');
  dom.touchControls.classList.add('hidden');
  dom.settingsDrawer.classList.add('hidden');
  dom.photoBar.classList.remove('hidden');
  orbit.target.set(rt.playerX, rt.playerY + 0.95, 0);
  orbit.enabled = true;
}

export function exitPhotoMode() {
  orbit.enabled = false;
  dom.photoBar.classList.add('hidden');
  rt.state = rt.prevState === 'playing' ? 'playing' : 'menu';
  if (rt.state === 'playing') {
    dom.hud.classList.remove('hidden');
    dom.touchControls.classList.toggle('hidden', !save.showTouchPad);
  } else {
    dom.menuOverlay.classList.remove('hidden');
  }
}

export function returnToMenu() {
  rt.state = 'menu';
  clearEntities();
  finishArch.visible = false;
  rt.menuPullTime = 0;
  rt.menuOrbitYaw = 0;
  rt.menuOrbitPitch = 0;
  rt.menuOrbitIdleTimer = 0;
  ghostGroup.visible = false;
  sfx.updateAmbience(false, 0, 0);
  rt.laneIdx = 1;
  rt.laneHopTimer = 0;
  rt.laneHopY = 0;
  rt.laneTurnTimer = 0;
  rt.laneTurnDir = 0;
  rt.playerX = 0;
  rt.playerY = 0;
  rt.groundY = 0;
  rt.isSliding = false;
  hoverboardGroup.visible = false;
  hoverboardGroup.rotation.set(0, 0, 0);
  characterAnchor.position.set(0, 0, 0);
  rt.jetpackTimer = 0;
  jetpackGroup.visible = false;
  jetpackGroup.rotation.x = 0;
  if (dom.jetpackGauge) dom.jetpackGauge.classList.add('hidden');
  if (dom.countdownOverlay) dom.countdownOverlay.classList.add('hidden');
  resetPoseWeights();
  orbit.enabled = false;
  dom.hud.classList.add('hidden');
  dom.pauseOverlay.classList.add('hidden');
  dom.gameoverOverlay.classList.add('hidden');
  dom.touchControls.classList.add('hidden');
  dom.menuOverlay.classList.remove('hidden');
  syncMenuStats();
  if (animCtx.isRigged && animCtx.animActions.walk) playAnim('walk', 1.08, 0.25);
}

export function setMusicTrack(id) {
  sfx.unlock();
  save.musicTrack = MUSIC_TRACKS[id] ? id : 'off';
  persistSave();
  sfx.setMusicTrack(save.musicTrack);
  syncMusicUI();
  const tr = MUSIC_TRACKS[save.musicTrack];
  showToast(save.musicTrack === 'off' ? 'موزیک خاموش شد 🔇' : `🎵 ${tr.name}`);
}

export function cycleMusicTrack() {
  const curIdx = MUSIC_ORDER.indexOf(save.musicTrack || 'shuto');
  const next = MUSIC_ORDER[(curIdx + 1) % MUSIC_ORDER.length];
  setMusicTrack(next);
}

let lastTime = null;
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = lastTime === null ? 0 : (now - lastTime) / 1000;
  const realDt = Math.max(0, Math.min(rawDt, 0.05));
  lastTime = now;

  let timeScale = 1.0;
  if (rt.state === 'playing' && rt.slowMoTimer > 0) {
    rt.slowMoTimer = Math.max(0, rt.slowMoTimer - realDt);
    timeScale = GAMEPLAY_BALANCE.heroSlowMoScale;
  }
  const dt = realDt * timeScale;

  updateMood(dt, setZoneBadge);
  if (animCtx.mixer && rt.state !== 'paused') animCtx.mixer.update(dt);
  if (animCtx.rivalMixer && rt.state === 'playing') animCtx.rivalMixer.update(dt);
  if (rt.state !== 'paused' && rt.state !== 'photo') updateChaserMixer(dt);

  const envMove = rt.state === 'playing' ? rt.speed * dt : rt.state === 'menu' ? -1.45 * dt : 0;
  const maxChunkZ = rt.state === 'menu' || rt.state === 'photo' ? CHUNK_LEN * 4.5 : CHUNK_LEN * 1.3;
  const minChunkZ = maxChunkZ - CHUNK_LEN * CHUNK_COUNT;
  for (const ch of chunks) {
    ch.position.z += envMove;
    while (ch.position.z > maxChunkZ) ch.position.z -= CHUNK_LEN * CHUNK_COUNT;
    while (ch.position.z < minChunkZ) ch.position.z += CHUNK_LEN * CHUNK_COUNT;
    if (ch.userData.gantry) {
      const gz = ch.position.z + ch.userData.gantry.position.z;
      ch.userData.gantry.visible = rt.state === 'menu' ? gz < -46 || gz > 12 : gz < -8.5;
    }
  }

  for (const tr of skyTrails) {
    tr.position.z += tr.userData.spd * dt + envMove * 0.2;
    if (tr.position.z > 24) tr.position.z = -185;
    if (tr.position.z < -195) tr.position.z = 18;
  }

  const rPos = rainLayer.pts.geometry.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    let y = rPos.getY(i) - 18 * dt;
    let z = rPos.getZ(i) + envMove * 1.1;
    if (y < 0) y += rainLayer.spreadY;
    if (z > 14) z -= rainLayer.spreadZ;
    rPos.setY(i, y);
    rPos.setZ(i, z);
  }
  rPos.needsUpdate = true;

  const pPos = petalLayer.pts.geometry.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const x = pPos.getX(i) + Math.sin(now * 0.001 + i) * 0.9 * dt;
    let y = pPos.getY(i) - 1.5 * dt;
    let z = pPos.getZ(i) + envMove * 0.85;
    if (y < 0.2) y += petalLayer.spreadY;
    if (z > 14) z -= petalLayer.spreadZ;
    pPos.setX(i, x);
    pPos.setY(i, y);
    pPos.setZ(i, z);
  }
  pPos.needsUpdate = true;

  particles.update(dt);

  sfx.updateMusicContext(now, {
    mood: save.moodMode !== 'auto' ? save.moodMode : rt.currentLevel.mood,
    speed: rt.speed,
    timeScale,
    gameState: rt.state,
    chaserAlertTimer: chaserState.alertTimer,
    activeBoardTimer: rt.activeBoardTimer,
    jetpackTimer: rt.jetpackTimer,
  });
  sfx.updateLoops(now, {
    playing: rt.state === 'playing',
    boardActive: rt.activeBoardTimer > 0,
    jetpackActive: rt.jetpackTimer > 0,
    speed: rt.speed,
  });

  if (rt.state === 'countdown') {
    rt.countdownTimer = Math.max(0, rt.countdownTimer - realDt);
    const step = Math.ceil(rt.countdownTimer);
    if (step !== rt.countdownLastBeep && step >= 1 && step <= 3) {
      rt.countdownLastBeep = step;
      if (dom.countdownNum) {
        dom.countdownNum.textContent = String(step);
        dom.countdownNum.style.animation = 'none';
        void dom.countdownNum.offsetWidth;
        dom.countdownNum.style.animation = 'cdPop 0.6s ease-out';
      }
      sfx.tone(step === 1 ? 784 : 523.25, step === 1 ? 880 : 523.25, 0.12, 'triangle', 0.08);
    }
    playerRoot.visible = true;
    playerRoot.position.set(0, 0, 0);
    shadowMesh.position.set(0, 0.025, 0);
    shadowMesh.scale.setScalar(1);
    shadowMesh.material.opacity = 0.52;
    characterAnchor.position.set(0, 0, 0);
    characterAnchor.rotation.set(0, save.flip180 ? 0 : Math.PI, 0);
    characterAnchor.scale.set(1, 1, 1);
    if (rt.countdownTimer <= 0) {
      rt.state = 'playing';
      if (dom.countdownNum) dom.countdownNum.textContent = 'برو!';
      sfx.tone(659.25, 1046.5, 0.22, 'triangle', 0.1);
      setTimeout(() => {
        if (dom.countdownOverlay && rt.state !== 'countdown') dom.countdownOverlay.classList.add('hidden');
      }, 420);
      if (animCtx.isRigged && animCtx.animActions.run) playAnim('run', 1.0, 0.16);
    }
  } else if (rt.state === 'playing') {
    const activeBoard = rt.activeBoardTimer > 0 ? getActiveBoard() : null;
    const normalSpd = getProgressionSpeed(rt.distance);
    const boardBoost = activeBoard && activeBoard.id === 'volt' ? 1.08 : 1.0;
    const jetBoost = rt.jetpackTimer > 0 ? 1.12 : 1.0;
    if (chaserState.slowdownTimer > 0) {
      chaserState.slowdownTimer -= dt;
      rt.speed = Math.max(11.5, normalSpd * 0.65);
    } else {
      rt.speed += (normalSpd * boardBoost * jetBoost - rt.speed) * (1 - Math.exp(-dt * 3.0));
    }
    rt.distance += rt.speed * dt;
    save.stats.totalDistance = (save.stats.totalDistance || 0) + rt.speed * dt;
    if (rt.distance >= rt.nextEnvWaveAt) {
      rt.nextEnvWaveAt += GAMEPLAY_BALANCE.envWaveIntervalMeters;
      rt.envWavePulse = 1.0;
      sfx.waveAccent();
      showToast('موج باران نور ✨');
    }
    rt.score += computeRunScoreDelta(
      rt.speed,
      dt,
      rt.multiplier,
      activeBoard ? activeBoard.id : null,
      getActiveChar().perk
    );

    buddyGroup.visible = true;
    buddyGroup.position.set(0.88 + Math.sin(now * 0.0022) * 0.12, 1.98 + Math.sin(now * 0.004) * 0.14, 0.12);
    buddyGroup.rotation.y = now * 0.0018;
    const dangerAhead = obstacles.some(
      (o) =>
        o.userData.type === 'tram' &&
        o.userData.oncomingSpeed &&
        Math.abs(o.position.x - rt.playerX) < 1.3 &&
        o.position.z < -4 &&
        o.position.z > -42
    );
    buddyHalo.material = dangerAhead ? buddyHalo.userData.neonA : buddyHalo.userData.neonB;
    rt.buddyGiftTimer -= dt;
    if (rt.buddyGiftTimer <= 0) {
      rt.buddyGiftTimer = 12;
      rt.runCoins += 1;
      save.stats.totalCollected = (save.stats.totalCollected || 0) + 1;
      sfx.coin(2);
      _vFx.set(rt.playerX + 0.85, rt.playerY + 2.0, 0.1);
      spawnBurst(_vFx, 0xffd15c, 6, 4.0);
      showToast('خرس پرنده یک سکه هدیه داد! 🧸');
    }

    if (rt.headstartTimer > 0) {
      rt.headstartTimer -= dt;
      if (rt.headstartTimer <= 0 || rt.jetpackTimer > 0) {
        const hsBtn = document.getElementById('btn-headstart');
        if (hsBtn) hsBtn.classList.add('hidden');
      }
    }

    const speedRatio = Math.max(0, Math.min(1, (rt.speed - 17) / 24));
    sfx.updateAmbience(true, rainLayer.mat.opacity, speedRatio);

    updateRivalAvoidance(dt, now, normalSpd);

    if (rt.playerY <= rt.groundY + 0.08 && !rt.isSliding && rt.groundY === 0) {
      rt.footSplashTimer -= dt;
      if (rt.footSplashTimer <= 0) {
        _vFx.set(rt.playerX + (Math.random() - 0.5) * 0.28, 0.08, 0.2);
        spawnBurst(_vFx, 0xa8e4ff, 2, 2.4);
        rt.footSplashTimer = 0.24;
      }
    }

    updateChaser(dt, rt.speed, rt.playerX, rt.groundY);
    if (chaserState.alertTimer > 0 && chaserState.z < 9.5) {
      rt._chaserStepTimer = (rt._chaserStepTimer || 0) - dt;
      if (rt._chaserStepTimer <= 0) {
        sfx.chaserStep(chaserState.x, rt.playerX, chaserState.z);
        rt._chaserStepTimer = Math.max(0.24, 0.42 - (rt.speed - 16) * 0.008);
      }
    }

    if (rt.runMode === 'stage') {
      const rem = rt.currentLevel.targetDistance - rt.distance;
      if (rem < 95 && rem > -10) {
        finishArch.visible = true;
        finishArch.position.z = -rem;
      }
      if (rem <= 0) finishStage();
    }

    if (rt.comboTimer > 0) {
      rt.comboTimer -= dt;
      if (rt.comboTimer <= 0) rt.multiplier = 1;
    }
    if (rt.invulnTimer > 0) rt.invulnTimer -= dt;
    if (rt.activeBoardTimer > 0) {
      rt.activeBoardTimer -= dt;
      if (activeBoard) {
        particles.emitBoardTrail(rt.playerX, rt.playerY, 0, activeBoard.glowColor);
      }
      if (rt.activeBoardTimer <= 0) {
        hoverboardGroup.visible = false;
        if (animCtx.isRigged && animCtx.animActions.run) playAnim('run', 1.0, 0.16);
        showToast('زمان هاوربورد تموم شد');
      }
    }
    if (rt.magnetTimer > 0) rt.magnetTimer -= dt;
    if (rt.sneakerTimer > 0) rt.sneakerTimer -= dt;
    if (rt.jetpackTimer > 0) {
      rt.jetpackTimer -= dt;
      jetpackGroup.visible = true;
      hoverboardGroup.visible = false; // keep Superman flight clean!
      const isLowJet = rt.jetpackTimer <= 1.6;
      const flamePulse = isLowJet
        ? 0.45 + Math.abs(Math.sin(now * 0.09)) * 0.72
        : 0.85 + Math.sin(now * 0.045) * 0.28 + Math.random() * 0.12;
      for (const fl of jetpackFlames) fl.scale.set(1.0, flamePulse, 1.0);
      if (rt.jetpackTimer <= 1.5 && rt.jetpackWarnStep < 1) {
        rt.jetpackWarnStep = 1;
        sfx.tone(660, 520, 0.09, 'triangle', 0.06);
      } else if (rt.jetpackTimer <= 0.8 && rt.jetpackWarnStep < 2) {
        rt.jetpackWarnStep = 2;
        sfx.tone(580, 440, 0.09, 'triangle', 0.07);
      }
      particles.emitJetpackExhaust(rt.playerX, rt.playerY + 0.34, 0.92);
      rt.jetpackCoinTimer -= dt;
      if (rt.jetpackCoinTimer <= 0) {
        spawnCoin(rt.laneIdx, -42, 4.45);
        rt.jetpackCoinTimer = 0.19;
      }
      if (rt.jetpackTimer <= 0) {
        jetpackGroup.visible = false;
        hoverboardGroup.visible = rt.activeBoardTimer > 0;
        // Soft thruster landing + brief protection so you never drop blind into a tram!
        rt.invulnTimer = Math.max(rt.invulnTimer, 0.95);
        rt.playerVelY = -5;
        _vFx.set(rt.playerX, rt.playerY + 0.4, 0.2);
        spawnBurst(_vFx, 0xffa838, 12, 6.5);
        showToast('جت‌پک تموم شد — فرود نرم!');
      }
    } else {
      jetpackGroup.visible = false;
      hoverboardGroup.visible = rt.activeBoardTimer > 0;
    }

    const dx = updatePlayerMotionAndCollisions(dt, { onHit: triggerHit, onToast: showToast });
    updateDynamicObstacles(dt, now, rt.playerX, (pos) => {
      sfx.deckCrumble();
      _vFx.set(pos.x, 1.45, pos.z);
      spawnBurst(_vFx, 0x48e5ff, 14, 8.5);
    });
    updateCollectibles(dt, now, { onToast: showToast, onBoardCount: setBoardCount });

    rt.spawnCursorZ += rt.speed * dt;
    const stopSpawning = rt.runMode === 'stage' && rt.currentLevel.targetDistance - rt.distance < 95;
    while (rt.spawnCursorZ > -106 && !stopSpawning) {
      rt.spawnCursorZ -= spawnPattern(rt.spawnCursorZ, { spawnCoinLine, spawnPowerup });
    }

    playerRoot.position.set(rt.playerX, rt.playerY + rt.laneHopY, 0);
    const baseRotY = save.flip180 ? 0 : Math.PI;
    const isAirborne = rt.playerY > rt.groundY + 0.14;
    let recoilX = 0;
    let recoilZ = 0;
    if (rt.stumbleRecoilTimer > 0) {
      rt.stumbleRecoilTimer -= dt;
      recoilX = -Math.sin(rt.stumbleRecoilTimer * 24) * 0.22;
      recoilZ = Math.cos(rt.stumbleRecoilTimer * 30) * 0.18;
      if (
        rt.stumbleRecoilTimer <= 0 &&
        animCtx.isRigged &&
        animCtx.activeAction === animCtx.animActions.hit &&
        rt.activeBoardTimer <= 0
      ) {
        playAnim('run', 1.0, 0.14);
      }
    }
    const poseOffsets = applyProceduralPose(
      dt,
      animCtx.characterModel,
      characterAnchor,
      jetpackGroup,
      hoverboardGroup,
      rt,
      !!(animCtx.animActions.slide || animCtx.animActions.slide_roll),
      save.flip180,
      getEffectiveGround()
    );
    characterAnchor.position.set(0, poseOffsets.offsetY || 0, poseOffsets.offsetZ || 0);
    characterAnchor.rotation.y = (isAirborne ? baseRotY : baseRotY - dx * 0.14) + poseOffsets.extraRotY;
    characterAnchor.rotation.z = (isAirborne ? 0 : -dx * 0.1) + recoilZ + poseOffsets.extraRotZ;
    if (isAirborne && !animCtx.animActions.jump && rt.jetpackTimer <= 0 && rt.activeBoardTimer <= 0) {
      characterAnchor.rotation.x = 0.14 + recoilX + poseOffsets.extraRotX;
      characterAnchor.scale.set(0.97, 1.04, 0.97);
    } else {
      characterAnchor.rotation.x = recoilX + poseOffsets.extraRotX;
      characterAnchor.scale.set(1, 1, 1);
    }
    if (animCtx.isRigged && animCtx.animActions.run && animCtx.activeAction === animCtx.animActions.run) {
      animCtx.animActions.run.timeScale = Math.max(1.12, Math.min(1.62, 0.85 + rt.speed * 0.02));
    }

    shadowMesh.position.set(rt.playerX, rt.groundY + 0.025, 0);
    const jumpH = Math.max(0, rt.playerY - rt.groundY);
    shadowMesh.scale.setScalar(Math.max(0.42, 1.0 - jumpH * 0.14));
    shadowMesh.material.opacity = Math.max(0.14, 0.52 - jumpH * 0.1);
    playerRoot.visible = rt.invulnTimer > 0 ? Math.floor(now / 70) % 2 === 0 : true;
    updateHUD(chaserState.alertTimer);
  } else if (rt.state === 'celebrate') {
    hideChaser();
    ghostGroup.visible = false;
    buddyGroup.visible = false;
    hoverboardGroup.visible = false;
    playerRoot.visible = true;
    playerRoot.position.set(rt.playerX, 0, 0);
    shadowMesh.position.set(rt.playerX, 0.025, 0);
    shadowMesh.scale.setScalar(1);
    shadowMesh.material.opacity = 0.52;
    characterAnchor.position.set(0, 0, 0);
    characterAnchor.rotation.set(0, save.flip180 ? Math.PI : 0, 0);
    characterAnchor.scale.set(1, 1, 1);

    const celebrateChar = getActiveChar();
    if (!celebrateChar.noDance) {
      rt.celebrateConfettiTimer -= dt;
      if (rt.celebrateConfettiTimer <= 0) {
        particles.emitConfetti(rt.playerX, 2.7, 0);
        rt.celebrateConfettiTimer = 0.48;
      }
      // Animated party spotlight sweeping during victory dance!
      danceLight.intensity = 3.2 + Math.sin(now * 0.008) * 1.1;
      danceLight.position.set(rt.playerX + Math.sin(now * 0.004) * 2.4, 3.2, 2.4);
      danceLight.color.setHSL((now * 0.00025) % 1, 0.85, 0.65);
    } else {
      // Dignified warm golden spotlight for Legend (no disco confetti)
      danceLight.intensity = 1.9;
      danceLight.position.set(rt.playerX + 1.4, 3.1, 2.6);
      danceLight.color.setHex(0xffd28a);
    }

    rt.celebrateTimer -= dt;
    if (rt.celebrateTimer <= 0) {
      danceLight.intensity = 0;
      rt.state = 'gameover';
      dom.gameoverOverlay.classList.remove('hidden');
    }
  } else if (rt.state === 'menu') {
    danceLight.intensity = 0;
    sfx.updateAmbience(false, 0, 0);
    ghostGroup.visible = false;
    buddyGroup.visible = false;
    hideChaser();
    playerRoot.visible = true;
    playerRoot.position.set(0, 0, 0);
    shadowMesh.position.set(0, 0.025, 0);
    shadowMesh.scale.setScalar(1);
    shadowMesh.material.opacity = 0.52;
    characterAnchor.position.set(0, 0, 0);
    characterAnchor.rotation.set(0, save.flip180 ? Math.PI : 0, 0);
    characterAnchor.scale.set(1, 1, 1);
    rt.menuPullTime += dt;
  } else if (rt.state === 'photo') {
    orbit.update();
  }

  playerSpot.intensity = rt.state === 'menu' ? 1.15 : 1.55;
  playerSpot.position.set(rt.playerX, rt.playerY + (rt.state === 'menu' ? 2.6 : 3.0), rt.state === 'menu' ? 4.2 : 2.2);
  // Keep tight shadow camera strictly centered on player + nearby chaser!
  sunLight.position.set(rt.playerX + 12, 11, -24);
  sunLight.target.position.set(rt.playerX, 0, 1.5);
  sunLight.target.updateMatrixWorld();

  if (rt.state !== 'photo') {
    let targetCamX = rt.playerX * 0.62;
    let targetCamY = rt.playerY + 3.9;
    let targetCamZ = 8.2;
    let targetLookX = rt.playerX * 0.45;
    let targetLookY = rt.playerY + 1.35;
    let targetLookZ = -7;
    let targetFov = 56 + (rt.state === 'playing' ? Math.min(4.5, ((rt.speed - 16) / 14) * 4.5) : 0);

    if (rt.state === 'celebrate') {
      targetCamX = rt.playerX + Math.sin(now * 0.0012) * 1.1;
      targetCamY = 1.65;
      targetCamZ = 4.2;
      targetLookX = rt.playerX;
      targetLookY = 0.95;
      targetLookZ = 0;
      targetFov = 46;
    } else if (rt.state === 'menu') {
      if (!rt.menuOrbitDragging) {
        if (rt.menuOrbitIdleTimer > 0) {
          rt.menuOrbitIdleTimer -= dt;
        } else {
          const ret = 1 - Math.exp(-dt * 3.8);
          rt.menuOrbitYaw += (0 - rt.menuOrbitYaw) * ret;
          rt.menuOrbitPitch += (0 - rt.menuOrbitPitch) * ret;
        }
      }
      const pull = Math.min(1, rt.menuPullTime * 0.08);
      const charH = getActiveChar().targetHeight || 1.2;
      const hExtra = Math.max(0, charH - 1.28);
      const radius = 3.8 + hExtra * 1.45 + pull * 2.2;
      const basePitch = 0.14 + pull * 0.07;
      const yaw =
        rt.menuOrbitYaw + (rt.menuOrbitIdleTimer <= 0 && !rt.menuOrbitDragging ? Math.sin(now * 0.00045) * 0.11 : 0);
      const pitch = Math.max(0.05, Math.min(0.85, basePitch + rt.menuOrbitPitch));
      targetLookY = 0.96 + hExtra * 0.62;
      targetCamX = Math.sin(yaw) * Math.cos(pitch) * radius;
      targetCamY = targetLookY + Math.sin(pitch) * radius;
      targetCamZ = Math.cos(yaw) * Math.cos(pitch) * radius;
      targetLookX = 0;
      targetLookZ = 0;
      targetFov = 46;
    } else if (save.cameraMode === 'close') {
      targetCamY = rt.playerY + 3.0;
      targetCamZ = 6.4;
    } else if (save.cameraMode === 'high') {
      targetCamY = rt.playerY + 5.6;
      targetCamZ = 9.6;
    }

    if (rt.shakeTimer > 0) {
      rt.shakeTimer -= dt;
      targetCamX += (Math.random() - 0.5) * 0.18;
      targetCamY += (Math.random() - 0.5) * 0.12;
    }

    if (rt.camSweepTimer > 0 && rt.state === 'playing') {
      rt.camSweepTimer = Math.max(0, rt.camSweepTimer - dt);
      const t = 1 - rt.camSweepTimer / 0.72;
      const ease = t * t * (3 - 2 * t);
      const arcAngle = ease * Math.PI * 0.5;
      const sweepX = targetCamX + Math.sin(arcAngle * 2) * 3.2 * (1 - ease);
      const sweepY = THREE.MathUtils.lerp(2.0, targetCamY, ease);
      const sweepZ = THREE.MathUtils.lerp(4.6, targetCamZ, ease);
      camera.position.set(sweepX, sweepY, sweepZ);
      camera.fov = THREE.MathUtils.lerp(46, targetFov, ease);
      camera.updateProjectionMatrix();
      camera.lookAt(
        THREE.MathUtils.lerp(0, targetLookX, ease),
        THREE.MathUtils.lerp(1.05, targetLookY, ease),
        THREE.MathUtils.lerp(0, targetLookZ, ease)
      );
    } else {
      const ca = 1 - Math.exp(-dt * 8);
      camera.position.x += (targetCamX - camera.position.x) * ca;
      camera.position.y += (targetCamY - camera.position.y) * ca;
      camera.position.z += (targetCamZ - camera.position.z) * ca;
      camera.fov = Math.max(36, Math.min(72, camera.fov + (targetFov - camera.fov) * (1 - Math.exp(-dt * 5))));
      camera.updateProjectionMatrix();
      camera.lookAt(targetLookX, targetLookY, targetLookZ);
    }
  }

  applyChunkLOD(rt.state === 'menu' || rt.state === 'photo');
  if (rt.state === 'playing') {
    prepareFrustum();
    cullEntities(obstacles);
    cullEntities(coins);
    cullEntities(powerups);
    if (activeGraphicsPreset !== 'low') {
      const streakIntensity = Math.max(0, Math.min(1, (rt.speed - 19) / 10));
      speedStreaks.mat.uniforms.uTime.value = sharedTime.value;
      speedStreaks.mat.uniforms.uIntensity.value = streakIntensity;
      speedStreaks.mesh.visible = streakIntensity > 0.01;
    } else {
      speedStreaks.mesh.visible = false;
    }
  } else {
    speedStreaks.mesh.visible = false;
  }
  updateDynamicResolution(realDt);
  postfx.render();
}

export function startLoop() {
  lastTime = null;
  requestAnimationFrame(animate);
}

export function bindControlsAndEvents() {
  document.querySelectorAll('[data-music]').forEach((btn) => {
    btn.addEventListener('click', () => setMusicTrack(btn.dataset.music));
  });
  document.getElementById('btn-music').addEventListener('click', cycleMusicTrack);
  document.getElementById('btn-pause-music').addEventListener('click', cycleMusicTrack);

  document.querySelectorAll('[data-pose]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pose = btn.dataset.pose;
      const ch = getActiveChar();
      if (pose === 'dance' && ch.noDance) {
        if (animCtx.isRigged && animCtx.animActions.idle) playAnim('idle', 1.0, 0.16);
        showToast('Legend رقص ندارد — حالت باوقار فعال است');
        document
          .querySelectorAll('[data-pose]')
          .forEach((el) => el.classList.toggle('active', el.dataset.pose === 'idle'));
        return;
      }
      if (!animCtx.isRigged || !animCtx.animActions[pose]) return showToast('این انیمیشن برای کاراکتر فعلی موجود نیست');
      playAnim(pose, pose === 'jump' ? ch.jumpTimeScale || 1.2 : 1.0, 0.14);
      if (pose === 'jump' && ch.jumpStartSec) animCtx.animActions.jump.time = ch.jumpStartSec;
      document.querySelectorAll('[data-pose]').forEach((el) => el.classList.toggle('active', el === btn));
    });
  });

  document.querySelectorAll('[data-mood]').forEach((btn) => {
    btn.addEventListener('click', () => {
      save.moodMode = btn.dataset.mood;
      persistSave();
      document
        .querySelectorAll('[data-mood]')
        .forEach((el) => el.classList.toggle('active', el.dataset.mood === save.moodMode));
    });
  });
  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      save.cameraMode = btn.dataset.cam;
      persistSave();
      document.querySelectorAll('[data-cam]').forEach((el) => el.classList.toggle('active', el === btn));
    });
  });
  document.querySelectorAll('[data-quality]').forEach((btn) => {
    btn.addEventListener('click', () => {
      save.graphicsQuality = btn.dataset.quality;
      persistSave();
      const preset = applyGraphicsQuality(save.graphicsQuality);
      sfx.setAudioQuality(preset);
      document.querySelectorAll('[data-quality]').forEach((el) => el.classList.toggle('active', el === btn));
      const label = preset === 'high' ? 'بالا' : preset === 'medium' ? 'متوسط' : 'کم';
      showToast(`کیفیت گرافیک: ${label}`);
    });
  });

  document.getElementById('btn-play').addEventListener('click', () => startRun('stage'));
  document.getElementById('btn-daily').addEventListener('click', () => {
    if (save.dailyDoneDate === getTodayKey()) return showToast('چالش امروز رو انجام دادی! فردا برگرد 📅');
    rt.currentLevel = getDailyChallengeLevel();
    startRun('stage');
  });
  document.getElementById('btn-revive').addEventListener('click', () => {
    if (rt.reviveUsed || save.totalCoins < 150) return;
    save.totalCoins -= 150;
    rt.reviveUsed = true;
    persistSave();
    syncMenuStats();
    rt.state = 'playing';
    rt.invulnTimer = 2.6;
    pushBackChaser(15);
    dom.gameoverOverlay.classList.add('hidden');
    dom.touchControls.classList.toggle('hidden', !save.showTouchPad);
    spawnBurst(new THREE.Vector3(rt.playerX, rt.playerY + 1.0, 0), 0x48e5ff, 26, 12);
    sfx.powerup();
    haptic([20, 40, 20]);
    if (animCtx.isRigged && animCtx.animActions.run) playAnim('run', 1.0, 0.14);
    showToast('برگشتی به بازی! ❤️');
  });
  document.getElementById('btn-endless').addEventListener('click', () => startRun('endless'));
  document.getElementById('btn-retry').addEventListener('click', () => startRun(rt.runMode));
  document.getElementById('btn-next-level').addEventListener('click', () => {
    const next = LEVELS.find((x) => x.id === rt.currentLevel.id + 1);
    if (next) rt.currentLevel = next;
    startRun('stage');
  });
  document.getElementById('btn-pause-restart').addEventListener('click', () => startRun(rt.runMode));
  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.getElementById('btn-pause-menu').addEventListener('click', returnToMenu);
  document.getElementById('btn-go-menu').addEventListener('click', returnToMenu);
  document.getElementById('btn-photo').addEventListener('click', enterPhotoMode);
  document.getElementById('btn-menu-photo').addEventListener('click', enterPhotoMode);
  document.getElementById('btn-exit-photo').addEventListener('click', exitPhotoMode);
  document
    .getElementById('btn-board')
    .addEventListener('click', () => activateBoard({ onToast: showToast, onBoardCount: setBoardCount }));
  document.getElementById('btn-headstart').addEventListener('click', () => {
    if (rt.state !== 'playing' || rt.headstartTimer <= 0 || rt.jetpackTimer > 0 || save.totalCoins < 100) return;
    save.totalCoins -= 100;
    persistSave();
    syncMenuStats();
    rt.headstartTimer = 0;
    rt.jetpackTimer = 5.5;
    rt.jetpackMaxTime = 5.5;
    rt.jetpackWarnStep = 0;
    const hsBtn = document.getElementById('btn-headstart');
    if (hsBtn) hsBtn.classList.add('hidden');
    sfx.powerup();
    haptic([20, 40, 20]);
    spawnBurst(new THREE.Vector3(rt.playerX, rt.playerY + 1.0, 0), 0xffb347, 18, 9);
    showToast('شروع سریع جت‌پکی! 🚀');
  });

  document.querySelectorAll('.tab-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.unlock();
      sfx.uiClick();
    });
  });

  document.getElementById('btn-open-levels').addEventListener('click', () => {
    renderLevelsGrid(() => startRun('stage'));
    dom.levelsOverlay.classList.remove('hidden');
  });
  document
    .getElementById('btn-close-levels')
    .addEventListener('click', () => dom.levelsOverlay.classList.add('hidden'));

  document.getElementById('btn-open-shop').addEventListener('click', () => {
    renderShop();
    dom.shopOverlay.classList.remove('hidden');
  });
  document.getElementById('btn-close-shop').addEventListener('click', () => dom.shopOverlay.classList.add('hidden'));
  document.getElementById('btn-buy-board-charge').addEventListener('click', () => {
    if (save.totalCoins < 60) return showToast('سکه کافی نداری!');
    save.totalCoins -= 60;
    save.boardStock += 1;
    rt.boardsOwned = save.boardStock;
    setBoardCount(rt.boardsOwned);
    persistSave();
    syncMenuStats();
    renderShop();
    sfx.coin(5);
    haptic(14);
    showToast('+۱ شارژ هاوربورد خریداری شد!');
  });

  document.getElementById('btn-open-missions').addEventListener('click', () => {
    renderMissions();
    dom.missionsOverlay.classList.remove('hidden');
  });
  document
    .getElementById('btn-close-missions')
    .addEventListener('click', () => dom.missionsOverlay.classList.add('hidden'));

  document.getElementById('btn-open-wheel').addEventListener('click', () => {
    const doneToday = save.wheelDate === getTodayKey();
    document.getElementById('btn-spin-wheel').disabled = doneToday;
    document.getElementById('btn-spin-wheel').textContent = doneToday ? 'فردا دوباره بیا ✓' : 'چرخاندن چرخ 🎡';
    dom.wheelOverlay.classList.remove('hidden');
  });
  document.getElementById('btn-close-wheel').addEventListener('click', () => dom.wheelOverlay.classList.add('hidden'));
  document.getElementById('btn-spin-wheel').addEventListener('click', () => {
    if (rt.wheelSpinning || save.wheelDate === getTodayKey()) return;
    sfx.unlock();
    rt.wheelSpinning = true;
    const pickIdx = Math.floor(Math.random() * WHEEL_PRIZES.length);
    const prize = WHEEL_PRIZES[pickIdx];
    const sliceCenter = pickIdx * 60 + 30;
    rt.wheelAngle += 360 * 5 + (360 - sliceCenter);
    document.getElementById('lucky-wheel').style.transform = `rotate(${rt.wheelAngle}deg)`;
    document.getElementById('btn-spin-wheel').disabled = true;
    document.getElementById('wheel-result').textContent = 'در حال چرخش...';
    sfx.scheduleWheelSpin(3.15);
    setTimeout(() => {
      rt.wheelSpinning = false;
      save.wheelDate = getTodayKey();
      save.totalCoins += prize.coins;
      save.boardStock += prize.boards;
      rt.boardsOwned = save.boardStock;
      setBoardCount(rt.boardsOwned);
      persistSave();
      syncMenuStats();
      document.getElementById('wheel-result').textContent = `تبریک! برنده شدی: ${prize.label}`;
      document.getElementById('btn-spin-wheel').textContent = 'فردا دوباره بیا ✓';
      sfx.win();
      haptic([20, 35, 20]);
      showToast(prize.label);
    }, 3250);
  });

  document.getElementById('btn-open-board').addEventListener('click', () => {
    renderLeaderboard();
    dom.leaderboardOverlay.classList.remove('hidden');
  });
  document
    .getElementById('btn-close-board')
    .addEventListener('click', () => dom.leaderboardOverlay.classList.add('hidden'));

  document.getElementById('btn-char-prev').addEventListener('click', () => cycleCharacter(-1));
  document.getElementById('btn-char-next').addEventListener('click', () => cycleCharacter(1));

  document.getElementById('btn-open-chars').addEventListener('click', () => {
    renderCharsGrid(() => {
      syncMenuStats();
      loadCharacter(true);
    });
    dom.charsOverlay.classList.remove('hidden');
  });
  document.getElementById('btn-close-chars').addEventListener('click', () => dom.charsOverlay.classList.add('hidden'));

  const dismissWhatsNew = () => {
    save.lastSeenVersion = APP_VERSION;
    persistSave();
    if (dom.whatsNewOverlay) dom.whatsNewOverlay.classList.add('hidden');
  };
  document.getElementById('btn-close-whatsnew')?.addEventListener('click', dismissWhatsNew);
  document.getElementById('btn-dismiss-whatsnew')?.addEventListener('click', dismissWhatsNew);

  document.getElementById('btn-snap').addEventListener('click', () => {
    postfx.render();
    const a = document.createElement('a');
    a.download = `nikan-run-${Date.now()}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast('عکس ذخیره شد!');
  });

  document
    .getElementById('btn-settings')
    .addEventListener('click', () => dom.settingsDrawer.classList.toggle('hidden'));
  document
    .getElementById('btn-close-settings')
    .addEventListener('click', () => dom.settingsDrawer.classList.add('hidden'));

  bindSwitch('toggle-audio', save.audioEnabled, (v) => {
    save.audioEnabled = v;
    sfx.setSfxEnabled(v);
  });
  bindSwitch('toggle-game-only-audio', save.gameOnlyAudio, (v) => {
    save.gameOnlyAudio = v;
    sfx.setGameOnlyAudio(v);
  });
  const bindSlider = (id, valId, initial, onInput) => {
    const el = document.getElementById(id);
    const valEl = document.getElementById(valId);
    if (!el || !valEl) return;
    const pct = Math.round(initial * 100);
    el.value = String(pct);
    valEl.textContent = `${pct}%`;
    el.addEventListener('input', () => {
      const next = Number(el.value) / 100;
      valEl.textContent = `${Math.round(next * 100)}%`;
      onInput(next);
      persistSave();
    });
  };
  bindSlider('vol-master', 'vol-master-val', save.masterVolume, (v) => {
    save.masterVolume = v;
    sfx.setMasterVolume(v);
  });
  bindSlider('vol-music', 'vol-music-val', save.musicVolume, (v) => {
    save.musicVolume = v;
    sfx.setMusicVolume(v);
  });
  bindSlider('vol-sfx', 'vol-sfx-val', save.sfxVolume, (v) => {
    save.sfxVolume = v;
    sfx.setSfxVolume(v);
  });
  const swipeEl = document.getElementById('swipe-threshold');
  const swipeValEl = document.getElementById('swipe-threshold-val');
  if (swipeEl && swipeValEl) {
    const initSw = save.swipeThreshold || 22;
    swipeEl.value = String(initSw);
    swipeValEl.textContent = `${initSw}px`;
    swipeEl.addEventListener('input', () => {
      const next = Math.max(14, Math.min(44, Math.round(Number(swipeEl.value) || 22)));
      save.swipeThreshold = next;
      swipeValEl.textContent = `${next}px`;
      persistSave();
    });
  }
  const shareResult = async () => {
    const shareUrl = 'https://nikan.mohsen.loc.cc/';
    const text =
      rt.lastShareText || `بهترین امتیاز من در نیکان ران: ${save.bestScore.toLocaleString('en-US')} 🏆\n${shareUrl}`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'نیکان ران — NIKAN RUN', text, url: shareUrl });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        showToast('نتیجه و لینک بازی کپی شد! 📋');
        return;
      }
    } catch {
      /* fallback below */
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('نتیجه و لینک بازی کپی شد! 📋');
    } catch {
      showToast('لینک بازی: nikan.mohsen.loc.cc');
    }
    document.body.removeChild(ta);
  };
  document.getElementById('btn-share-result')?.addEventListener('click', shareResult);
  document.getElementById('lb-share-cta')?.addEventListener('click', () => {
    rt.showLbShareCta = false;
    const btn = document.getElementById('lb-share-cta');
    if (btn) btn.classList.add('hidden');
    shareResult();
  });

  bindSwitch('toggle-facing', save.flip180, (v) => {
    save.flip180 = v;
  });
  bindSwitch('toggle-pad', save.showTouchPad, (v) => {
    save.showTouchPad = v;
    if (rt.state === 'playing') dom.touchControls.classList.toggle('hidden', !v);
  });
  bindSwitch('toggle-share-cta', save.shareCtaEnabled !== false, (v) => {
    save.shareCtaEnabled = v;
    if (!v) rt.showLbShareCta = false;
  });

  document.querySelectorAll('.pad-btn').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sfx.unlock();
      const a = btn.dataset.act;
      if (a === 'left') moveLane(-1);
      if (a === 'right') moveLane(1);
      if (a === 'up') doJump(showToast);
      if (a === 'down') doSlide(showToast);
    });
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
    if (k === 'escape') {
      if (rt.state === 'photo') exitPhotoMode();
      else if (rt.state === 'playing' || rt.state === 'countdown' || rt.state === 'paused') togglePause();
      return;
    }
    if (k === 'p') return enterPhotoMode();
    if (k === 'm') return cycleMusicTrack();
    if ((k === 'enter' || k === ' ') && !anyModalOpen() && (rt.state === 'menu' || rt.state === 'gameover')) {
      return startRun(rt.runMode);
    }
    if (rt.state !== 'playing') return;
    if (k === 'a' || k === 'arrowleft') moveLane(-1);
    if (k === 'd' || k === 'arrowright') moveLane(1);
    if (k === 'w' || k === 'arrowup' || k === ' ') doJump(showToast);
    if (k === 's' || k === 'arrowdown') doSlide(showToast);
    if (k === 'h') activateBoard({ onToast: showToast, onBoardCount: setBoardCount });
  });

  let touchStartX = 0;
  let touchStartY = 0;
  let lastTapTime = 0;
  let activeSwipeId = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (rt.state === 'menu') {
      rt.menuOrbitDragging = true;
      rt.menuOrbitLastX = e.clientX;
      rt.menuOrbitLastY = e.clientY;
      rt.menuOrbitIdleTimer = 2.0;
      return;
    }
    if (rt.state !== 'playing') return;
    sfx.unlock();
    activeSwipeId = e.pointerId;
    touchStartX = e.clientX;
    touchStartY = e.clientY;
    const now = performance.now();
    if (now - lastTapTime < 260) activateBoard({ onToast: showToast, onBoardCount: setBoardCount });
    lastTapTime = now;
  });
  window.addEventListener('pointermove', (e) => {
    if (rt.state === 'menu' && rt.menuOrbitDragging) {
      const dx = e.clientX - rt.menuOrbitLastX;
      const dy = e.clientY - rt.menuOrbitLastY;
      rt.menuOrbitLastX = e.clientX;
      rt.menuOrbitLastY = e.clientY;
      rt.menuOrbitYaw = Math.max(-0.85, Math.min(0.85, rt.menuOrbitYaw - dx * 0.0085));
      rt.menuOrbitPitch = Math.max(-0.18, Math.min(0.62, rt.menuOrbitPitch + dy * 0.006));
      rt.menuOrbitIdleTimer = 2.0;
    }
  });
  const endSwipe = (e) => {
    if (rt.state === 'menu') {
      rt.menuOrbitDragging = false;
      rt.menuOrbitIdleTimer = 2.0;
      return;
    }
    if (activeSwipeId === null || (e.pointerId !== undefined && e.pointerId !== activeSwipeId)) return;
    activeSwipeId = null;
    if (rt.state !== 'playing') return;
    const dx = e.clientX - touchStartX;
    const dy = e.clientY - touchStartY;
    if (Math.hypot(dx, dy) < (save.swipeThreshold || 22)) return;
    if (Math.abs(dx) > Math.abs(dy)) moveLane(dx > 0 ? 1 : -1);
    else if (dy < 0) doJump(showToast);
    else doSlide(showToast);
  };
  window.addEventListener('pointerup', endSwipe);
  window.addEventListener('pointercancel', () => {
    activeSwipeId = null;
    rt.menuOrbitDragging = false;
    rt.menuOrbitIdleTimer = 2.0;
  });

  document.addEventListener('visibilitychange', () => {
    sfx.handleVisibility(document.hidden);
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    postfx.setSize(window.innerWidth, window.innerHeight);
  });
}

let guardArmed = false;
function pushGuardState() {
  if (guardArmed) return;
  try {
    history.pushState({ nikanGuard: true }, '', window.location.href);
    guardArmed = true;
  } catch {
    /* ignore */
  }
}

export function registerBackGuard() {
  pushGuardState();
  document.getElementById('btn-exit-stay').addEventListener('click', () => {
    dom.exitOverlay.classList.add('hidden');
    pushGuardState();
  });
  document.getElementById('btn-exit-confirm').addEventListener('click', () => {
    rt.allowExit = true;
    dom.exitOverlay.classList.add('hidden');
    if (guardArmed) {
      guardArmed = false;
      history.go(-2);
    } else {
      history.back();
    }
  });

  window.addEventListener('popstate', () => {
    guardArmed = false;
    if (rt.allowExit) return;
    const overlays = [
      dom.settingsDrawer,
      dom.levelsOverlay,
      dom.shopOverlay,
      dom.missionsOverlay,
      dom.wheelOverlay,
      dom.leaderboardOverlay,
      dom.charsOverlay,
      dom.exitOverlay,
      dom.whatsNewOverlay,
    ];
    for (const el of overlays) {
      if (!el.classList.contains('hidden')) {
        el.classList.add('hidden');
        return pushGuardState();
      }
    }
    if (rt.state === 'photo') {
      exitPhotoMode();
      return pushGuardState();
    }
    if (rt.state === 'playing' || rt.state === 'countdown') {
      togglePause();
      return pushGuardState();
    }
    if (rt.state === 'paused' || rt.state === 'gameover') {
      returnToMenu();
      return pushGuardState();
    }
    dom.exitOverlay.classList.remove('hidden');
  });
}
