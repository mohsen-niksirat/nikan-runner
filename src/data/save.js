/* =========================================================================
   NIKAN RUN — Persistent Local Storage Save & Pure Helpers
   ========================================================================= */

import { LEVELS, CHARACTER_ROSTER, HOVERBOARDS } from '../config.js';
import { SAVE_KEY, MOOD_ORDER } from '../core/constants.js';

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) throw new Error('empty');
    const parsed = JSON.parse(raw);
    return {
      bestScore: parsed.bestScore || 0,
      totalCoins: parsed.totalCoins || 0,
      unlockedLevel: Math.max(1, Math.min(LEVELS.length, parsed.unlockedLevel || 1)),
      starsByLevel: parsed.starsByLevel || {},
      selectedChar: parsed.selectedChar || CHARACTER_ROSTER[0].id,
      moodMode: parsed.moodMode || 'auto',
      cameraMode: parsed.cameraMode || 'cinematic',
      audioEnabled: parsed.audioEnabled !== false,
      musicTrack: ['shuto', 'sunset', 'arcade', 'off'].includes(parsed.musicTrack) ? parsed.musicTrack : 'shuto',
      showTouchPad: parsed.showTouchPad !== false,
      flip180: !!parsed.flip180,
      ownedBoards: Array.isArray(parsed.ownedBoards) && parsed.ownedBoards.length ? parsed.ownedBoards : ['cyber'],
      equippedBoard: parsed.equippedBoard || 'cyber',
      ownedDances: Array.isArray(parsed.ownedDances) && parsed.ownedDances.length ? parsed.ownedDances : ['default'],
      equippedDance: parsed.equippedDance || 'default',
      boardStock: typeof parsed.boardStock === 'number' ? parsed.boardStock : 2,
      upgrades: parsed.upgrades || { magnet: 1, sneakers: 1, board: 1 },
      stats: parsed.stats || { totalCollected: 0, boardsUsed: 0, totalDistance: 0, boxesOpened: 0 },
      claimedMissions: Array.isArray(parsed.claimedMissions) ? parsed.claimedMissions : [],
      charStats: parsed.charStats || {},
      dailyDoneDate: parsed.dailyDoneDate || '',
      wheelDate: parsed.wheelDate || '',
    };
  } catch {
    return {
      bestScore: 0,
      totalCoins: 0,
      unlockedLevel: 1,
      starsByLevel: {},
      selectedChar: CHARACTER_ROSTER[0].id,
      moodMode: 'auto',
      cameraMode: 'cinematic',
      audioEnabled: true,
      musicTrack: 'shuto',
      showTouchPad: true,
      flip180: false,
      ownedBoards: ['cyber'],
      equippedBoard: 'cyber',
      ownedDances: ['default'],
      equippedDance: 'default',
      boardStock: 2,
      upgrades: { magnet: 1, sneakers: 1, board: 1 },
      stats: { totalCollected: 0, boardsUsed: 0, totalDistance: 0, boxesOpened: 0 },
      claimedMissions: [],
      charStats: {},
      dailyDoneDate: '',
      wheelDate: '',
    };
  }
}

export const save = loadSave();

export function persistSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch { /* ignore quota */ }
}

export function getTodayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getDailyChallengeLevel(key = getTodayKey()) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  const mood = MOOD_ORDER[hash % MOOD_ORDER.length];
  const dist = 360 + (hash % 4) * 90;
  const coinsGoal = 30 + (hash % 4) * 10;
  return {
    id: 0,
    isDaily: true,
    chapter: 'چالش روزانه',
    name: `چالش ${key}`,
    mood,
    targetDistance: dist,
    targetCoins: coinsGoal,
    baseSpeed: 20.5,
    maxSpeed: 33,
    difficulty: 0.78,
    rewardCoins: 180,
  };
}

export function getActiveChar() {
  return CHARACTER_ROSTER.find((c) => c.id === save.selectedChar) || CHARACTER_ROSTER[0];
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
  } catch { /* ignore */ }
}
