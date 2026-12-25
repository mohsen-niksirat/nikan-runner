import { describe, it, expect } from 'vitest';
import {
  resolveChapterTheme,
  computeTempoForSpeed,
  computeComboPitch,
  computeDrumDensity,
  resolveAudioLayer,
  computeLookaheadSteps,
  computeChaserPan,
  computeWheelTickSchedule,
} from '../src/systems/audio-math.js';

describe('audio-math lookahead scheduler', () => {
  it('schedules all steps inside lookahead window without skipping or duplicating', () => {
    const first = computeLookaheadSteps(1.0, 0.95, 0.16, 0.1, 14, 16);
    expect(first.scheduled).toHaveLength(2);
    expect(first.scheduled[0].step).toBe(14);
    expect(first.scheduled[0].time).toBeCloseTo(1.0, 5);
    expect(first.scheduled[1].step).toBe(15);
    expect(first.scheduled[1].time).toBeCloseTo(1.1, 5);
    // Wrap-around check
    const second = computeLookaheadSteps(first.nextStepTime, 1.12, 0.12, 0.1, first.nextStepIndex, 16);
    expect(second.scheduled[0].step).toBe(0);
    expect(second.scheduled[0].time).toBeCloseTo(1.2, 5);
  });

  it('recovers gracefully if nextStepTime falls behind currentTime', () => {
    const res = computeLookaheadSteps(0.1, 2.0, 0.15, 0.1, 3, 16);
    expect(res.scheduled[0].time).toBeCloseTo(2.0, 5);
    expect(res.scheduled[0].step).toBe(3);
  });
});

describe('speed -> tempo & drum density mapping', () => {
  it('ramps BPM smoothly with speed and clamps to safe upper/lower bounds', () => {
    expect(computeTempoForSpeed(114, 10, 15, 30)).toBe(114);
    expect(computeTempoForSpeed(114, 15, 15, 30)).toBe(114);
    expect(computeTempoForSpeed(114, 22.5, 15, 30)).toBeGreaterThan(114);
    expect(computeTempoForSpeed(114, 30, 15, 30)).toBeCloseTo(114 * 1.18, 1);
    expect(computeTempoForSpeed(114, 99, 15, 30)).toBeCloseTo(114 * 1.18, 1);
  });

  it('increases drum density with speed and maxes out during chase', () => {
    expect(computeDrumDensity(0, false)).toBe(0.45);
    expect(computeDrumDensity(1, false)).toBe(0.95);
    expect(computeDrumDensity(0.1, true)).toBe(1.0);
  });
});

describe('combo -> pitch mapping', () => {
  it('climbs monotonically in musical semitones and caps at +9 semitones', () => {
    const p1 = computeComboPitch(1);
    const p3 = computeComboPitch(3);
    const p8 = computeComboPitch(8);
    const p20 = computeComboPitch(20);
    expect(p1).toBe(1);
    expect(p3).toBeGreaterThan(p1);
    expect(p8).toBeGreaterThan(p3);
    expect(p20).toBeCloseTo(Math.pow(2, 9 / 12), 4);
  });
});

describe('state -> audio layer crossfade matrix', () => {
  it('resolves distinct layers for menu, playing, chase, board, celebrate, and paused', () => {
    expect(resolveAudioLayer({ gameState: 'menu' }).drumGain).toBe(0);
    expect(resolveAudioLayer({ gameState: 'menu', gameOnlyAudio: true }).musicGain).toBe(0);

    const play = resolveAudioLayer({ gameState: 'playing' });
    expect(play.layer).toBe('playing');
    expect(play.drumGain).toBeGreaterThan(0.7);
    expect(play.tensionGain).toBe(0);

    const chase = resolveAudioLayer({ gameState: 'playing', chaserAlertTimer: 4 });
    expect(chase.layer).toBe('chase');
    expect(chase.tensionGain).toBeGreaterThan(0.7);
    expect(chase.musicFilterHz).toBeLessThan(play.musicFilterHz);

    const board = resolveAudioLayer({ gameState: 'playing', activeBoardTimer: 5 });
    expect(board.layer).toBe('board');
    expect(board.glitchGain).toBeGreaterThan(0.5);
    expect(board.musicFilterHz).toBeGreaterThan(play.musicFilterHz);

    const paused = resolveAudioLayer({ gameState: 'paused' });
    expect(paused.musicGain).toBeGreaterThan(0); // softened via lowpass, NOT muted!
    expect(paused.musicFilterHz).toBeLessThan(700);

    const celeb = resolveAudioLayer({ gameState: 'celebrate' });
    expect(celeb.layer).toBe('celebrate');
  });
});

describe('themes, stereo pan, and wheel ticks', () => {
  it('maps moods/tracks to distinct chapter themes', () => {
    expect(resolveChapterTheme('dusk', 'shuto').id).toBe('sunset');
    expect(resolveChapterTheme('night', 'shuto').id).toBe('night');
    expect(resolveChapterTheme('mist', 'shuto').id).toBe('mist');
  });

  it('clamps chaser stereo pan to [-0.85, 0.85]', () => {
    expect(computeChaserPan(0, 0)).toBe(0);
    expect(computeChaserPan(-10, 0)).toBe(-0.85);
    expect(computeChaserPan(10, 0)).toBe(0.85);
    expect(computeChaserPan(2.1, 0)).toBeCloseTo(0.5, 2);
  });

  it('generates monotonic decelerating wheel tick schedule', () => {
    const ticks = computeWheelTickSchedule(3.0, 12);
    expect(ticks).toHaveLength(12);
    expect(ticks[0]).toBe(0);
    expect(ticks[ticks.length - 1]).toBe(3);
    const firstGap = ticks[1] - ticks[0];
    const lastGap = ticks[ticks.length - 1] - ticks[ticks.length - 2];
    expect(lastGap).toBeGreaterThan(firstGap);
  });
});
