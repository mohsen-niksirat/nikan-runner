/* =========================================================================
   NIKAN RUN — Pure Scoring & Combo Logic (Zero DOM / Zero Three.js)
   ========================================================================= */

export const MAX_COMBO_MULTIPLIER = 8;
export const COINS_PER_COMBO_TIER = 15;
export const BASE_COIN_POINTS = 25;
export const BASE_NEAR_MISS_POINTS = 65;
export const BASE_DISTANCE_SCORE_RATE = 1.6;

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

export function computeRunScoreDelta(speed, dt, multiplier, activeBoardId = null, charPerk = null) {
  if (speed <= 0 || dt <= 0) return 0;
  const mult = Math.max(1, multiplier || 1);
  const boardScoreMult = activeBoardId === 'blaze' ? 2 : 1;
  const charScoreMult = charPerk === 'score_boost' ? 1.5 : 1;
  return speed * dt * BASE_DISTANCE_SCORE_RATE * mult * boardScoreMult * charScoreMult;
}
