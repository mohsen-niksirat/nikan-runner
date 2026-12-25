/* =========================================================================
   NIKAN RUN — Pure Web Audio Math & Sequencer Logic (Zero DOM / Zero AudioCtx)
   Fully unit-testable in Node via Vitest.
   ========================================================================= */

export const CHAPTER_THEMES = {
  // Chapter 1: SHUTO Sunset / Golden Bridge (A minor driving synthwave)
  sunset: {
    id: 'sunset',
    name: 'غروب شوتو',
    baseBpm: 114,
    bass: [110, 0, 110, 0, 87.31, 0, 87.31, 0, 130.81, 0, 130.81, 0, 98.0, 0, 98.0, 0],
    chaseBass: [110, 110, 0, 110, 103.83, 103.83, 0, 98.0, 110, 110, 0, 116.54, 110, 0, 98.0, 82.41],
    arp: [220, 261.63, 329.63, 440, 174.61, 220, 261.63, 349.23, 261.63, 329.63, 392, 523.25, 196, 246.94, 293.66, 392],
    lead: [440, 0, 0, 523.25, 440, 0, 392, 0, 349.23, 0, 0, 392, 329.63, 0, 293.66, 0],
    pads: [
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
      [261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66],
    ],
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    chaseHatSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  },
  // Chapter 2: Rainy Night / Cyber Bay (F# minor energetic neon)
  night: {
    id: 'night',
    name: 'شب نئونی',
    baseBpm: 122,
    bass: [92.5, 0, 92.5, 0, 73.42, 0, 73.42, 0, 110.0, 0, 110.0, 0, 82.41, 0, 82.41, 0],
    chaseBass: [92.5, 92.5, 0, 92.5, 87.31, 87.31, 0, 82.41, 92.5, 92.5, 0, 98.0, 92.5, 0, 82.41, 73.42],
    arp: [185, 220, 277.18, 369.99, 146.83, 185, 220, 293.66, 220, 277.18, 329.63, 440, 164.81, 207.65, 246.94, 329.63],
    lead: [369.99, 0, 440, 0, 329.63, 0, 277.18, 0, 293.66, 0, 329.63, 0, 246.94, 0, 220, 0],
    pads: [
      [185.0, 220.0, 277.18],
      [146.83, 185.0, 220.0],
      [220.0, 277.18, 329.63],
      [164.81, 207.65, 246.94],
    ],
    kickSteps: [0, 4, 8, 10, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    chaseHatSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  },
  // Chapter 3: Misty Dawn (Bright airy C major / A minor)
  mist: {
    id: 'mist',
    name: 'سحر مه‌آلود',
    baseBpm: 108,
    bass: [130.81, 0, 0, 130.81, 98.0, 0, 0, 98.0, 110.0, 0, 0, 110.0, 87.31, 0, 98.0, 0],
    chaseBass: [110, 110, 0, 110, 103.83, 0, 98.0, 98.0, 87.31, 87.31, 0, 98.0, 103.83, 0, 110, 0],
    arp: [261.63, 329.63, 392, 523.25, 196, 246.94, 293.66, 392, 220, 261.63, 329.63, 440, 174.61, 220, 261.63, 349.23],
    lead: [523.25, 0, 0, 493.88, 392, 0, 440, 0, 329.63, 0, 392, 0, 349.23, 0, 0, 0],
    pads: [
      [261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66],
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
    ],
    kickSteps: [0, 6, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    chaseHatSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  },
};

export function resolveChapterTheme(mood = 'dusk', trackId = 'shuto') {
  if (trackId === 'sunset') return CHAPTER_THEMES.mist;
  if (trackId === 'arcade') return CHAPTER_THEMES.night;
  if (mood === 'night' || mood === 'cyber') return CHAPTER_THEMES.night;
  if (mood === 'mist') return CHAPTER_THEMES.mist;
  return CHAPTER_THEMES.sunset;
}

/**
 * Smoothly maps current player speed to a musical BPM without jarring restarts.
 */
export function computeTempoForSpeed(baseBpm, speed, minSpeed = 15, maxSpeed = 30) {
  const safeBase = Number.isFinite(baseBpm) && baseBpm > 40 ? baseBpm : 114;
  if (!Number.isFinite(speed) || speed <= minSpeed) return safeBase;
  const span = Math.max(1, maxSpeed - minSpeed);
  const ratio = Math.max(0, Math.min(1, (speed - minSpeed) / span));
  return Number((safeBase * (1 + ratio * 0.18)).toFixed(2));
}

/**
 * Maps current combo count to playback pitch ratio for cached coin BufferSource.
 * Scales smoothly in musical semitones and caps so high combos stay pleasant.
 */
export function computeComboPitch(combo = 1) {
  const safe = Math.max(1, Math.min(12, Math.floor(Number.isFinite(combo) ? combo : 1)));
  // 1 semitone up per combo tier (capped at +9 semitones ≈ 1.68x)
  const semitones = Math.min(9, safe - 1);
  return Number(Math.pow(2, semitones / 12).toFixed(4));
}

/**
 * Controls drum & hi-hat density based on speed ratio [0..1] and chase tension.
 */
export function computeDrumDensity(speedRatio = 0, isChasing = false) {
  const r = Math.max(0, Math.min(1, Number.isFinite(speedRatio) ? speedRatio : 0));
  if (isChasing) return 1.0;
  return Number((0.45 + r * 0.5).toFixed(3));
}

/**
 * Resolves smooth crossfade targets for every game state layer.
 */
export function resolveAudioLayer({
  gameState = 'menu',
  chaserAlertTimer = 0,
  activeBoardTimer = 0,
  jetpackTimer = 0,
  gameOnlyAudio = false,
} = {}) {
  if (gameState === 'paused') {
    return {
      layer: 'paused',
      musicGain: 0.44,
      musicFilterHz: 520,
      padGain: 0.9,
      bassGain: 0.35,
      drumGain: 0.1,
      arpGain: 0.25,
      tensionGain: 0.0,
      glitchGain: 0.0,
    };
  }
  if (gameState === 'celebrate') {
    return {
      layer: 'celebrate',
      musicGain: 0.85,
      musicFilterHz: 4200,
      padGain: 1.0,
      bassGain: 0.65,
      drumGain: 0.65,
      arpGain: 0.9,
      tensionGain: 0.0,
      glitchGain: 0.35,
    };
  }
  if (gameState === 'menu' || gameState === 'photo' || gameState === 'gameover') {
    return {
      layer: gameState,
      musicGain: gameOnlyAudio ? 0.0 : 0.42,
      musicFilterHz: 1150,
      padGain: 0.95,
      bassGain: 0.12,
      drumGain: 0.0,
      arpGain: 0.36,
      tensionGain: 0.0,
      glitchGain: 0.0,
    };
  }
  // Playing state (with dynamic Chase / Hoverboard / Jetpack overlays)
  const isChase = chaserAlertTimer > 0;
  const isBoard = activeBoardTimer > 0 && jetpackTimer <= 0;
  return {
    layer: isChase ? 'chase' : isBoard ? 'board' : 'playing',
    musicGain: 0.82,
    musicFilterHz: isChase ? 1550 : isBoard ? 3800 : 2850,
    padGain: isChase ? 0.72 : 0.82,
    bassGain: isChase ? 1.0 : 0.88,
    drumGain: isChase ? 1.0 : 0.86,
    arpGain: isBoard ? 1.0 : 0.76,
    tensionGain: isChase ? 0.88 : 0.0,
    glitchGain: isBoard ? 0.75 : 0.0,
  };
}

/**
 * Pure lookahead scheduler helper: collects all step timestamps within
 * [currentTime, currentTime + lookaheadSec] without drift or skips.
 */
export function computeLookaheadSteps(
  nextStepTime,
  currentTime,
  lookaheadSec,
  stepDur,
  stepIndex = 0,
  totalSteps = 16
) {
  const safeDur = Math.max(0.05, stepDur);
  const horizon = currentTime + Math.max(0, lookaheadSec);
  let t = nextStepTime < currentTime - safeDur * 2 ? currentTime : nextStepTime;
  let idx = ((stepIndex % totalSteps) + totalSteps) % totalSteps;
  const scheduled = [];
  let guard = 0;
  while (t <= horizon && guard < 16) {
    scheduled.push({ step: idx, time: t });
    t += safeDur;
    idx = (idx + 1) % totalSteps;
    guard += 1;
  }
  return { scheduled, nextStepTime: t, nextStepIndex: idx };
}

/**
 * Stereo pan [-0.85, 0.85] positioning villain footsteps relative to player lane.
 */
export function computeChaserPan(chaserX = 0, playerX = 0) {
  const rel = (chaserX - playerX) / 4.2;
  return Math.max(-0.85, Math.min(0.85, Number.isFinite(rel) ? Number(rel.toFixed(3)) : 0));
}

/**
 * Generates decelerating tick timestamps for the Lucky Wheel spin sound.
 */
export function computeWheelTickSchedule(durationSec = 3.1, count = 18) {
  const times = [];
  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    // Ease-in power curve -> rapid ticks at start, slowing dramatically to stop
    const t = durationSec * Math.pow(u, 2.2);
    times.push(Number(t.toFixed(3)));
  }
  return times;
}
