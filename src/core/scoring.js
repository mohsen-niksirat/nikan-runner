/* =========================================================================
   NIKAN RUN — Pure Scoring & Combo Logic (Zero DOM / Zero Three.js)
   ========================================================================= */

import { RANK_THRESHOLDS } from '../config.js';

export const MAX_COMBO_MULTIPLIER = 8;
export const COINS_PER_COMBO_TIER = 15;
export const BASE_COIN_POINTS = 25;
export const BASE_NEAR_MISS_POINTS = 65;
export const BASE_DISTANCE_SCORE_RATE = 1.6;
export const MAX_NEAR_MISS_STREAK = 5;

export function computeComboMultiplier(runCoins) {
  const safeCoins = typeof runCoins === 'number' && Number.isFinite(runCoins) && runCoins > 0 ? runCoins : 0;
  return Math.min(MAX_COMBO_MULTIPLIER, 1 + Math.floor(safeCoins / COINS_PER_COMBO_TIER));
}

export function computeCoinScore(multiplier) {
  const mult = Math.max(1, multiplier || 1);
  return BASE_COIN_POINTS * mult;
}

export function computeNearMissBonus(multiplier) {
  const mult = Math.max(1, multiplier || 1);
  return BASE_NEAR_MISS_POINTS * mult;
}

export function computeNearMissStreakBonus(multiplier, streak = 1) {
  const base = computeNearMissBonus(multiplier);
  const clamped = Math.max(1, Math.min(MAX_NEAR_MISS_STREAK, Math.floor(streak || 1)));
  return Math.round(base * (1 + (clamped - 1) * 0.25));
}

/**
 * Pure stage completion ranking (S / A+ / A / B / C) + Chapter Stars earned.
 * Chapter Stars (✦) reward clean, skillful runs (no-hit or high rank).
 */
export function computeStageRank({ hits = 0, runCoins = 0, targetCoins = 20, maxCombo = 1, nearMisses = 0 }) {
  const safeHits = Math.max(0, Math.floor(hits || 0));
  const coinRatio = Math.min(1.25, Math.max(0, runCoins) / Math.max(1, targetCoins));
  const comboScore = Math.min(20, Math.max(0, maxCombo - 1) * 4);
  const dodgeScore = Math.min(12, Math.max(0, nearMisses) * 3);
  const cleanBonus = safeHits === 0 ? 30 : Math.max(0, 18 - safeHits * 9);
  const points = Math.round(Math.min(100, coinRatio * 40 + comboScore + dodgeScore + cleanBonus));

  let rank = 'C';
  for (const tier of ['S', 'A+', 'A', 'B', 'C']) {
    const rule = RANK_THRESHOLDS[tier];
    if (points >= rule.minPoints && safeHits <= rule.maxHits) {
      rank = tier;
      break;
    }
  }
  const chapterStars = RANK_THRESHOLDS[rank].stars;
  return { rank, points, chapterStars, noHit: safeHits === 0 };
}

export function computeRunScoreDelta(speed, dt, multiplier, activeBoardId = null, charPerk = null) {
  if (speed <= 0 || dt <= 0) return 0;
  const mult = Math.max(1, multiplier || 1);
  const boardScoreMult = activeBoardId === 'blaze' ? 2 : 1;
  const charScoreMult = charPerk === 'score_boost' ? 1.5 : 1;
  return speed * dt * BASE_DISTANCE_SCORE_RATE * mult * boardScoreMult * charScoreMult;
}
