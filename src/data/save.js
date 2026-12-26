/* =========================================================================
   NIKAN RUN — Persistent Local Storage Save, Schema Migrations & Helpers
   ========================================================================= */

import { LEVELS, CHARACTER_ROSTER, HOVERBOARDS, DAILY_MODIFIERS, ACHIEVEMENTS } from '../config.js';
import { SAVE_KEY, MOOD_ORDER } from '../core/constants.js';

export const CURRENT_SAVE_VERSION = 3;
export const LEGACY_SAVE_KEYS = ['nikan_run_save_v1'];
const VALID_MUSIC = ['shuto', 'sunset', 'arcade', 'off'];
const VALID_MOODS = ['auto', 'dusk', 'night', 'mist', 'sunset', 'cyber'];
const VALID_CAMS = ['cinematic', 'close', 'high'];
const VALID_QUALITY = ['auto', 'high', 'medium', 'low'];

function toFiniteNonNeg(val, fallback = 0) {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : fallback;
}

function toSafeObj(val) {
  return val && typeof val === 'object' && !Array.isArray(val) ? val : {};
}

export function createDefaultSave() {
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    bestScore: 0,
    totalCoins: 0,
    chapterStars: 0,
    unlockedLevel: 1,
    starsByLevel: {},
    levelBestScores: {},
    selectedChar: CHARACTER_ROSTER[0].id,
    selectedSkinByChar: {},
    moodMode: 'auto',
    cameraMode: 'cinematic',
    graphicsQuality: 'auto',
    audioEnabled: true,
    masterVolume: 0.85,
    musicVolume: 0.7,
    sfxVolume: 0.85,
    gameOnlyAudio: false,
    musicTrack: 'shuto',
    swipeThreshold: 22,
    showTouchPad: true,
    flip180: false,
    ownedBoards: ['cyber'],
    equippedBoard: 'cyber',
    ownedDances: ['default'],
    equippedDance: 'default',
    boardStock: 2,
    upgrades: { magnet: 1, sneakers: 1, board: 1 },
    stats: {
      totalCollected: 0,
      boardsUsed: 0,
      totalDistance: 0,
      boxesOpened: 0,
      rankSCount: 0,
      heroThreads: 0,
    },
    claimedMissions: [],
    weeklyKey: '',
    weeklyStats: { coins: 0, distance: 0, nearMisses: 0 },
    claimedWeekly: [],
    earnedBadges: [],
    charStats: {},
    dailyDoneDate: '',
    wheelDate: '',
    lastSeenVersion: '',
    hasSeenSwipeTip: false,
    shareCtaEnabled: true,
  };
}

