import { describe, it, expect } from 'vitest';
import { LEVELS, GAMEPLAY_BALANCE } from '../src/config.js';
import { buildPatternPlan, computeDifficultyState, validatePatternSolvability } from '../src/systems/spawn.js';
import { computeStageRank, computeComboMultiplier } from '../src/core/scoring.js';

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Simulates a "good stochastic player" running an entire campaign stage end-to-end
 * (zero rendering, zero DOM) to catch unfair patterns, impossible reaction times,
 * or broken coin/rank/star economics.
 */
function simulateStageRun(level, seed) {
  const rng = makeRng(seed);
  let dist = 0;
  let coins = 0;
  let hits = 0;
  let nearMisses = 0;
  let maxCombo = 1;
  let minReactionSec = Infinity;
  let patterns = 0;
  const seenKinds = new Set();

  while (dist < level.targetDistance - 35) {
    const plan = buildPatternPlan({ z: -50, level, runMode: 'stage', distance: dist, rng });
    patterns += 1;
    expect(validatePatternSolvability(plan.laneKinds)).toBe(true);
    minReactionSec = Math.min(minReactionSec, plan.difficulty.reactionSec);

    plan.obstacles.forEach((o) => seenKinds.add(o.kind));

    // A good player dodges ~94.5%-97.5% of patterns and threads corridors for near-misses
    const mistakeChance = Math.min(0.055, 0.015 + plan.difficulty.difficulty * 0.028);
    if (rng() < mistakeChance) {
      hits += 1;
    } else {
      const bestLine = Math.max(0, ...plan.coins.map((c) => c.count));
      coins += bestLine;
      if (plan.isHeroCorridor) nearMisses += 2;
      else if (plan.laneKinds.includes('tram') || plan.laneKinds.includes('chain')) nearMisses += 1;
    }
    maxCombo = Math.max(maxCombo, computeComboMultiplier(coins));
    dist += plan.advanceZ;
  }

  const rank = computeStageRank({
    hits,
    runCoins: coins,
    targetCoins: level.targetCoins,
    maxCombo,
    nearMisses,
  });

  return { patterns, coins, hits, nearMisses, minReactionSec, rank, seenKinds };
}

describe('balance & progression regression simulation (all 10 levels)', () => {
  it('keeps every level solvable, fair (>=0.40s reaction), and economically healthy', () => {
    for (const lv of LEVELS) {
      let clearsWithRankAOrBetter = 0;
      let totalCoins = 0;
      let worstReaction = Infinity;
      const runs = 16;

      for (let r = 0; r < runs; r++) {
        const res = simulateStageRun(lv, lv.id * 7919 + r * 313 + 17);
        totalCoins += res.coins;
        worstReaction = Math.min(worstReaction, res.minReactionSec);
        if (['S', 'A+', 'A'].includes(res.rank.rank)) clearsWithRankAOrBetter += 1;
      }

      const avgCoins = totalCoins / runs;
      expect(worstReaction).toBeGreaterThanOrEqual(GAMEPLAY_BALANCE.minReactionSec);
      expect(avgCoins).toBeGreaterThanOrEqual(lv.targetCoins * 0.72);
      expect(clearsWithRankAOrBetter).toBeGreaterThanOrEqual(4);
    }
  });

  it('produces monotonically higher end-of-stage speeds & difficulties across chapters', () => {
    const ch1 = computeDifficultyState({ level: LEVELS[0], runMode: 'stage', distance: LEVELS[0].targetDistance });
    const ch3 = computeDifficultyState({ level: LEVELS[5], runMode: 'stage', distance: LEVELS[5].targetDistance });
    const ch5 = computeDifficultyState({ level: LEVELS[9], runMode: 'stage', distance: LEVELS[9].targetDistance });
    expect(ch3.speedTarget).toBeGreaterThan(ch1.speedTarget);
    expect(ch5.speedTarget).toBeGreaterThan(ch3.speedTarget);
    expect(ch3.difficulty).toBeGreaterThan(ch1.difficulty);
    expect(ch5.difficulty).toBeGreaterThanOrEqual(ch3.difficulty);
  });
});
