/* =========================================================================
   NIKAN RUN — Shared Mutable Runtime State
   ========================================================================= */

import { LEVELS } from '../config.js';
import { LANES } from './constants.js';
import { save } from '../data/save.js';

const initialLevel = LEVELS[Math.max(0, Math.min((save.unlockedLevel || 1) - 1, LEVELS.length - 1))] || LEVELS[0];

export const rt = {
  state: 'menu', // menu | playing | paused | celebrate | gameover | photo
  prevState: 'menu',
  runMode: 'stage', // stage | endless
  currentLevel: initialLevel,
  dailyModifier: null,
  envWavePulse: 0,
  nextEnvWaveAt: 185,
  runHits: 0,
  maxCombo: 1,
  nearMissCount: 0,
  nearMissStreak: 0,
  nearMissStreakTimer: 0,
  heroThreads: 0,
  slowMoTimer: 0,
  coyoteTimer: 0,
  slideBuffer: 0,
  lastJumpAnim: '',
  lastSlideAnim: '',

  celebrateTimer: 0,
  celebrateConfettiTimer: 0,

  speed: initialLevel.baseSpeed,
  distance: 0,
  score: 0,
  runCoins: 0,
  comboTimer: 0,
  multiplier: 1,

  laneIdx: 1,
  laneHopTimer: 0,
  laneHopDuration: 0.25,
  laneHopY: 0,
  laneTurnTimer: 0,
  laneTurnDir: 0,
  lastDx: 0,
  playerX: 0,
  playerY: 0,
  playerVelY: 0,
  groundY: 0,
  isSliding: false,
  slideTimer: 0,
  invulnTimer: 0,
  shakeTimer: 0,
  camSweepTimer: 0,

  menuPullTime: 0,
  menuOrbitYaw: 0,
  menuOrbitPitch: 0,
  menuOrbitDragging: false,
  menuOrbitLastX: 0,
  menuOrbitLastY: 0,
  menuOrbitIdleTimer: 0,

  stumbleRecoilTimer: 0,
  footSplashTimer: 0,

  boardsOwned: save.boardStock,
  activeBoardTimer: 0,
  magnetTimer: 0,
  sneakerTimer: 0,
  jetpackTimer: 0,
  jetpackMaxTime: 6.0,
  jetpackWarnStep: 0,
  jetpackCoinTimer: 0,
  countdownTimer: 0,
  countdownLastBeep: 0,
  jumpBuffer: 0,
  reviveUsed: false,

  buddyGiftTimer: 12,
  headstartTimer: 0,
  rivalLaneX: LANES[2],
  rivalHopY: 0,
  rivalDist: 0,

  spawnCursorZ: -28,
  allowExit: false,
  lastZone: '',
  lastShareText: '',
  showLbShareCta: false,
  wheelSpinning: false,
  wheelAngle: 0,
  avgFps: 60,
  drsPixelRatio: 1,
};
