import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  CURRENT_SAVE_VERSION,
  createDefaultSave,
  migrateSave,
  loadSave,
  getDailyChallengeLevel,
  getPersianWeekKey,
  syncWeeklyReset,
  recordLevelResult,
  evaluateBadges,
  getCharSkinId,
  resolveCharSkin,
} from '../src/data/save.js';
import { CHARACTER_ROSTER } from '../src/config.js';
import { pickJumpAnim, pickSlideAnim } from '../src/core/anim-select.js';
import { MOOD_ORDER } from '../src/core/constants.js';
import {
  MAX_COMBO_MULTIPLIER,
  computeComboMultiplier,
  computeCoinScore,
  computeNearMissBonus,
  computeNearMissStreakBonus,
  computeStageRank,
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

  it('computes near-miss streak bonuses capped at 5x streak tier', () => {
    expect(computeNearMissStreakBonus(1, 1)).toBe(65);
    expect(computeNearMissStreakBonus(2, 3)).toBe(195);
    expect(computeNearMissStreakBonus(1, 99)).toBe(130);
  });

  it('computes stage rank (S/A+/A/B/C) and chapter stars accurately', () => {
    const s = computeStageRank({ hits: 0, runCoins: 40, targetCoins: 30, maxCombo: 5, nearMisses: 3 });
    expect(s.rank).toBe('S');
    expect(s.noHit).toBe(true);
    expect(s.chapterStars).toBe(2);

    const aPlus = computeStageRank({ hits: 1, runCoins: 45, targetCoins: 30, maxCombo: 6, nearMisses: 4 });
    expect(['A+', 'A']).toContain(aPlus.rank);
    expect(aPlus.chapterStars).toBe(1);

    const c = computeStageRank({ hits: 4, runCoins: 2, targetCoins: 40, maxCombo: 1, nearMisses: 0 });
    expect(c.rank).toBe('C');
    expect(c.chapterStars).toBe(0);
  });
});

describe('Persian Saturday weekly reset, level records & badges', () => {
  it('anchors week keys to Saturday (Iranian/Persian week start)', () => {
    // 2026-12-26 is Saturday; 2026-12-25 is Friday (previous week!)
    const fri = new Date(2026, 11, 25);
    const sat = new Date(2026, 11, 26);
    const sun = new Date(2026, 11, 27);
    expect(getPersianWeekKey(sat)).toBe('SAT-2026-12-26');
    expect(getPersianWeekKey(sun)).toBe('SAT-2026-12-26');
    expect(getPersianWeekKey(fri)).toBe('SAT-2026-12-19');
  });

  it('resets weekly stats cleanly when crossing into a new Saturday week', () => {
    const s = createDefaultSave();
    s.weeklyKey = 'SAT-2026-12-19';
    s.weeklyStats = { coins: 120, distance: 800, nearMisses: 4 };
    s.claimedWeekly = ['w_coins_250'];
    const changed = syncWeeklyReset(s, new Date(2026, 11, 26));
    expect(changed).toBe(true);
    expect(s.weeklyKey).toBe('SAT-2026-12-26');
    expect(s.weeklyStats).toEqual({ coins: 0, distance: 0, nearMisses: 0 });
    expect(s.claimedWeekly).toEqual([]);
  });

  it('tracks best level score/rank/noHit and awards permanent badges', () => {
    const s = createDefaultSave();
    s.unlockedLevel = 2;
    s.stats.rankSCount = 1;
    recordLevelResult(1, 3500, 'A', false, s);
    recordLevelResult(1, 2200, 'C', true, s);
    expect(s.levelBestScores[1]).toEqual({ score: 3500, rank: 'A', noHit: true });
    const earned = evaluateBadges(s).map((b) => b.id);
    expect(earned).toContain('first_win');
    expect(earned).toContain('rank_s');
  });
});