export function migrateSave(rawParsed) {
  const defaults = createDefaultSave();
  if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
    return defaults;
  }

  let data = { ...rawParsed };
  let version = typeof data.saveVersion === 'number' && Number.isInteger(data.saveVersion) ? data.saveVersion : 1;

  // Migration v1 -> v2: introduce shop/boards/missions/leaderboard defaults while preserving legacy progress
  if (version < 2) {
    data = {
      ...data,
      saveVersion: 2,
      ownedBoards: Array.isArray(data.ownedBoards) && data.ownedBoards.length ? data.ownedBoards : ['cyber'],
      equippedBoard: typeof data.equippedBoard === 'string' ? data.equippedBoard : 'cyber',
      boardStock: typeof data.boardStock === 'number' ? data.boardStock : 2,
      upgrades: { magnet: 1, sneakers: 1, board: 1, ...toSafeObj(data.upgrades) },
      stats: { totalCollected: 0, boardsUsed: 0, totalDistance: 0, boxesOpened: 0, ...toSafeObj(data.stats) },
      claimedMissions: Array.isArray(data.claimedMissions) ? data.claimedMissions : [],
      charStats: toSafeObj(data.charStats),
      dailyDoneDate: typeof data.dailyDoneDate === 'string' ? data.dailyDoneDate : '',
      wheelDate: typeof data.wheelDate === 'string' ? data.wheelDate : '',
    };
    version = 2;
  }

  // Migration v2 -> v3: add cross-character dances, music track validation & strict numeric/enum sanitization
  if (version < 3) {
    const ownedBoards = Array.isArray(data.ownedBoards)
      ? [...new Set(['cyber', ...data.ownedBoards.filter((x) => typeof x === 'string')])]
      : ['cyber'];
    const ownedDances = Array.isArray(data.ownedDances)
      ? [...new Set(['default', ...data.ownedDances.filter((x) => typeof x === 'string')])]
      : ['default'];
    const up = toSafeObj(data.upgrades);
    const st = toSafeObj(data.stats);
    const legacyCoins = toFiniteNonNeg(data.coins, 0);

    data = {
      ...defaults,
      ...data,
      saveVersion: 3,
      bestScore: toFiniteNonNeg(data.bestScore, 0),
      totalCoins: toFiniteNonNeg(data.totalCoins, legacyCoins),
      unlockedLevel: Math.max(1, Math.min(LEVELS.length, Math.floor(toFiniteNonNeg(data.unlockedLevel, 1)) || 1)),
      starsByLevel: toSafeObj(data.starsByLevel),
      selectedChar: CHARACTER_ROSTER.some((c) => c.id === data.selectedChar)
        ? data.selectedChar
        : CHARACTER_ROSTER[0].id,
      moodMode: VALID_MOODS.includes(data.moodMode) ? data.moodMode : 'auto',
      cameraMode: VALID_CAMS.includes(data.cameraMode) ? data.cameraMode : 'cinematic',
      graphicsQuality: VALID_QUALITY.includes(data.graphicsQuality) ? data.graphicsQuality : 'auto',
      audioEnabled: data.audioEnabled !== false,
      masterVolume: Math.min(1, toFiniteNonNeg(data.masterVolume, 0.85)),
      musicVolume: Math.min(1, toFiniteNonNeg(data.musicVolume, 0.7)),
      sfxVolume: Math.min(1, toFiniteNonNeg(data.sfxVolume, 0.85)),
      gameOnlyAudio: !!data.gameOnlyAudio,
      musicTrack: VALID_MUSIC.includes(data.musicTrack) ? data.musicTrack : 'shuto',
      showTouchPad: data.showTouchPad !== false,
      flip180: !!data.flip180,
      ownedBoards,
      equippedBoard: ownedBoards.includes(data.equippedBoard) ? data.equippedBoard : 'cyber',
      ownedDances,
      equippedDance: ownedDances.includes(data.equippedDance) ? data.equippedDance : 'default',
      boardStock: Math.floor(toFiniteNonNeg(data.boardStock, 2)),
      upgrades: {
        magnet: Math.max(1, Math.min(5, Math.floor(toFiniteNonNeg(up.magnet, 1)) || 1)),
        sneakers: Math.max(1, Math.min(5, Math.floor(toFiniteNonNeg(up.sneakers, 1)) || 1)),
        board: Math.max(1, Math.min(5, Math.floor(toFiniteNonNeg(up.board, 1)) || 1)),
      },
      stats: {
        totalCollected: toFiniteNonNeg(st.totalCollected, 0),
        boardsUsed: toFiniteNonNeg(st.boardsUsed, 0),
        totalDistance: toFiniteNonNeg(st.totalDistance, 0),
        boxesOpened: toFiniteNonNeg(st.boxesOpened, 0),
      },
      claimedMissions: Array.isArray(data.claimedMissions)
        ? data.claimedMissions.filter((x) => typeof x === 'string')
        : [],
      charStats: toSafeObj(data.charStats),
      dailyDoneDate: typeof data.dailyDoneDate === 'string' ? data.dailyDoneDate : '',
      wheelDate: typeof data.wheelDate === 'string' ? data.wheelDate : '',
    };
  }

  return {
    ...defaults,
    ...data,
    chapterStars: toFiniteNonNeg(data.chapterStars, 0),
    swipeThreshold: Math.max(14, Math.min(44, Math.round(toFiniteNonNeg(data.swipeThreshold, 22)) || 22)),
    unlockedLevel: Math.max(1, Math.min(LEVELS.length, Math.floor(toFiniteNonNeg(data.unlockedLevel, 1)) || 1)),
    levelBestScores: toSafeObj(data.levelBestScores),
    upgrades: { ...defaults.upgrades, ...toSafeObj(data.upgrades) },
    stats: { ...defaults.stats, ...toSafeObj(data.stats) },
    weeklyStats: { ...defaults.weeklyStats, ...toSafeObj(data.weeklyStats) },
    claimedWeekly: Array.isArray(data.claimedWeekly) ? data.claimedWeekly.filter((x) => typeof x === 'string') : [],
    earnedBadges: Array.isArray(data.earnedBadges) ? data.earnedBadges.filter((x) => typeof x === 'string') : [],
    selectedSkinByChar: sanitizeSkinMap(data.selectedSkinByChar),
    lastSeenVersion: typeof data.lastSeenVersion === 'string' ? data.lastSeenVersion : '',
    hasSeenSwipeTip: !!data.hasSeenSwipeTip,
    shareCtaEnabled: data.shareCtaEnabled !== false,
  };
}

