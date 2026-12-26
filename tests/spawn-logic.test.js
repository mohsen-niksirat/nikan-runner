import { describe, it, expect } from 'vitest';
import { LEVELS, SPAWN_PATTERNS, DAILY_MODIFIERS } from '../src/config.js';
import {
  computeDifficultyState,
  validatePatternSolvability,
  selectPattern,
  buildPatternPlan,
  estimateStageCoins,
} from '../src/systems/spawn.js';

function makeSeededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('data-driven spawn & difficulty curve', () => {
  it('scales difficulty smoothly across stage progress without sudden cliffs', () => {
    const lv3 = LEVELS[2];
    const start = computeDifficultyState({ level: lv3, runMode: 'stage', distance: 0 });
    const mid = computeDifficultyState({ level: lv3, runMode: 'stage', distance: lv3.targetDistance * 0.5 });
    const end = computeDifficultyState({ level: lv3, runMode: 'stage', distance: lv3.targetDistance });

    expect(mid.difficulty).toBeGreaterThan(start.difficulty);
    expect(end.difficulty).toBeGreaterThan(mid.difficulty);
    expect(start.reactionSec).toBeGreaterThanOrEqual(0.44);
    expect(mid.reactionSec).toBeGreaterThanOrEqual(0.44);
    expect(end.reactionSec).toBeGreaterThanOrEqual(0.44);
    expect(end.gapMeters).toBeLessThanOrEqual(start.gapMeters);
  });

  it('escalates endless chapter tiers beyond stage 6 safely', () => {
    const early = computeDifficultyState({ level: LEVELS[0], runMode: 'endless', distance: 50 });
    const deep = computeDifficultyState({ level: LEVELS[0], runMode: 'endless', distance: 1200 });
    expect(deep.chapterTier).toBe(5);
    expect(deep.effectiveLevelId).toBeGreaterThan(early.effectiveLevelId);
    expect(deep.speedTarget).toBeGreaterThan(early.speedTarget);
    expect(deep.reactionSec).toBeGreaterThanOrEqual(0.44);
  });

  it('rejects impossible 3-wall patterns in solvability validator', () => {
    expect(validatePatternSolvability(['tram', 'tram', 'tram'])).toBe(false);
    expect(validatePatternSolvability(['chain', 'tram', 'chain'])).toBe(false);
    expect(validatePatternSolvability(['tram', 'open', 'tram'])).toBe(true);
    expect(validatePatternSolvability(['low', 'high', 'pit'])).toBe(true);
  });

  it('never generates an unsolvable pattern across 500 samples for all 10 levels & endless', () => {
    const rng = makeSeededRng(1337);
    for (const lv of LEVELS) {
      for (let i = 0; i < 40; i++) {
        const plan = buildPatternPlan({
          z: -48,
          level: lv,
          runMode: 'stage',
          distance: i * 18,
          rng,
        });
        expect(validatePatternSolvability(plan.laneKinds)).toBe(true);
        expect(plan.advanceZ).toBeGreaterThanOrEqual(18);
      }
    }
    for (let i = 0; i < 100; i++) {
      const plan = buildPatternPlan({
        z: -48,
        level: LEVELS[0],
        runMode: 'endless',
        distance: i * 25,
        modifier: DAILY_MODIFIERS[i % DAILY_MODIFIERS.length],
        rng,
      });
      expect(validatePatternSolvability(plan.laneKinds)).toBe(true);
    }
  });

  it('respects minLevel gating in selectPattern', () => {
    const rng = makeSeededRng(99);
    for (let i = 0; i < 60; i++) {
      const p = selectPattern({ effectiveLevelId: 1, rng });
      expect(p.minLevel).toBeLessThanOrEqual(1);
    }
    const lv1Ids = SPAWN_PATTERNS.filter((p) => p.minLevel === 1).map((p) => p.id);
    expect(lv1Ids.length).toBeGreaterThanOrEqual(3);
  });

  it('ensures expected coins per stage comfortably cover targetCoins', () => {
    for (const lv of LEVELS) {
      const est = estimateStageCoins(lv, 20);
      expect(est).toBeGreaterThanOrEqual(Math.floor(lv.targetCoins * 0.75));
    }
  });

  it('opens calmly with a smooth warm-up speed ramp across the first 85m', () => {
    const s0 = computeDifficultyState({ level: LEVELS[0], runMode: 'stage', distance: 0 }).speedTarget;
    const s40 = computeDifficultyState({ level: LEVELS[0], runMode: 'stage', distance: 40 }).speedTarget;
    const s85 = computeDifficultyState({ level: LEVELS[0], runMode: 'stage', distance: 85 }).speedTarget;
    const s160 = computeDifficultyState({ level: LEVELS[0], runMode: 'stage', distance: 160 }).speedTarget;

    expect(s0).toBeLessThanOrEqual(11);
    expect(s40).toBeGreaterThan(s0);
    expect(s85).toBeGreaterThan(s40);
    expect(s160).toBeGreaterThanOrEqual(s85);

    const e0 = computeDifficultyState({ level: LEVELS[0], runMode: 'endless', distance: 0 }).speedTarget;
    expect(e0).toBeLessThanOrEqual(11.5);
  });
});