describe('contextual & alternating jump / slide animation picker', () => {
  it('prefers hurdle over low barriers, jump for super-sneakers/ramps, and avoids repeats on open road', () => {
    expect(pickJumpAnim({ available: ['hurdle', 'jump'], hasLowAhead: true, rng: () => 0.2 })).toBe('hurdle');
    expect(pickJumpAnim({ available: ['hurdle', 'jump'], superJump: true, rng: () => 0.2 })).toBe('jump');
    expect(pickJumpAnim({ available: ['hurdle', 'jump'], onElevated: true, rng: () => 0.1 })).toBe('jump');
    expect(pickJumpAnim({ available: ['hurdle', 'jump'], lastJump: 'hurdle', rng: () => 0.5 })).toBe('jump');
    expect(pickJumpAnim({ available: ['hurdle', 'jump'], lastJump: 'jump', rng: () => 0.5 })).toBe('hurdle');
  });

  it('picks dive when airborne, varies slide/slide_roll under gates & open road, and handles single-clip characters', () => {
    expect(pickSlideAnim({ available: ['dive', 'slide', 'slide_roll'], wasAirborne: true })).toBe('dive');
    expect(pickSlideAnim({ available: ['slide', 'slide_roll'], lastSlide: 'slide', rng: () => 0.3 })).toBe(
      'slide_roll'
    );
    expect(pickSlideAnim({ available: ['slide', 'slide_roll'], lastSlide: 'slide_roll', rng: () => 0.3 })).toBe(
      'slide'
    );
    expect(pickSlideAnim({ available: ['slide_roll'], hasGateAhead: true, speed: 17 })).toBe('slide_roll');
  });
});

describe('character roster skins, age-free UI & Legend rules', () => {
  it('contains no age labels anywhere in CHARACTER_ROSTER visible strings', () => {
    const agePattern = /کودکی|نوجوانی|بزرگسالی|ساله|سالگی/;
    for (const ch of CHARACTER_ROSTER) {
      expect(ch.name).not.toMatch(agePattern);
      expect(ch.era).not.toMatch(agePattern);
      expect(ch.description).not.toMatch(agePattern);
      if (Array.isArray(ch.skins)) {
        for (const sk of ch.skins) {
          expect(sk.label).not.toMatch(agePattern);
        }
      }
    }
  });

  it('keeps Legend strictly English, dance-free, and celebrating with idle', () => {
    const legend = CHARACTER_ROSTER.find((c) => c.id === 'legend');
    expect(legend).toBeDefined();
    expect(legend.name).toBe('Legend');
    expect(legend.noDance).toBe(true);
    expect(legend.modelDance).toBeNull();
    expect(legend.celebrateAnim).toBe('idle');
    expect(legend.unlockedByDefault).toBe(true);
  });

  it('equips every unlocked character and skin with run, walk, jump, and slide clips', () => {
    for (const ch of CHARACTER_ROSTER.filter((c) => c.unlockedByDefault)) {
      const variants = Array.isArray(ch.skins) && ch.skins.length > 0 ? ch.skins : [ch];
      for (const sk of variants) {
        const resolved = resolveCharSkin(ch, sk.id);
        expect(resolved.modelRun).toBeTruthy();
        expect(resolved.modelWalk).toBeTruthy();
        expect(resolved.modelJump).toBeTruthy();
        expect(resolved.modelSlide).toBeTruthy();
        if (!resolved.noDance) {
          expect(resolved.modelDance).toBeTruthy();
        }
        expect(resolved.previewImg).toMatch(/^\.\/assets\/portraits\/.+\.webp$/);
        const abs = path.resolve(process.cwd(), resolved.previewImg.replace(/^\.\//, ''));
        expect(fs.existsSync(abs)).toBe(true);
      }
    }
  });

  it('sanitizes selectedSkinByChar and resolves skins cleanly without breaking saveVersion', () => {
    const s = migrateSave({
      saveVersion: 3,
      selectedSkinByChar: { nikan_child: 'edition2', mostafa: 'invalid_skin', ghost: 'x' },
    });
    expect(s.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(s.selectedSkinByChar).toEqual({ nikan_child: 'edition2' });
    expect(getCharSkinId('nikan_child', s)).toBe('edition2');
    expect(getCharSkinId('mostafa', s)).toBe('style1');
    const mostafa = CHARACTER_ROSTER.find((c) => c.id === 'mostafa');
    expect(resolveCharSkin(mostafa, 'style2').modelMesh).toBe('./assets/mostafa_s2_walk.glb');
  });
});