export function loadSave(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== 'function') {
    return createDefaultSave();
  }

  let raw = null;
  let sourceKey = SAVE_KEY;
  try {
    raw = storage.getItem(SAVE_KEY);
    if (!raw) {
      for (const legacyKey of LEGACY_SAVE_KEYS) {
        const legacyRaw = storage.getItem(legacyKey);
        if (legacyRaw) {
          raw = legacyRaw;
          sourceKey = legacyKey;
          break;
        }
      }
    }
  } catch (err) {
    console.warn('[nikan-save] Could not read localStorage; using default save.', err);
    return createDefaultSave();
  }

  if (!raw) {
    return createDefaultSave();
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.warn(`[nikan-save] Corrupted JSON in "${sourceKey}"; falling back to defaults.`, err);
    return createDefaultSave();
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    console.warn(`[nikan-save] Unexpected save payload type in "${sourceKey}"; falling back to defaults.`);
    return createDefaultSave();
  }

  const prevVersion = typeof parsed.saveVersion === 'number' ? parsed.saveVersion : 1;
  const migrated = migrateSave(parsed);

  if (prevVersion < CURRENT_SAVE_VERSION || sourceKey !== SAVE_KEY) {
    try {
      storage.setItem(SAVE_KEY, JSON.stringify(migrated));
      console.info(`[nikan-save] Migrated save from "${sourceKey}" (v${prevVersion}) to v${CURRENT_SAVE_VERSION}.`);
    } catch (err) {
      console.warn('[nikan-save] Could not persist migrated save.', err);
    }
  }

  return migrated;
}

export const save = loadSave();

export function persistSave(target = save, storage = globalThis.localStorage) {
  try {
    if (storage && typeof storage.setItem === 'function') {
      storage.setItem(SAVE_KEY, JSON.stringify(target));
    }
  } catch (err) {
    console.warn('[nikan-save] Could not persist save (quota or storage blocked).', err);
  }
}

export function getTodayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Computes the Saturday-anchored week key (Persian/Iranian week starts on Saturday).
 * JS getDay(): 0=Sun..5=Fri, 6=Sat -> daysSinceSaturday = (day + 1) % 7
 */
export function getPersianWeekKey(date = new Date()) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceSat = (copy.getDay() + 1) % 7;
  copy.setDate(copy.getDate() - daysSinceSat);
  return `SAT-${getTodayKey(copy)}`;
}

export function syncWeeklyReset(target = save, date = new Date()) {
  const key = getPersianWeekKey(date);
  if (target.weeklyKey !== key) {
    target.weeklyKey = key;
    target.weeklyStats = { coins: 0, distance: 0, nearMisses: 0 };
    target.claimedWeekly = [];
    return true;
  }
  return false;
}

export function recordWeeklyProgress({ coins = 0, distance = 0, nearMisses = 0 }, target = save) {
  syncWeeklyReset(target);
  target.weeklyStats.coins = (target.weeklyStats.coins || 0) + Math.max(0, coins);
  target.weeklyStats.distance = (target.weeklyStats.distance || 0) + Math.max(0, distance);
  target.weeklyStats.nearMisses = (target.weeklyStats.nearMisses || 0) + Math.max(0, nearMisses);
}

export function recordLevelResult(levelId, score, rank, noHit, target = save) {
  if (!levelId || levelId < 1) return;
  const prev = target.levelBestScores[levelId];
  if (!prev || score > prev.score) {
    target.levelBestScores[levelId] = { score, rank, noHit: !!noHit };
  } else if (noHit && !prev.noHit) {
    target.levelBestScores[levelId].noHit = true;
  }
}

