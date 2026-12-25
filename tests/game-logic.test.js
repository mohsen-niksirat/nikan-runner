import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  CURRENT_SAVE_VERSION,
  createDefaultSave,
  migrateSave,
  loadSave,
  getDailyChallengeLevel,
} from '../src/data/save.js';
import { MOOD_ORDER } from '../src/core/constants.js';
import {
  MAX_COMBO_MULTIPLIER,
  computeComboMultiplier,
  computeCoinScore,
  computeNearMissBonus,
  computeRunScoreDelta,
} from '../src/core/scoring.js';

function createMemoryStorage(initial = {}) {
  const store = { ...initial };
  return {
    store,
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getDailyChallengeLevel', () => {
  it('produces deterministic challenge config for the same date key', () => {
    const a = getDailyChallengeLevel('2026-12-26');
    const b = getDailyChallengeLevel('2026-12-26');
    expect(a).toEqual(b);
    expect(a.isDaily).toBe(true);
    expect(MOOD_ORDER).toContain(a.mood);
    expect(a.targetDistance).toBeGreaterThanOrEqual(360);
    expect(a.targetDistance).toBeLessThanOrEqual(630);
    expect(a.targetCoins).toBeGreaterThanOrEqual(30);
    expect(a.targetCoins).toBeLessThanOrEqual(60);
  });

  it('varies deterministically across different dates', () => {
    const keys = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05'];
    const signatures = new Set(
      keys.map((k) => {
        const ch = getDailyChallengeLevel(k);
        return `${ch.mood}:${ch.targetDistance}:${ch.targetCoins}`;
      })
    );
    expect(signatures.size).toBeGreaterThan(1);
  });
});

describe('save migration & safe JSON parsing', () => {
  it('migrates legacy nikan_run_save_v1 without losing player progress', () => {
    const mem = createMemoryStorage({
      nikan_run_save_v1: JSON.stringify({
        bestScore: 9800,
        coins: 245,
        unlockedLevel: 5,
        selectedChar: 'reyhaneh',
        starsByLevel: { 1: 3, 2: 2 },
      }),
    });
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const result = loadSave(mem);

    expect(result.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(result.bestScore).toBe(9800);
    expect(result.totalCoins).toBe(245);
    expect(result.unlockedLevel).toBe(5);
    expect(result.selectedChar).toBe('reyhaneh');
    expect(result.starsByLevel).toEqual({ 1: 3, 2: 2 });
    expect(result.ownedBoards).toContain('cyber');
    expect(result.ownedDances).toContain('default');
    expect(mem.store.nikan_run_save_v2).toBeDefined();
    expect(infoSpy).toHaveBeenCalledTimes(1);
  });

  it('sanitizes invalid numbers, unknown enums, and unowned equipment on v2 -> v3 upgrade', () => {
    const upgraded = migrateSave({
      saveVersion: 2,
      bestScore: -100,
      totalCoins: Number.NaN,
      unlockedLevel: 999,
      selectedChar: 'unknown_char',
      moodMode: 'broken',
      cameraMode: 'drone',
      musicTrack: 'techno',
      ownedBoards: ['blaze'],
      equippedBoard: 'volt',
      ownedDances: ['hip_hop'],
      equippedDance: 'nonexistent',
      upgrades: { magnet: 12, sneakers: -3, board: 2 },
    });

    expect(upgraded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(upgraded.bestScore).toBe(0);
    expect(upgraded.totalCoins).toBe(0);
    expect(upgraded.unlockedLevel).toBe(10);
    expect(upgraded.selectedChar).toBe('nikan_child');
    expect(upgraded.moodMode).toBe('auto');
    expect(upgraded.cameraMode).toBe('cinematic');
    expect(upgraded.musicTrack).toBe('shuto');
    expect(upgraded.ownedBoards).toEqual(['cyber', 'blaze']);
    expect(upgraded.equippedBoard).toBe('cyber');
    expect(upgraded.ownedDances).toEqual(['default', 'hip_hop']);
    expect(upgraded.equippedDance).toBe('default');
    expect(upgraded.upgrades).toEqual({ magnet: 5, sneakers: 1, board: 2 });
  });

  it('is idempotent when migrating an already-current save', () => {
    const base = createDefaultSave();
    base.bestScore = 1234;
    base.ownedBoards = ['cyber', 'sky'];
    base.equippedBoard = 'sky';
    expect(migrateSave(base)).toEqual(base);
  });

  it('falls back safely and warns when localStorage contains corrupt JSON', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mem = createMemoryStorage({ nikan_run_save_v2: '{not-valid-json' });
    const result = loadSave(mem);

    expect(result).toEqual(createDefaultSave());
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('falls back safely and warns when localStorage contains non-object JSON', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mem = createMemoryStorage({ nikan_run_save_v2: '"just a string"' });
    const result = loadSave(mem);

    expect(result).toEqual(createDefaultSave());
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});

describe('scoring & combo calculations', () => {
  it('computes combo multiplier tiers and caps at 8x', () => {
    expect(computeComboMultiplier(0)).toBe(1);
    expect(computeComboMultiplier(14)).toBe(1);
    expect(computeComboMultiplier(15)).toBe(2);
    expect(computeComboMultiplier(45)).toBe(4);
    expect(computeComboMultiplier(105)).toBe(8);
    expect(computeComboMultiplier(999)).toBe(MAX_COMBO_MULTIPLIER);
    expect(computeComboMultiplier(-5)).toBe(1);
  });

  it('computes coin score and near-miss bonus accurately', () => {
    expect(computeCoinScore(1)).toBe(25);
    expect(computeCoinScore(4)).toBe(100);
    expect(computeNearMissBonus(1)).toBe(65);
    expect(computeNearMissBonus(3)).toBe(195);
  });

  it('applies blaze board (2x) and score_boost perk (1.5x) multiplicatively', () => {
    expect(computeRunScoreDelta(20, 0.5, 2, null, null)).toBeCloseTo(32, 5);
    expect(computeRunScoreDelta(20, 0.5, 2, 'blaze', null)).toBeCloseTo(64, 5);
    expect(computeRunScoreDelta(20, 0.5, 2, null, 'score_boost')).toBeCloseTo(48, 5);
    expect(computeRunScoreDelta(20, 0.5, 2, 'blaze', 'score_boost')).toBeCloseTo(96, 5);
    expect(computeRunScoreDelta(0, 0.5, 2)).toBe(0);
  });
});