export function evaluateBadges(target = save) {
  const owned = new Set(target.earnedBadges || []);
  const newlyEarned = [];
  for (const a of ACHIEVEMENTS) {
    if (owned.has(a.id)) continue;
    let met = false;
    if (a.type === 'first_win') met = target.unlockedLevel > 1 || Object.keys(target.starsByLevel).length > 0;
    else if (a.type === 'bestScore') met = target.bestScore >= a.target;
    else if (a.type === 'unlockedLevel') met = target.unlockedLevel >= a.target;
    else if (a.type === 'stat') met = (target.stats[a.statKey] || 0) >= a.target;
    if (met) {
      owned.add(a.id);
      newlyEarned.push(a);
    }
  }
  target.earnedBadges = [...owned];
  return newlyEarned;
}

export function getDailyChallengeLevel(key = getTodayKey()) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  const mood = MOOD_ORDER[hash % MOOD_ORDER.length];
  const modifier = DAILY_MODIFIERS[hash % DAILY_MODIFIERS.length];
  const dist = 360 + (hash % 4) * 90;
  const coinsGoal = 30 + (hash % 4) * 10;
  return {
    id: 0,
    isDaily: true,
    chapter: 'چالش روزانه',
    name: `${modifier.name} · ${key}`,
    desc: modifier.desc,
    mood,
    modifier,
    targetDistance: dist,
    targetCoins: coinsGoal,
    baseSpeed: 15.8 + (modifier.speedAdd || 0),
    maxSpeed: 27.5 + (modifier.speedAdd || 0),
    difficulty: Math.min(1.0, 0.72 * (modifier.densityMult || 1)),
    rewardCoins: Math.round(180 * Math.max(1, modifier.coinMult || 1) * 0.85),
  };
}

function sanitizeSkinMap(raw) {
  const obj = toSafeObj(raw);
  const out = {};
  for (const ch of CHARACTER_ROSTER) {
    if (!Array.isArray(ch.skins) || ch.skins.length === 0) continue;
    const requested = obj[ch.id];
    if (typeof requested === 'string' && ch.skins.some((s) => s.id === requested)) {
      out[ch.id] = requested;
    }
  }
  return out;
}

export function getCharSkinId(charId, targetSave = save) {
  const ch = CHARACTER_ROSTER.find((c) => c.id === charId);
  if (!ch || !Array.isArray(ch.skins) || ch.skins.length === 0) return 'default';
  const picked = targetSave?.selectedSkinByChar?.[charId];
  return ch.skins.some((s) => s.id === picked) ? picked : ch.skins[0].id;
}

export function resolveCharSkin(charObj, skinId) {
  if (!charObj) return CHARACTER_ROSTER[0];
  if (!Array.isArray(charObj.skins) || charObj.skins.length === 0) {
    return { ...charObj, skinId: 'default', skinLabel: '' };
  }
  const skin = charObj.skins.find((s) => s.id === skinId) || charObj.skins[0];
  return {
    ...charObj,
    ...skin,
    id: charObj.id,
    name: charObj.name,
    noDance: !!charObj.noDance,
    celebrateAnim: charObj.celebrateAnim || null,
    skinId: skin.id,
    skinLabel: skin.label,
  };
}

export function getActiveChar() {
  const base = CHARACTER_ROSTER.find((c) => c.id === save.selectedChar) || CHARACTER_ROSTER[0];
  return resolveCharSkin(base, save.selectedSkinByChar?.[base.id]);
}

export function getActiveBoard() {
  return HOVERBOARDS.find((b) => b.id === save.equippedBoard) || HOVERBOARDS[0];
}

export function recordCharRun(finalScore, won = false) {
  const id = getActiveChar().id;
  if (!save.charStats[id]) save.charStats[id] = { bestScore: 0, runs: 0, wins: 0 };
  save.charStats[id].runs += 1;
  if (won) save.charStats[id].wins += 1;
  if (finalScore > save.charStats[id].bestScore) save.charStats[id].bestScore = finalScore;
}

export function haptic(pattern = 14) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}
