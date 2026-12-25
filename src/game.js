import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LEVELS, CHARACTER_ROSTER, HOVERBOARDS, DANCES, UPGRADES, MISSIONS } from './config.js';

/* =========================================================================
   NIKAN RUN v2 — Offline-First iPhone PWA · Rigged Dual-Anim · Realistic PBR
   ========================================================================= */

const LANES = [-2.65, 0, 2.65];
const LANE_WIDTH = 2.65;
const ROAD_WIDTH = 10.6;
const CHUNK_LEN = 30;
const CHUNK_COUNT = 9;
const GRAVITY = -58;
const JUMP_VEL = 12.6;       // crisp ~1.37m max height (clears 0.96m barriers, NOT 2.6m trams!)
const SUPER_JUMP_VEL = 18.2; // ~2.85m only with Super Sneakers power-up!
const SAVE_KEY = 'nikan_run_save_v2';

const MOODS = {
  dusk: {
    id: 'dusk',
    name: 'غروب شوتو',
    skyTop: 0x161c38,
    skyMid: 0x4b3358,
    skyHorizon: 0xff9368,
    fogColor: 0x45314d,
    fogDensity: 0.0095,
    sunColor: 0xffc694,
    sunIntensity: 2.6,
    hemiSky: 0xaab8ff,
    hemiGround: 0x33222e,
    hemiIntensity: 1.15,
    rimColor: 0x48e5ff,
    rimIntensity: 1.4,
    roadTint: 0xffffff,
    roadRoughness: 0.72,
    roadMetalness: 0.18,
    neonA: 0xff825c,
    neonB: 0x48e5ff,
    facadeEmissive: 0xffb380,
    facadeIntensity: 0.58,
    treeColor: 0xffb7ce,
    rainOpacity: 0.14,
    petalOpacity: 0.85,
  },
  night: {
    id: 'night',
    name: 'شب بارانی',
    skyTop: 0x050914,
    skyMid: 0x0f1c36,
    skyHorizon: 0x264370,
    fogColor: 0x0e1930,
    fogDensity: 0.0112,
    sunColor: 0x9cdfff,
    sunIntensity: 1.7,
    hemiSky: 0x4c73ad,
    hemiGround: 0x111524,
    hemiIntensity: 0.92,
    rimColor: 0xff52a8,
    rimIntensity: 1.9,
    roadTint: 0xc8d8f0,
    roadRoughness: 0.52,
    roadMetalness: 0.34,
    neonA: 0x48e5ff,
    neonB: 0xff52a8,
    facadeEmissive: 0x7fdcff,
    facadeIntensity: 0.82,
    treeColor: 0x8cc9ff,
    rainOpacity: 0.6,
    petalOpacity: 0.18,
  },
  mist: {
    id: 'mist',
    name: 'سحر مه‌آلود',
    skyTop: 0x2c3c55,
    skyMid: 0x677f9c,
    skyHorizon: 0xe8d5d3,
    fogColor: 0x7d8fa6,
    fogDensity: 0.01,
    sunColor: 0xffebd9,
    sunIntensity: 2.15,
    hemiSky: 0xe4eefc,
    hemiGround: 0x3b4454,
    hemiIntensity: 1.32,
    rimColor: 0x80ffd9,
    rimIntensity: 1.05,
    roadTint: 0xdbe2ee,
    roadRoughness: 0.78,
    roadMetalness: 0.12,
    neonA: 0x80ffd9,
    neonB: 0xffb3c6,
    facadeEmissive: 0xffe4cf,
    facadeIntensity: 0.36,
    treeColor: 0xffd0df,
    rainOpacity: 0.06,
    petalOpacity: 0.9,
  },
  sunset: {
    id: 'sunset',
    name: 'پل دریایی طلایی',
    skyTop: 0x261233,
    skyMid: 0x6d2948,
    skyHorizon: 0xff6e4a,
    fogColor: 0x5c263f,
    fogDensity: 0.0098,
    sunColor: 0xffb56b,
    sunIntensity: 2.8,
    hemiSky: 0xffa894,
    hemiGround: 0x2e1524,
    hemiIntensity: 1.12,
    rimColor: 0xffd15c,
    rimIntensity: 1.65,
    roadTint: 0xffe6e0,
    roadRoughness: 0.56,
    roadMetalness: 0.28,
    neonA: 0xffd15c,
    neonB: 0xff5470,
    facadeEmissive: 0xff9e68,
    facadeIntensity: 0.65,
    treeColor: 0xffa3b5,
    rainOpacity: 0.12,
    petalOpacity: 0.92,
  },
  cyber: {
    id: 'cyber',
    name: 'خلیج سایبری',
    skyTop: 0x051412,
    skyMid: 0x0c2b2c,
    skyHorizon: 0x185c57,
    fogColor: 0x0a2524,
    fogDensity: 0.011,
    sunColor: 0x99ffe6,
    sunIntensity: 1.85,
    hemiSky: 0x45b8a8,
    hemiGround: 0x0a1c19,
    hemiIntensity: 0.96,
    rimColor: 0x5cff9d,
    rimIntensity: 1.9,
    roadTint: 0xbdebe3,
    roadRoughness: 0.44,
    roadMetalness: 0.42,
    neonA: 0x5cff9d,
    neonB: 0x48e5ff,
    facadeEmissive: 0x5cffb8,
    facadeIntensity: 0.78,
    treeColor: 0x80ffcf,
    rainOpacity: 0.48,
    petalOpacity: 0.35,
  },
};
const MOOD_ORDER = ['dusk', 'night', 'mist', 'sunset', 'cyber'];

/* ---------- Persistent Local Storage Save ---------- */
function loadSave() {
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

function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDailyChallengeLevel() {
  const key = getTodayKey();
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

function getActiveChar() {
  return CHARACTER_ROSTER.find((c) => c.id === save.selectedChar) || CHARACTER_ROSTER[0];
}

function recordCharRun(finalScore, won = false) {
  const id = getActiveChar().id;
  if (!save.charStats[id]) save.charStats[id] = { bestScore: 0, runs: 0, wins: 0 };
  save.charStats[id].runs += 1;
  if (won) save.charStats[id].wins += 1;
  if (finalScore > save.charStats[id].bestScore) save.charStats[id].bestScore = finalScore;
}

function haptic(pattern = 14) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch { /* ignore */ }
}

function getActiveBoard() {
  return HOVERBOARDS.find((b) => b.id === save.equippedBoard) || HOVERBOARDS[0];
}

const sharedDanceCache = new Map();
function filterClipForModel(clip, model) {
  const validNames = new Set();
  model.traverse((obj) => { if (obj.name) validNames.add(obj.name); });
  const kept = clip.tracks.filter((tr) => {
    const nodeName = tr.name.split('.')[0];
    return validNames.has(nodeName);
  });
  return new THREE.AnimationClip(clip.name, clip.duration, kept);
}

function applySelectedDance(onReady) {
  const danceMeta = DANCES.find((d) => d.id === save.equippedDance) || DANCES[0];
  if (!mixer || !characterModel) return;
  if (!danceMeta.url) {
    const ch = getActiveChar();
    const cached = characterCache.get(ch.id);
    if (cached && cached.clips.dance) {
      const act = mixer.clipAction(cached.clips.dance);
      act.enabled = false;
      animActions.dance = act;
    }
    if (onReady) onReady();
    return;
  }
  const mountClip = (rawClip) => {
    if (!mixer || !characterModel) return;
    const clean = filterClipForModel(rawClip, characterModel);
    if (animActions.dance) {
      if (activeAction === animActions.dance) activeAction = null;
      animActions.dance.stop();
    }
    const act = mixer.clipAction(clean);
    act.enabled = false;
    animActions.dance = act;
    if (onReady) onReady();
  };
  if (sharedDanceCache.has(danceMeta.id)) {
    mountClip(sharedDanceCache.get(danceMeta.id));
  } else {
    sharedLoader.load(danceMeta.url, (g) => {
      if (g.animations && g.animations.length > 0) {
        const clip = g.animations[0].clone();
        sharedDanceCache.set(danceMeta.id, clip);
        mountClip(clip);
      }
    });
  }
}

const save = loadSave();
function persistSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch { /* ignore quota */ }
}

/* ---------- DOM ---------- */
const canvas = document.getElementById('game-canvas');
const loadingScreen = document.getElementById('loading-screen');
const loadingBar = document.getElementById('loading-bar');
const loadingStatus = document.getElementById('loading-status');
const hud = document.getElementById('hud');
const menuOverlay = document.getElementById('menu-overlay');
const levelsOverlay = document.getElementById('levels-overlay');
const shopOverlay = document.getElementById('shop-overlay');
const missionsOverlay = document.getElementById('missions-overlay');
const wheelOverlay = document.getElementById('wheel-overlay');
const leaderboardOverlay = document.getElementById('leaderboard-overlay');
const charsOverlay = document.getElementById('chars-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const exitOverlay = document.getElementById('exit-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const settingsDrawer = document.getElementById('settings-drawer');
const photoBar = document.getElementById('photo-bar');
const touchControls = document.getElementById('touch-controls');
const hitFlash = document.getElementById('hit-flash');
const speedLines = document.getElementById('speed-lines');
const toastEl = document.getElementById('toast');

const hudScore = document.getElementById('hud-score');
const hudCoins = document.getElementById('hud-coins');
const hudCombo = document.getElementById('hud-combo');
const hudMultiplier = document.getElementById('hud-multiplier');
const stageProgressWrap = document.getElementById('stage-progress-wrap');
const hudStageLabel = document.getElementById('hud-stage-label');
const hudDistGoal = document.getElementById('hud-dist-goal');
const hudStageFill = document.getElementById('hud-stage-fill');
const zoneBadge = document.getElementById('zone-badge');
const zoneName = document.getElementById('zone-name');
const zoneDot = document.querySelector('.zone-dot');
const powerupStrip = document.getElementById('powerup-strip');
const boardCountEl = document.getElementById('board-count');
const menuBestEl = document.getElementById('menu-best');
const menuTotalCoinsEl = document.getElementById('menu-total-coins');
const menuActiveStageEl = document.getElementById('menu-active-stage');
const menuCharPerkEl = document.getElementById('menu-char-perk');
const btnPlayLabel = document.getElementById('btn-play-label');
const rigStatusEl = document.getElementById('rig-status');
const pwaBadge = document.getElementById('pwa-badge');
const pwaStatusText = document.getElementById('pwa-status-text');

/* ---------- Clean Zero-Hiss Web Audio Engine (SFX + 3 Original Music Tracks) ---------- */
const MUSIC_ORDER = ['shuto', 'sunset', 'arcade', 'off'];
const MUSIC_TRACKS = {
  shuto: {
    name: 'شوتو نایت',
    bpm: 116,
    // A minor driving synthwave (Am -> F -> C -> G)
    bass: [110, 0, 110, 0, 87.31, 0, 87.31, 0, 130.81, 0, 130.81, 0, 98.0, 0, 98.0, 0],
    arp: [220, 261.63, 329.63, 440, 174.61, 220, 261.63, 349.23, 261.63, 329.63, 392, 523.25, 196, 246.94, 293.66, 392],
    lead: [440, 0, 0, 523.25, 440, 0, 392, 0, 349.23, 0, 0, 392, 329.63, 0, 293.66, 0],
    kickSteps: [0, 4, 8, 12],
    waveBass: 'triangle',
    waveLead: 'sine',
    padFreqs: [220, 174.61, 261.63, 196],
  },
  sunset: {
    name: 'غروب طلایی',
    bpm: 94,
    // Chill lo-fi groove (Fmaj7 -> Em7 -> Dm7 -> Cmaj7)
    bass: [87.31, 0, 0, 87.31, 82.41, 0, 0, 82.41, 73.42, 0, 0, 73.42, 65.41, 0, 98.0, 0],
    arp: [349.23, 0, 440, 523.25, 329.63, 0, 392, 493.88, 293.66, 0, 349.23, 440, 261.63, 0, 329.63, 392],
    lead: [523.25, 0, 493.88, 0, 440, 0, 0, 392, 349.23, 0, 392, 0, 329.63, 0, 0, 0],
    kickSteps: [0, 6, 8, 14],
    waveBass: 'sine',
    waveLead: 'triangle',
    padFreqs: [174.61, 164.81, 146.83, 130.81],
  },
  arcade: {
    name: 'انرژی آرکید',
    bpm: 132,
    // Happy upbeat runner melody in C major (C -> G -> Am -> F)
    bass: [130.81, 0, 130.81, 0, 98.0, 0, 98.0, 0, 110.0, 0, 110.0, 0, 87.31, 0, 130.81, 0],
    arp: [261.63, 329.63, 392, 523.25, 196, 246.94, 293.66, 392, 220, 261.63, 329.63, 440, 174.61, 220, 261.63, 349.23],
    lead: [523.25, 0, 659.25, 0, 587.33, 523.25, 493.88, 0, 440, 0, 523.25, 0, 659.25, 0, 523.25, 0],
    kickSteps: [0, 2, 4, 8, 10, 12],
    waveBass: 'triangle',
    waveLead: 'triangle',
    padFreqs: [261.63, 196, 220, 174.61],
  },
  off: {
    name: 'خاموش',
    bpm: 100,
  },
};

class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.enabled = save.audioEnabled;
    this.trackId = save.musicTrack || 'shuto';
    this.musicStep = 0;
    this.musicAccum = 0;
  }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      // Clean mastering bus with gentle compressor to prevent clipping on phone speakers (ZERO noise/hiss!)
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 3;
      comp.connect(this.ctx.destination);

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(comp);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.enabled ? 0.9 : 0;
      this.sfxBus.connect(this.master);

      // Silky low-pass filter on music bus for warm studio sound
      const musicFilter = this.ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 2600;
      musicFilter.Q.value = 0.5;
      musicFilter.connect(this.master);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.trackId === 'off' ? 0 : 0.42;
      this.musicBus.connect(musicFilter);
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  setSfxEnabled(on) {
    this.enabled = on;
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.04);
    }
  }
  setMusicTrack(id) {
    this.trackId = MUSIC_TRACKS[id] ? id : 'off';
    this.musicStep = 0;
    this.musicAccum = 0;
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this.trackId === 'off' ? 0 : 0.42, this.ctx.currentTime, 0.08);
    }
  }
  tone(freq, endFreq, dur, type = 'sine', vol = 0.08, delay = 0, bus = null) {
    const dest = bus || this.sfxBus;
    if (!this.ctx || !dest) return;
    if (!bus && !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }
  coin(combo = 0) {
    const base = 698 + Math.min(combo, 10) * 28;
    this.tone(base, base * 1.25, 0.09, 'sine', 0.07);
    this.tone(base * 1.5, base * 1.5, 0.11, 'triangle', 0.038, 0.04);
  }
  jump() { this.tone(250, 520, 0.13, 'sine', 0.065); }
  slide() { this.tone(310, 130, 0.12, 'triangle', 0.055); }
  lane() { this.tone(340, 420, 0.05, 'sine', 0.035); }
  powerup() {
    this.tone(440, 659, 0.12, 'triangle', 0.065, 0);
    this.tone(659, 880, 0.14, 'triangle', 0.055, 0.07);
    this.tone(880, 1175, 0.18, 'sine', 0.05, 0.14);
  }
  win() {
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.08, 0);
    this.tone(659.25, 659.25, 0.14, 'triangle', 0.08, 0.13);
    this.tone(783.99, 783.99, 0.14, 'triangle', 0.08, 0.26);
    this.tone(1046.5, 1046.5, 0.36, 'sine', 0.09, 0.39);
  }
  boardBreak() {
    this.tone(240, 68, 0.26, 'triangle', 0.1);
    this.tone(460, 160, 0.18, 'sine', 0.055);
  }
  crash() {
    this.tone(150, 42, 0.36, 'triangle', 0.12);
    this.tone(92, 34, 0.42, 'sine', 0.08);
  }
  updateMusic(dt, active) {
    if (!this.ctx || !this.musicBus || this.trackId === 'off' || !active) {
      if (this.musicBus && this.ctx) {
        this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }
    this.musicBus.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.12);
    const tr = MUSIC_TRACKS[this.trackId];
    const stepDur = (60 / tr.bpm) / 2; // crisp 8th-note grid
    this.musicAccum += dt;
    if (this.musicAccum < stepDur) return;
    this.musicAccum -= stepDur;

    const s = this.musicStep % 16;
    // Kick (pure pitched sine sweep — punchy, ZERO hiss!)
    if (tr.kickSteps.includes(s)) {
      this.tone(148, 44, 0.14, 'sine', 0.24, 0, this.musicBus);
    }
    // Bassline
    const bassFreq = tr.bass[s];
    if (bassFreq > 0) {
      this.tone(bassFreq, bassFreq * 0.99, stepDur * 1.45, tr.waveBass, 0.16, 0, this.musicBus);
    }
    // Arpeggio sparkle
    const arpFreq = tr.arp[s];
    if (arpFreq > 0) {
      this.tone(arpFreq, arpFreq, stepDur * 0.72, 'triangle', 0.048, 0, this.musicBus);
    }
    // Melody lead
    const leadFreq = tr.lead[s];
    if (leadFreq > 0) {
      this.tone(leadFreq, leadFreq, stepDur * 1.5, tr.waveLead, 0.072, 0, this.musicBus);
    }
    // Soft warm chord pad on every bar change
    if (s % 4 === 0) {
      const pFreq = tr.padFreqs[Math.floor(s / 4)];
      this.tone(pFreq, pFreq, stepDur * 3.8, 'sine', 0.042, 0, this.musicBus);
      this.tone(pFreq * 1.5, pFreq * 1.5, stepDur * 3.8, 'sine', 0.025, 0, this.musicBus);
    }
    this.musicStep += 1;
  }
  updateAmbience() {
    // Removed white-noise hiss buffer completely for clean crystal-clear audio!
  }
}
const sfx = new SoundFX();

/* ---------- Three.js Renderer + Optimized High-FPS WebGL Config ---------- */
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: (window.devicePixelRatio || 1) <= 1.6,
  preserveDrawingBuffer: false, // Huge FPS win! We render right before toDataURL in Photo Mode.
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // Much faster than PCFSoftShadowMap!
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(MOODS.dusk.fogColor, MOODS.dusk.fogDensity);

// Procedural IBL reflections so wet puddles, glass & metal look genuinely realistic!
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 340);
camera.position.set(0, 3.8, 8.2);

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.dampingFactor = 0.06;
orbit.enablePan = false;
orbit.minDistance = 2.4;
orbit.maxDistance = 13;
orbit.maxPolarAngle = Math.PI * 0.49;
orbit.enabled = false;

/* ---------- Realistic Atmospheric Sky Dome ---------- */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTop: { value: new THREE.Color(MOODS.dusk.skyTop) },
    uMid: { value: new THREE.Color(MOODS.dusk.skyMid) },
    uHorizon: { value: new THREE.Color(MOODS.dusk.skyHorizon) },
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTop;
    uniform vec3 uMid;
    uniform vec3 uHorizon;
    varying vec3 vWorldPos;
    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = dir.y;
      vec3 col = mix(uHorizon, uMid, smoothstep(-0.04, 0.22, h));
      col = mix(col, uTop, smoothstep(0.20, 0.72, h));
      float glow = exp(-pow(max(h + 0.02, 0.0) * 6.5, 2.0));
      col += uHorizon * glow * 0.28;
      // Soft atmospheric sun/moon disc straight down the avenue
      float sun = pow(max(dot(dir, normalize(vec3(0.18, 0.14, -1.0))), 0.0), 48.0);
      col += uHorizon * sun * 0.45;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(260, 28, 18), skyMat));

/* ---------- Lights ---------- */
const hemiLight = new THREE.HemisphereLight(MOODS.dusk.hemiSky, MOODS.dusk.hemiGround, MOODS.dusk.hemiIntensity);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(MOODS.dusk.sunColor, MOODS.dusk.sunIntensity);
sunLight.position.set(16, 26, 12);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(512, 512);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 75;
sunLight.shadow.camera.left = -16;
sunLight.shadow.camera.right = 16;
sunLight.shadow.camera.top = 24;
sunLight.shadow.camera.bottom = -18;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(MOODS.dusk.rimColor, MOODS.dusk.rimIntensity);
rimLight.position.set(-14, 10, -24);
scene.add(rimLight);

const playerSpot = new THREE.PointLight(0xfff0dc, 1.5, 12, 1.6);
playerSpot.position.set(0, 3.0, 2.0);
scene.add(playerSpot);

/* ---------- Realistic Procedural PBR Textures ---------- */
function makeWetAsphaltMaps() {
  const size = 512;
  const colC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  colC.width = rghC.width = size;
  colC.height = rghC.height = size;
  const c = colC.getContext('2d');
  const r = rghC.getContext('2d');

  // Base dark asphalt grain
  c.fillStyle = '#1b1f29';
  c.fillRect(0, 0, size, size);
  r.fillStyle = '#999999'; // damp matte base
  r.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 22 + Math.floor(Math.random() * 24);
    c.fillStyle = `rgb(${v},${v + 2},${v + 7})`;
    c.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear lanes
  const lanesX = [size * 0.25, size * 0.5, size * 0.75];
  lanesX.forEach((lx) => {
    for (const off of [-28, 28]) {
      const grad = c.createLinearGradient(lx + off - 18, 0, lx + off + 18, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, 'rgba(10,12,18,0.42)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = grad;
      c.fillRect(lx + off - 18, 0, 36, size);
    }
  });

  // Glossy rainwater puddles in roughness map!
  for (let i = 0; i < 16; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rx = 28 + Math.random() * 68;
    const ry = 48 + Math.random() * 110;
    const g = r.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(16,16,16,0.92)'); // mirror-wet!
    g.addColorStop(0.65, 'rgba(42,42,42,0.55)');
    g.addColorStop(1, 'rgba(150,150,150,0)');
    r.fillStyle = g;
    r.save();
    r.translate(px, py);
    r.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    r.beginPath();
    r.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
    r.fill();
    r.restore();

    // Slightly darken puddle in albedo
    c.fillStyle = 'rgba(8,12,20,0.22)';
    c.beginPath();
    c.ellipse(px, py, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    c.fill();
  }

  // Crisp realistic road lane markings
  c.fillStyle = 'rgba(235,240,255,0.78)';
  for (const x of [size * 0.37, size * 0.63]) {
    for (let y = 16; y < size; y += 128) {
      c.fillRect(x - 3, y, 6, 62);
    }
  }
  // Solid shoulder lines
  c.fillStyle = 'rgba(255,215,170,0.55)';
  c.fillRect(22, 0, 7, size);
  c.fillRect(size - 29, 0, 7, size);

  const map = new THREE.CanvasTexture(colC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughMap = new THREE.CanvasTexture(rghC);
  roughMap.wrapS = roughMap.wrapT = THREE.RepeatWrapping;
  roughMap.repeat.set(1, 2);
  return { map, roughMap };
}

function makeFacadeTextures(variant) {
  const c = document.createElement('canvas');
  const e = document.createElement('canvas');
  c.width = e.width = 256;
  c.height = e.height = 512;
  const ctx = c.getContext('2d');
  const em = e.getContext('2d');

  ctx.fillStyle = variant === 0 ? '#1d2433' : variant === 1 ? '#292731' : '#18212f';
  ctx.fillRect(0, 0, 256, 512);
  em.fillStyle = '#000000';
  em.fillRect(0, 0, 256, 512);

  // Subtle architectural mullions
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 2, 512);
  for (let y = 0; y < 512; y += 24) ctx.fillRect(0, y, 256, 2);

  const rows = variant === 1 ? 18 : 24;
  const cols = variant === 1 ? 6 : 8;
  const cw = 256 / cols;
  const ch = 512 / rows;

  for (let ry = 0; ry < rows; ry++) {
    const floorLitBias = Math.random() * 0.55 + 0.15;
    for (let cx = 0; cx < cols; cx++) {
      const lit = Math.random() < floorLitBias;
      const wx = cx * cw + 4;
      const wy = ry * ch + 4;
      const ww = cw - 8;
      const wh = ch - 8;
      // Glass tint
      ctx.fillStyle = lit ? '#364a66' : '#131926';
      ctx.fillRect(wx, wy, ww, wh);
      if (lit) {
        const warm = Math.random() > 0.35;
        const a = (0.35 + Math.random() * 0.6).toFixed(2);
        em.fillStyle = warm ? `rgba(255, 224, 178, ${a})` : `rgba(170, 228, 255, ${a})`;
        em.fillRect(wx, wy, ww, wh);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(e);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

function makeHighwaySignTexture(labelA, labelB) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d2624';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#d4f5ee';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#f2fffc';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(labelA, 256, 58);
  ctx.fillStyle = '#73ffd8';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(labelB, 256, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.25, 'rgba(255,210,165,0.45)');
  g.addColorStop(1, 'rgba(255,160,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function makeHazardStripeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b202d';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ff6b4a';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeReflectionStripTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 128, 6, 64, 128, 120);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  return new THREE.CanvasTexture(c);
}

const asphaltMaps = makeWetAsphaltMaps();
const facadeSets = [makeFacadeTextures(0), makeFacadeTextures(1), makeFacadeTextures(2)];
const signTexA = makeHighwaySignTexture('SHUTO EXPRESSWAY  ↑', 'NIKAN DISTRICT · C1');
const signTexB = makeHighwaySignTexture('EDENFALL BAY  ↗', 'OUTER LOOP · 24H');
const glowTex = makeGlowSpriteTexture();
const hazardTex = makeHazardStripeTexture();
const reflTex = makeReflectionStripTexture();

/* ---------- Materials ---------- */
const mats = {
  road: new THREE.MeshStandardMaterial({
    map: asphaltMaps.map,
    roughnessMap: asphaltMaps.roughMap,
    color: MOODS.dusk.roadTint,
    roughness: MOODS.dusk.roadRoughness,
    metalness: MOODS.dusk.roadMetalness,
    bumpMap: asphaltMaps.roughMap,
    bumpScale: 0.025,
  }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x353947, roughness: 0.82, metalness: 0.1 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.34, metalness: 0.78 }),
  neonA: new THREE.MeshBasicMaterial({ color: MOODS.dusk.neonA }),
  neonB: new THREE.MeshBasicMaterial({ color: MOODS.dusk.neonB }),
  facades: facadeSets.map((f) => new THREE.MeshStandardMaterial({
    map: f.map,
    emissiveMap: f.emissiveMap,
    emissive: new THREE.Color(MOODS.dusk.facadeEmissive),
    emissiveIntensity: MOODS.dusk.facadeIntensity,
    roughness: 0.38,
    metalness: 0.42,
  })),
  roof: new THREE.MeshStandardMaterial({ color: 0x1d2230, roughness: 0.72, metalness: 0.25 }),
  treeTrunk: new THREE.MeshStandardMaterial({ color: 0x3a2c2b, roughness: 0.92 }),
  treeBloom: new THREE.MeshStandardMaterial({
    color: MOODS.dusk.treeColor,
    emissive: new THREE.Color(MOODS.dusk.treeColor),
    emissiveIntensity: 0.14,
    roughness: 0.75,
  }),
  gold: new THREE.MeshStandardMaterial({
    color: 0xffd15c,
    emissive: 0xff9b21,
    emissiveIntensity: 0.6,
    roughness: 0.18,
    metalness: 0.9,
  }),
  tramBody: new THREE.MeshStandardMaterial({ color: 0xe6ebf5, roughness: 0.22, metalness: 0.55 }),
  tramGlass: new THREE.MeshStandardMaterial({
    color: 0x122238,
    emissive: 0x1f477a,
    emissiveIntensity: 0.38,
    roughness: 0.08,
    metalness: 0.92,
  }),
  barrierBody: new THREE.MeshStandardMaterial({ color: 0x252a38, roughness: 0.48, metalness: 0.48 }),
  lampGlow: new THREE.SpriteMaterial({
    map: glowTex,
    color: MOODS.dusk.neonA,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  hazard: new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.42,
    metalness: 0.35,
    emissive: new THREE.Color(0xff4a2a),
    emissiveMap: hazardTex,
    emissiveIntensity: 0.25,
  }),
  reflA: new THREE.MeshBasicMaterial({
    map: reflTex,
    color: MOODS.dusk.neonA,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  reflB: new THREE.MeshBasicMaterial({
    map: reflTex,
    color: MOODS.dusk.neonB,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  headlightPool: new THREE.MeshBasicMaterial({
    map: reflTex,
    color: 0xffd6b0,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
  coinGlow: new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd15c,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }),
};

/* ---------- Single Shared GLTF + Draco Loader (Instant WASM Reuse!) ---------- */
const sharedDraco = new DRACOLoader();
sharedDraco.setDecoderPath('./vendor/draco/');
const sharedLoader = new GLTFLoader();
sharedLoader.setDRACOLoader(sharedDraco);

/* ---------- Cached Power-Up Materials (Zero Per-Spawn Allocations!) ---------- */
const mysteryBoxMat = new THREE.MeshStandardMaterial({ color: 0x9b5cff, emissive: 0x7d3cff, emissiveIntensity: 0.72, roughness: 0.22, metalness: 0.6 });
const powerupMatCache = new Map();
function getPowerupMats(color) {
  if (!powerupMatCache.has(color)) {
    powerupMatCache.set(color, {
      core: new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.78, roughness: 0.18, metalness: 0.7 }),
      ring: new THREE.MeshBasicMaterial({ color }),
    });
  }
  return powerupMatCache.get(color);
}

/* ---------- Rich Realistic City Chunks (SHUTO × git.gp) ---------- */
const chunks = [];
const treeSlots = []; // Upgrade existing marshmallow trees live once prop_tree.glb finishes loading!
const worldGroup = new THREE.Group();
scene.add(worldGroup);

// Distant atmospheric skyline ring
const distantGroup = new THREE.Group();
for (let i = 0; i < 30; i++) {
  const angle = (i / 30) * Math.PI * 2;
  const radius = 105 + (i % 3) * 18;
  const w = 12 + ((i * 7) % 10);
  const h = 34 + ((i * 19) % 58);
  const d = 12 + ((i * 5) % 9);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.roof);
  tower.position.set(Math.cos(angle) * radius, h * 0.5 - 6, Math.sin(angle) * radius - 60);
  distantGroup.add(tower);
}
scene.add(distantGroup);

function buildTree(x, z) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 2.2, 7), mats.treeTrunk);
  trunk.position.y = 1.1;
  g.add(trunk);
  // Layered soft cherry blossom clusters
  const offsets = [[0, 2.9, 0, 1.15], [-0.7, 2.55, 0.35, 0.78], [0.72, 2.65, -0.3, 0.82], [0.1, 3.45, 0.25, 0.74]];
  offsets.forEach(([ox, oy, oz, rad]) => {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), mats.treeBloom);
    puff.position.set(ox, oy, oz);
    puff.scale.set(1.1, 0.76, 1.05);
    g.add(puff);
  });
  g.position.set(x, 0.32, z);
  return g;
}

function buildSkyscraper(side, idx, k) {
  const g = new THREE.Group();
  const w = 7 + ((idx * 3 + k * 5 + (side > 0 ? 2 : 0)) % 7);
  const d = 9 + ((idx * 4 + k * 3) % 8);
  const h = 18 + ((idx * 11 + k * 15 + (side > 0 ? 6 : 0)) % 34);
  const facadeMat = mats.facades[(idx + k + (side > 0 ? 1 : 0)) % mats.facades.length];

  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  main.position.y = h * 0.5;
  g.add(main);

  // Setback upper tier (realistic architecture silhouette!)
  if (h > 26) {
    const topW = w * 0.72;
    const topD = d * 0.7;
    const topH = 4 + (idx % 5);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(topW, topH, topD), facadeMat);
    crown.position.y = h + topH * 0.5;
    g.add(crown);

    // Rooftop antenna + aviation beacon
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 5.5, 6), mats.steel);
    mast.position.set(topW * 0.18, h + topH + 2.75, 0);
    g.add(mast);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), mats.neonA);
    beacon.position.set(topW * 0.18, h + topH + 5.5, 0);
    g.add(beacon);
  }

  // Rooftop mechanical parapet
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.45, d + 0.3), mats.roof);
  parapet.position.y = h + 0.15;
  g.add(parapet);

  // Sleek SHUTO vertical accent strip on inner edge
  if ((idx + k) % 2 === 0) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, h * 0.78, 0.2),
      (idx + (side > 0 ? 1 : 0)) % 2 === 0 ? mats.neonB : mats.neonA
    );
    strip.position.set(side < 0 ? w * 0.5 + 0.08 : -w * 0.5 - 0.08, h * 0.44, d * 0.24);
    g.add(strip);
  }

  // Realistic glowing horizontal storefront / billboard on inner face
  if (k === 0 && idx % 2 === 1) {
    const bb = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 2.6, 5.2),
      side < 0 ? mats.neonB : mats.neonA
    );
    bb.position.set(side < 0 ? w * 0.5 + 0.16 : -w * 0.5 - 0.16, 7.2, 0);
    g.add(bb);
  }

  return g;
}

function buildChunk(idx) {
  const g = new THREE.Group();
  g.position.z = -idx * CHUNK_LEN;

  // Wet PBR asphalt deck
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LEN), mats.road);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  g.add(road);

  for (const side of [-1, 1]) {
    // Concrete Jersey barrier curb + top steel guardrail
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, CHUNK_LEN), mats.concrete);
    curb.position.set(side * (ROAD_WIDTH * 0.5 + 0.46), 0.22, 0);
    curb.receiveShadow = true;
    g.add(curb);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, CHUNK_LEN), mats.steel);
    rail.position.set(side * (ROAD_WIDTH * 0.5 + 0.35), 0.92, 0);
    g.add(rail);

    // Subtle recessed LED guide strip along curb
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.07, CHUNK_LEN),
      side < 0 ? mats.neonA : mats.neonB
    );
    strip.position.set(side * (ROAD_WIDTH * 0.5 + 0.02), 0.44, 0);
    g.add(strip);

    // Sidewalk terrace plaza
    const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(44, CHUNK_LEN), mats.roof);
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(side * (ROAD_WIDTH * 0.5 + 22.9), 0.04, 0);
    g.add(sidewalk);

    // Curved-look streetlamp with soft volumetric halo sprite
    const lampZ = -CHUNK_LEN * 0.22;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 6.2, 8), mats.steel);
    pole.position.set(side * (ROAD_WIDTH * 0.5 + 1.05), 3.1, lampZ);
    g.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.12), mats.steel);
    arm.position.set(side * (ROAD_WIDTH * 0.5 + 0.12), 6.12, lampZ);
    g.add(arm);

    const fixture = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.07, 0.22),
      side < 0 ? mats.neonA : mats.neonB
    );
    fixture.position.set(side * (ROAD_WIDTH * 0.5 - 0.55), 6.06, lampZ);
    g.add(fixture);

    const halo = new THREE.Sprite(mats.lampGlow);
    halo.position.set(side * (ROAD_WIDTH * 0.5 - 0.55), 5.85, lampZ);
    halo.scale.set(4.2, 4.2, 1);
    g.add(halo);

    // Wet-road neon reflection smear beneath every streetlamp (SHUTO wet-asphalt look!)
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 12.5),
      side < 0 ? mats.reflA : mats.reflB
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(side * (ROAD_WIDTH * 0.5 - 1.55), 0.02, lampZ);
    g.add(pool);

    // Cherry blossom / stylized Synty tree in sleek planter along the boulevard!
    if (idx % 2 === 0 || side > 0) {
      const slot = buildTree(side * (ROAD_WIDTH * 0.5 + 3.2), CHUNK_LEN * 0.18);
      g.add(slot);
      treeSlots.push(slot);
    }

    // Layered realistic skyscrapers
    for (let k = 0; k < 2; k++) {
      const b = buildSkyscraper(side, idx, k);
      const xOff = ROAD_WIDTH * 0.5 + 8.5 + k * 11.2;
      const zOff = (k - 0.5) * (CHUNK_LEN * 0.48);
      b.position.set(side * xOff, 0, zOff);
      g.add(b);
    }
  }

  // SHUTO overhead highway truss gantry with realistic illuminated direction sign
  if (idx % 2 === 0) {
    const gantry = new THREE.Group();
    gantry.position.z = -CHUNK_LEN * 0.5;
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 8.1, 0.52), mats.steel);
      leg.position.set(side * (ROAD_WIDTH * 0.5 + 1.2), 4.05, 0);
      gantry.add(leg);
    }
    const trussTop = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3.0, 0.46, 0.58), mats.steel);
    trussTop.position.set(0, 7.9, 0);
    gantry.add(trussTop);

    const signMat = new THREE.MeshBasicMaterial({ map: idx % 4 === 0 ? signTexA : signTexB });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.65), signMat);
    sign.position.set(0, 7.85, 0.32);
    gantry.add(sign);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_WIDTH + 1.4, 0.08, 0.12),
      idx % 4 === 0 ? mats.neonB : mats.neonA
    );
    strip.position.set(0, 7.56, 0.3);
    gantry.add(strip);
    g.add(gantry);
  }

  worldGroup.add(g);
  return g;
}

for (let i = 0; i < CHUNK_COUNT; i++) chunks.push(buildChunk(i));

/* ---------- Ambient Flying Sky-Traffic Light Trails (SHUTO Living City) ---------- */
const skyTrails = [];
for (let i = 0; i < 16; i++) {
  const isCyan = i % 2 === 0;
  const trail = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.14, 7 + Math.random() * 8),
    isCyan ? mats.neonB : mats.neonA
  );
  const side = Math.random() > 0.5 ? 1 : -1;
  trail.position.set(
    side * (12 + Math.random() * 24),
    11 + Math.random() * 22,
    -Math.random() * 180
  );
  trail.userData = { spd: (18 + Math.random() * 26) * (Math.random() > 0.4 ? 1 : -1) };
  scene.add(trail);
  skyTrails.push(trail);
}

/* ---------- Finish Gate Arch (for Stage Mode!) ---------- */
const finishArch = new THREE.Group();
for (const side of [-1, 1]) {
  const col = new THREE.Mesh(new THREE.BoxGeometry(0.65, 6.2, 0.65), mats.gold);
  col.position.set(side * (ROAD_WIDTH * 0.5 - 0.1), 3.1, 0);
  finishArch.add(col);
}
const archBeam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.0, 0.9, 0.7), mats.gold);
archBeam.position.set(0, 6.1, 0);
finishArch.add(archBeam);
const finishLine = new THREE.Mesh(
  new THREE.PlaneGeometry(ROAD_WIDTH, 1.4),
  new THREE.MeshBasicMaterial({ color: 0xffd15c, transparent: true, opacity: 0.75 })
);
finishLine.rotation.x = -Math.PI / 2;
finishLine.position.y = 0.04;
finishArch.add(finishLine);
finishArch.visible = false;
scene.add(finishArch);

/* ---------- Particles (Rain + Cherry Blossom Petals) ---------- */
function createParticleLayer(count, size, color, spreadX, spreadY, spreadZ, opacity) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spreadX;
    pos[i * 3 + 1] = Math.random() * spreadY;
    pos[i * 3 + 2] = -Math.random() * spreadZ + 12;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color, size, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  return { pts, mat, spreadX, spreadY, spreadZ };
}
const rainLayer = createParticleLayer(340, 0.12, 0xc2ecff, 34, 18, 92, MOODS.dusk.rainOpacity);
const petalLayer = createParticleLayer(130, 0.24, 0xffc6d6, 38, 15, 88, MOODS.dusk.petalOpacity);

/* ---------- Pooled Burst FX (Zero GC / Zero Shader Stutter!) ---------- */
const POOL_SIZE = 72;
const burstGeo = new THREE.OctahedronGeometry(0.11, 0);
const burstPool = [];
for (let i = 0; i < POOL_SIZE; i++) {
  const m = new THREE.Mesh(
    burstGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })
  );
  m.visible = false;
  m.userData = { active: false, life: 0, maxLife: 0.45, v: new THREE.Vector3() };
  scene.add(m);
  burstPool.push(m);
}
let poolCursor = 0;
function spawnBurst(pos, color, count = 8, speed = 6.5) {
  for (let i = 0; i < count; i++) {
    const m = burstPool[poolCursor];
    poolCursor = (poolCursor + 1) % POOL_SIZE;
    m.visible = true;
    m.position.copy(pos);
    m.material.color.setHex(color);
    m.material.opacity = 1;
    m.userData.active = true;
    m.userData.life = 0.42;
    m.userData.maxLife = 0.42;
    m.userData.v.set(
      (Math.random() - 0.5) * speed,
      Math.random() * speed * 0.72 + 2.0,
      (Math.random() - 0.5) * speed
    );
  }
}

/* ---------- Player & Dual-Animation Rigged Character Pipeline ---------- */
const playerRoot = new THREE.Group();
scene.add(playerRoot);
const characterAnchor = new THREE.Group();
playerRoot.add(characterAnchor);

const shadowMesh = new THREE.Mesh(
  new THREE.CircleGeometry(0.66, 24),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
);
shadowMesh.rotation.x = -Math.PI / 2;
shadowMesh.position.y = 0.03;
scene.add(shadowMesh);

const hoverboardGroup = new THREE.Group();
const deckMat = new THREE.MeshStandardMaterial({ color: 0x202738, roughness: 0.28, metalness: 0.72 });
const deckGlowMat = new THREE.MeshBasicMaterial({ color: 0x48e5ff });
const deck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 2.12), deckMat);
deck.position.y = 0.14;
hoverboardGroup.add(deck);
const deckGlow = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.045, 2.18), deckGlowMat);
deckGlow.position.y = 0.1;
hoverboardGroup.add(deckGlow);
const deckNose = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.36), deckGlowMat);
deckNose.position.set(0, 0.18, -1.1);
deckNose.rotation.x = 0.22;
hoverboardGroup.add(deckNose);
hoverboardGroup.visible = false;
playerRoot.add(hoverboardGroup);

function applyEquippedBoardStyle() {
  const b = getActiveBoard();
  deckMat.color.setHex(b.deckColor);
  deckGlowMat.color.setHex(b.glowColor);
}
applyEquippedBoardStyle();

/* ---------- Visible Jetpack Mesh (shown during Jetpack flight!) ---------- */
const jetpackGroup = new THREE.Group();
const jpBodyMat = new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.3, metalness: 0.8 });
const jpGlowMat = new THREE.MeshBasicMaterial({ color: 0xffa838 });
for (const sx of [-0.18, 0.18]) {
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.62, 12), jpBodyMat);
  tank.position.set(sx, 1.08, 0.28);
  jetpackGroup.add(tank);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.16, 10), mats.steel);
  nozzle.position.set(sx, 0.72, 0.28);
  jetpackGroup.add(nozzle);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 8), jpGlowMat);
  flame.rotation.x = Math.PI;
  flame.position.set(sx, 0.42, 0.28);
  jetpackGroup.add(flame);
}
const jpBridge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.12), mats.neonB);
jpBridge.position.set(0, 1.12, 0.24);
jetpackGroup.add(jpBridge);
jetpackGroup.visible = false;
playerRoot.add(jetpackGroup);

/* ---------- Flying Mini-Teddy Companion Drone ---------- */
const buddyGroup = new THREE.Group();
const buddyHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), mats.gold);
buddyGroup.add(buddyHead);
for (const s of [-1, 1]) {
  const bEar = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mats.gold);
  bEar.position.set(s * 0.14, 0.14, 0);
  buddyGroup.add(bEar);
}
const buddyHalo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 16), mats.neonB);
buddyHalo.rotation.x = Math.PI / 2;
buddyGroup.add(buddyHalo);
buddyGroup.position.set(0.88, 2.05, 0.15);
playerRoot.add(buddyGroup);
let buddyGiftTimer = 12;
let headstartTimer = 0;
let rivalLaneX = LANES[2];
let rivalHopY = 0;

/* ---------- Villain Chaser (sword f — 113-joint Rigged Model) ---------- */
const chaserRoot = new THREE.Group();
chaserRoot.position.set(0, 0, 12);
chaserRoot.visible = false;
scene.add(chaserRoot);

const chaserAnchor = new THREE.Group();
chaserRoot.add(chaserAnchor);

const chaserShadow = new THREE.Mesh(
  new THREE.CircleGeometry(0.82, 24),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
);
chaserShadow.rotation.x = -Math.PI / 2;
chaserShadow.position.y = 0.03;
chaserRoot.add(chaserShadow);

const chaserGlowLight = new THREE.PointLight(0xff3355, 2.6, 10, 1.5);
chaserGlowLight.position.set(0, 1.6, 0.6);
chaserRoot.add(chaserGlowLight);

/* ---------- Holographic Ghost Runner (Best-Score Pacer!) ---------- */
const ghostGroup = new THREE.Group();
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x48e5ff, transparent: true, opacity: 0.34, depthWrite: false });
const ghostBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.85, 6, 10), ghostMat);
ghostBody.position.y = 0.78;
ghostGroup.add(ghostBody);
const ghostHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), ghostMat);
ghostHead.position.y = 1.48;
ghostGroup.add(ghostHead);
const ghostRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.5, 0.04, 6, 20),
  new THREE.MeshBasicMaterial({ color: 0x48e5ff, transparent: true, opacity: 0.55 })
);
ghostRing.rotation.x = Math.PI / 2;
ghostRing.position.y = 0.06;
ghostGroup.add(ghostRing);
ghostGroup.visible = false;
scene.add(ghostGroup);

let rivalModel = null;
let rivalMixer = null;
let rivalCharId = '';
let rivalDist = 0;
let rivalLoading = false;

function ensureFamilyRival() {
  const activeId = getActiveChar().id;
  const candidates = CHARACTER_ROSTER.filter((c) => c.unlockedByDefault && c.id !== activeId && c.modelRun);
  if (candidates.length === 0 || rivalLoading) return;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  if (pick.id === rivalCharId && rivalModel) return;

  rivalLoading = true;
  sharedLoader.load(
    pick.modelRun,
    (gltf) => {
      rivalLoading = false;
      if (rivalMixer) { rivalMixer.stopAllAction(); rivalMixer = null; }
      if (rivalModel) { ghostGroup.remove(rivalModel); rivalModel = null; }
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      model.scale.setScalar(size.y > 0.001 ? pick.targetHeight / size.y : 1);
      model.updateMatrixWorld(true);
      const grounded = new THREE.Box3().setFromObject(model);
      const center = new THREE.Vector3();
      grounded.getCenter(center);
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= grounded.min.y;
      model.rotation.y = Math.PI; // face forward (-Z) racing beside player!
      ghostGroup.add(model);
      ghostBody.visible = false;
      ghostHead.visible = false;
      rivalModel = model;
      rivalCharId = pick.id;
      if (gltf.animations && gltf.animations.length > 0) {
        rivalMixer = new THREE.AnimationMixer(model);
        const act = rivalMixer.clipAction(gltf.animations[0]);
        act.enabled = true;
        act.paused = false;
        act.timeScale = 1.25;
        act.play();
      }
    },
    undefined,
    () => { rivalLoading = false; }
  );
}

let chaserMixer = null;
let chaserAction = null;
let chaserReady = false;
let chaserZ = 12;
let chaserX = 0;
let chaserTargetZ = 12;
let chaserAlertTimer = 0; // >0 means villain is actively close behind (2nd hit = caught!)
let slowdownTimer = 0;    // >0 means Nikan just stumbled and is running slower

function loadChaser() {
  sharedLoader.load('./assets/chaser_model.glb', (gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.001 ? 2.15 / size.y : 1; // taller imposing villain behind little Nikan!
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);
    const g = new THREE.Box3().setFromObject(model);
    const c = new THREE.Vector3();
    g.getCenter(c);
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= g.min.y;

    chaserAnchor.rotation.y = Math.PI; // face forward (-Z) chasing Nikan
    chaserAnchor.add(model);

    // Load matching 113-joint Running animation clip
    sharedLoader.load('./assets/chaser_run.glb', (animGltf) => {
      if (animGltf.animations && animGltf.animations.length > 0) {
        chaserMixer = new THREE.AnimationMixer(model);
        chaserAction = chaserMixer.clipAction(animGltf.animations[0]);
        chaserAction.enabled = true;
        chaserAction.paused = false;
        chaserAction.timeScale = 1.05;
        chaserAction.play();
      }
      chaserReady = true;
    }, undefined, () => { chaserReady = true; });
  });
}

let characterModel = null;
let characterBaseY = 0;
let mixer = null;
const animActions = {};
let activeAction = null;
let isRigged = false;
let charLoadToken = 0; // Prevents async race condition where rapid switching fuses two characters!
const characterCache = new Map(); // Instant 0ms switching once a character is loaded!

function stripRootDrift(clip, yawOffsetRad = 0) {
  // Prevent AI-rigged animation clips from drifting Nikan sideways or facing angled (e.g. Regular_Jump baked -36° Hips yaw!)
  const qOffset = yawOffsetRad !== 0
    ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOffsetRad)
    : null;
  const qTmp = new THREE.Quaternion();

  clip.tracks.forEach((track) => {
    if (track.name.endsWith('.position') && /hips|pelvis|root/i.test(track.name)) {
      const vals = track.values;
      if (vals.length >= 3) {
        const baseX = vals[0];
        const baseZ = vals[2];
        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = baseX;
          vals[i + 2] = baseZ;
        }
      }
    } else if (qOffset && track.name.endsWith('.quaternion') && /^hips\./i.test(track.name)) {
      const vals = track.values;
      for (let i = 0; i < vals.length; i += 4) {
        qTmp.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
        qTmp.premultiply(qOffset).normalize();
        vals[i] = qTmp.x;
        vals[i + 1] = qTmp.y;
        vals[i + 2] = qTmp.z;
        vals[i + 3] = qTmp.w;
      }
    }
  });
  return clip;
}

function playAnim(name, speed = 1, fade = 0.2) {
  if (!isRigged || !animActions[name]) return;
  const next = animActions[name];
  if (activeAction === next) {
    next.timeScale = speed;
    return;
  }
  if (activeAction) activeAction.fadeOut(fade);
  next.enabled = true;
  next.paused = false;
  next.timeScale = speed;
  next.reset().fadeIn(fade).play();
  activeAction = next;
}

function ensureMissingClips(activeChar, entry, token) {
  const extraClips = [
    { key: 'walk', url: activeChar.modelWalk, once: false, yawOffset: 0 },
    { key: 'jump', url: activeChar.modelJump, once: true, yawOffset: ((activeChar.jumpYawOffsetDeg || 0) * Math.PI) / 180 },
    { key: 'slide', url: activeChar.modelSlide, once: true, yawOffset: 0 },
    { key: 'dance', url: activeChar.modelDance, once: false, yawOffset: 0 },
  ].filter((c) => !!c.url && !entry.clips[c.key]);

  if (extraClips.length === 0) return;

  extraClips.forEach((meta) => {
    sharedLoader.load(
      meta.url,
      (clipGltf) => {
        if (clipGltf.animations && clipGltf.animations.length > 0) {
          const cleanClip = stripRootDrift(clipGltf.animations[0].clone(), meta.yawOffset || 0);
          entry.clips[meta.key] = cleanClip;
          if (token === charLoadToken && mixer && !animActions[meta.key]) {
            const action = mixer.clipAction(cleanClip);
            action.enabled = false;
            if (meta.once) {
              action.setLoop(THREE.LoopOnce, 1);
              action.clampWhenFinished = true;
            }
            animActions[meta.key] = action;
            if (meta.key === 'walk' && state === 'menu') {
              playAnim('walk', 1.08, 0.16);
            }
            rigStatusEl.textContent = `${activeChar.name}: ${Object.keys(animActions).length} انیمیشن (آماده ✓)`;
          }
        }
      },
      undefined,
      () => {}
    );
  });
}

function mountCachedCharacter(activeChar, entry, isSwap, token) {
  // Always clear EVERY child from characterAnchor so two characters can NEVER overlap!
  if (mixer) {
    mixer.stopAllAction();
    mixer = null;
  }
  Object.keys(animActions).forEach((k) => { delete animActions[k]; });
  activeAction = null;
  characterAnchor.clear();

  characterModel = entry.model;
  characterBaseY = entry.baseY;
  characterAnchor.rotation.y = state === 'menu' ? (save.flip180 ? Math.PI : 0) : (save.flip180 ? 0 : Math.PI);
  characterAnchor.add(entry.model);

  if (entry.clips.run) {
    isRigged = true;
    mixer = new THREE.AnimationMixer(entry.model);
    Object.entries(entry.clips).forEach(([key, clip]) => {
      const action = mixer.clipAction(clip);
      action.enabled = false;
      if (key === 'jump' || key === 'slide') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      animActions[key] = action;
    });
    const initialAnim = (state === 'menu' && animActions.walk) ? 'walk' : 'run';
    playAnim(initialAnim, initialAnim === 'walk' ? 1.08 : 1.0, 0.05);
    rigStatusEl.textContent = `${activeChar.name}: ${Object.keys(animActions).length} انیمیشن (آماده ✓)`;
    ensureMissingClips(activeChar, entry, token);
    if (save.equippedDance && save.equippedDance !== 'default') applySelectedDance();
  } else {
    isRigged = false;
  }

  loadingBar.style.width = '100%';
  if (!isSwap) setTimeout(() => loadingScreen.classList.add('done'), 180);
  else showToast(`${activeChar.name} ✓`);
}

function loadCharacter(isSwap = false) {
  const token = ++charLoadToken; // Monotonic guard cancels ALL stale in-flight swaps!
  const activeChar = CHARACTER_ROSTER.find((c) => c.id === save.selectedChar) || CHARACTER_ROSTER[0];

  // Instant 0ms swap from in-memory cache!
  if (characterCache.has(activeChar.id)) {
    mountCachedCharacter(activeChar, characterCache.get(activeChar.id), isSwap, token);
    return;
  }

  // Clear previous character immediately during load so two rigs never collide
  if (isSwap) {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    Object.keys(animActions).forEach((k) => { delete animActions[k]; });
    activeAction = null;
    isRigged = false;
    characterAnchor.clear();
    characterModel = null;
    showToast(`در حال بارگذاری ${activeChar.name}...`);
  } else {
    loadingStatus.textContent = `در حال بارگذاری ${activeChar.name}...`;
  }

  sharedLoader.load(
    activeChar.modelRun,
    (gltf) => {
      if (token !== charLoadToken) return; // Stale request — discard cleanly!
      loadingBar.style.width = '68%';

      const model = gltf.scene;
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = size.y > 0.001 ? activeChar.targetHeight / size.y : 1;
      model.scale.setScalar(scale);
      model.updateMatrixWorld(true);
      const grounded = new THREE.Box3().setFromObject(model);
      const center = new THREE.Vector3();
      grounded.getCenter(center);
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= grounded.min.y;

      const entry = { model, baseY: model.position.y, clips: {} };
      if (gltf.animations && gltf.animations.length > 0) {
        entry.clips.run = gltf.animations[0].clone();
      }
      characterCache.set(activeChar.id, entry);

      // Show character IMMEDIATELY without blocking on secondary clips!
      mountCachedCharacter(activeChar, entry, isSwap, token);

      // Quietly prefetch other characters in background after initial boot!
      if (!isSwap) {
        setTimeout(() => prefetchNextCharacter(activeChar.id), 1600);
      }
    },
    (xhr) => {
      if (token === charLoadToken && xhr.total > 0) {
        loadingBar.style.width = `${Math.min(62, Math.round((xhr.loaded / xhr.total) * 58) + 4)}%`;
      }
    },
    () => {
      if (token !== charLoadToken) return;
      loadingStatus.textContent = 'خطا در بارگذاری مدل';
      setTimeout(() => loadingScreen.classList.add('done'), 400);
    }
  );
}

// Quietly warm up remaining characters in background so carousel arrows feel instant!
function prefetchNextCharacter(excludeId) {
  const queue = CHARACTER_ROSTER.filter((c) => c.unlockedByDefault && c.id !== excludeId && !characterCache.has(c.id));
  if (queue.length === 0) return;
  const ch = queue[0];
  sharedLoader.load(ch.modelRun, (gltf) => {
    if (characterCache.has(ch.id)) return;
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; }
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.001 ? ch.targetHeight / size.y : 1;
    model.scale.setScalar(scale);
    model.updateMatrixWorld(true);
    const grounded = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    grounded.getCenter(center);
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= grounded.min.y;
    const entry = { model, baseY: model.position.y, clips: {} };
    if (gltf.animations && gltf.animations.length > 0) entry.clips.run = gltf.animations[0].clone();
    characterCache.set(ch.id, entry);
    // Load walk clip too so menu preview walks immediately on swap!
    if (ch.modelWalk) {
      sharedLoader.load(ch.modelWalk, (wg) => {
        if (wg.animations && wg.animations.length > 0) entry.clips.walk = stripRootDrift(wg.animations[0].clone(), 0);
      });
    }
    setTimeout(() => prefetchNextCharacter(excludeId), 1200);
  });
}

/* ---------- Obstacles, Teddy Coins & Power-Ups ---------- */
const obstacles = [];
const coins = [];
const powerups = [];

/* ---------- Blender-Authored (baku) Prop Templates ---------- */
let propTramTemplate = null;
let propBarrierTemplate = null;
let propTeddyTemplate = null;
let propJeepTemplate = null;
let propTreeTemplate = null;

function loadProps() {
  sharedLoader.load('./assets/prop_tram.glb', (gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; }
    });
    const box = new THREE.Box3().setFromObject(model);
    model.position.y -= box.min.y;
    propTramTemplate = model;
  });

  sharedLoader.load('./assets/prop_barrier.glb', (gltf) => {
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; }
    });
    const box = new THREE.Box3().setFromObject(model);
    model.position.y -= box.min.y;
    propBarrierTemplate = model;
  });

  sharedLoader.load('./assets/prop_teddy_coin.glb', (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    box.getCenter(center);
    model.position.sub(center);
    propTeddyTemplate = model;
  });

  // Synty Explorer 4x4 Jeep (converted from .unitypackage via baku Blender -> Draco WebP GLB!)
  sharedLoader.load('./assets/prop_jeep.glb', (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetH = 2.05;
    model.scale.setScalar(size.y > 0.001 ? targetH / size.y : 1);
    model.updateMatrixWorld(true);
    const g = new THREE.Box3().setFromObject(model);
    const c = new THREE.Vector3();
    g.getCenter(c);
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= g.min.y;
    propJeepTemplate = model;
  });

  // Synty Polygon Generic real 3D tree (replaces marshmallow blob trees live!)
  sharedLoader.load('./assets/prop_tree.glb', (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetH = 6.2;
    model.scale.setScalar(size.y > 0.001 ? targetH / size.y : 1);
    model.updateMatrixWorld(true);
    const g = new THREE.Box3().setFromObject(model);
    const c = new THREE.Vector3();
    g.getCenter(c);
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= g.min.y;
    propTreeTemplate = model;
    treeSlots.forEach((slot) => {
      slot.clear();
      slot.position.y = 0.04;
      const t = propTreeTemplate.clone(true);
      t.rotation.y = Math.random() * Math.PI * 2;
      slot.add(t);
    });
  });
}

function makeLowBarrier() {
  const g = new THREE.Group();
  if (propBarrierTemplate) {
    g.add(propBarrierTemplate.clone(true));
    for (const sx of [-0.88, 0.88]) {
      const halo = new THREE.Sprite(mats.lampGlow);
      halo.position.set(sx, 0.98, 0);
      halo.scale.set(0.95, 0.95, 1);
      g.add(halo);
    }
    g.userData = { type: 'low', halfW: 0.98, height: 0.98, halfD: 0.28 };
    return g;
  }
  // Metal A-frame legs (fallback before GLB finishes loading)
  for (const sx of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 0.56), mats.steel);
    leg.position.set(sx, 0.46, 0);
    leg.castShadow = true;
    g.add(leg);
    // Amber beacon caps
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mats.neonA);
    beacon.position.set(sx, 1.0, 0);
    g.add(beacon);
    const halo = new THREE.Sprite(mats.lampGlow);
    halo.position.set(sx, 1.0, 0);
    halo.scale.set(0.9, 0.9, 1);
    g.add(halo);
  }
  // Striped hazard board
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.48, 0.18), mats.hazard);
  board.position.y = 0.68;
  board.castShadow = true;
  g.add(board);
  const lowBar = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.14), mats.steel);
  lowBar.position.y = 0.28;
  g.add(lowBar);
  g.userData = { type: 'low', halfW: 0.98, height: 0.98, halfD: 0.28 };
  return g;
}

function makeOverheadGate() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.9, 0.28), mats.steel);
    leg.position.set(s * 1.06, 1.45, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.32, 1.06, 0.36), mats.hazard);
  panel.position.y = 2.1;
  panel.castShadow = true;
  g.add(panel);
  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.1, 0.42), mats.steel);
  trimTop.position.y = 2.64;
  g.add(trimTop);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.12, 0.42), mats.neonB);
  glow.position.y = 1.54;
  g.add(glow);
  g.userData = { type: 'high', halfW: 1.02, minY: 1.46, maxY: 2.75, halfD: 0.28 };
  return g;
}

function makeCyberTram() {
  const g = new THREE.Group();
  // Mix in our Blender-converted Synty 4x4 Jeep (~30% of spawns) for awesome variety!
  if (propJeepTemplate && Math.random() < 0.30) {
    g.add(propJeepTemplate.clone(true));
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), mats.headlightPool);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.03, 4.4);
    g.add(beam);
    g.userData = { type: 'tram', halfW: 1.04, height: 2.08, halfD: 2.35 };
    return g;
  }
  if (propTramTemplate) {
    g.add(propTramTemplate.clone(true));
    const len = 8.8;
    for (const sx of [-0.66, 0.66]) {
      const halo = new THREE.Sprite(mats.lampGlow);
      halo.position.set(sx, 0.82, len * 0.5 + 0.52);
      halo.scale.set(1.9, 1.9, 1);
      g.add(halo);
    }
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 6.2), mats.headlightPool);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.03, len * 0.5 + 3.2);
    g.add(beam);
    g.userData = { type: 'tram', halfW: 1.06, height: 2.68, halfD: len * 0.5 + 0.15 };
    return g;
  }
  const len = 8.8;
  const h = 2.55;
  // Undercarriage & bogie skirt
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.34, len - 0.3), mats.steel);
  chassis.position.y = 0.24;
  g.add(chassis);
  for (const wz of [-3.2, -1.8, 1.8, 3.2]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.12, 10), mats.roof);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.24, wz);
    g.add(wheel);
  }
  // Main sleek coach body
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.18, h - 0.32, len), mats.tramBody);
  body.position.y = h * 0.5 + 0.18;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  // Sloped aerodynamic front nose facing player (+Z)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.28, 0.65), mats.tramBody);
  nose.position.set(0, 0.96, len * 0.5 + 0.18);
  nose.rotation.x = -0.18;
  g.add(nose);
  // Side wrap windshield & passenger windows
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.82, len - 0.4), mats.tramGlass);
  cabin.position.y = h * 0.68;
  g.add(cabin);
  // Rooftop AC units
  for (const az of [-2.0, 1.8]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.24, 1.4), mats.steel);
    ac.position.set(0, h + 0.16, az);
    g.add(ac);
  }
  const roofStrip = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.07, len - 0.6), mats.neonB);
  roofStrip.position.y = h + 0.09;
  g.add(roofStrip);
  // Side accent livery stripe
  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.12, len - 0.2), mats.neonA);
  sideStripe.position.y = 1.02;
  g.add(sideStripe);
  // Headlights + wet asphalt headlight pool glare!
  for (const sx of [-0.68, 0.68]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.1), mats.neonA);
    light.position.set(sx, 0.84, len * 0.5 + 0.48);
    g.add(light);
    const halo = new THREE.Sprite(mats.lampGlow);
    halo.position.set(sx, 0.84, len * 0.5 + 0.55);
    halo.scale.set(1.8, 1.8, 1);
    g.add(halo);
  }
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 6.2), mats.headlightPool);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.03, len * 0.5 + 3.2);
  g.add(beam);

  g.userData = { type: 'tram', halfW: 1.06, height: h + 0.14, halfD: len * 0.5 + 0.15 };
  return g;
}

function makeRampTram() {
  const g = new THREE.Group();
  const len = 7.4;
  const h = 2.4;
  const rampStartZ = 5.8; // bottom edge facing oncoming player (+Z)
  const rampEndZ = 1.2;   // top edge meeting tram roof
  const bodyEndZ = -6.2;  // rear edge of tram roof

  // Sleek cyber tram body spanning localZ [-6.2, +1.2]
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.14, h, len), mats.tramBody);
  body.position.set(0, h * 0.5, -2.5);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, len - 0.5), mats.tramGlass);
  cabin.position.set(0, h * 0.68, -2.5);
  g.add(cabin);
  // Roof rails & subtle dark deck (NOT blinding flat orange!)
  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.08, len), mats.steel);
  roofDeck.position.set(0, h + 0.04, -2.5);
  g.add(roofDeck);
  for (const sx of [-0.94, 0.94]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len - 0.2), mats.neonB);
    rail.position.set(sx, h + 0.09, -2.5);
    g.add(rail);
  }

  // Solid triangular ramp wedge spanning EXACTLY localZ [+5.8 -> +1.2], y [0 -> 2.4]
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(rampStartZ - rampEndZ, 0);
  shape.lineTo(rampStartZ - rampEndZ, h);
  shape.closePath();
  const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.08, bevelEnabled: false });
  // Rotate so X-axis of 2D shape points along -Z, depth centers along X
  wedgeGeo.translate(0, 0, -1.04);
  wedgeGeo.rotateY(Math.PI / 2);
  // After rotateY(+PI/2): local x -> -z, local z -> x. So (x=0,y=0) is at z=0, (x=4.6,y=2.4) is at z=-4.6
  wedgeGeo.translate(0, 0, rampStartZ);
  const wedge = new THREE.Mesh(wedgeGeo, mats.steel);
  wedge.castShadow = true;
  wedge.receiveShadow = true;
  g.add(wedge);

  // Glowing side accent rails right along the sloped surface
  const slopeLen = Math.hypot(rampStartZ - rampEndZ, h);
  const slopeAng = Math.atan2(h, rampStartZ - rampEndZ);
  for (const sx of [-0.96, 0.96]) {
    const sRail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, slopeLen), mats.neonA);
    sRail.position.set(sx, h * 0.5 + 0.04, (rampStartZ + rampEndZ) * 0.5);
    sRail.rotation.x = slopeAng;
    g.add(sRail);
  }
  // Subtle center hazard stripe strip on the ramp
  const chev = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, slopeLen - 0.3), mats.hazard);
  chev.position.set(0, h * 0.5 + 0.03, (rampStartZ + rampEndZ) * 0.5);
  chev.rotation.x = slopeAng;
  g.add(chev);

  g.userData = { type: 'ramp', halfW: 1.04, height: h, halfD: 6.2, rampStartZ, rampEndZ, bodyEndZ };
  return g;
}

const teddyTemplate = (() => {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.11, 18), mats.gold);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.11, 12), mats.gold);
    ear.rotation.x = Math.PI / 2;
    ear.position.set(s * 0.29, 0.31, 0);
    g.add(ear);
  }
  return g;
})();

function spawnCoin(lane, z, y = 1.02) {
  const c = (propTeddyTemplate || teddyTemplate).clone(true);
  c.position.set(LANES[lane], y, z);
  const halo = new THREE.Sprite(mats.coinGlow);
  halo.scale.set(1.25, 1.25, 1);
  c.add(halo);
  c.userData = { baseY: y, phase: z * 0.3 };
  scene.add(c);
  coins.push(c);
}

function getProgressionSpeed(atDistance = distance) {
  // Balanced, smooth, human-readable progression speed (ignores momentary stumble/slowdown!)
  const maxSpd = runMode === 'stage' ? currentLevel.maxSpeed : 27.5;
  const baseSpd = runMode === 'stage' ? currentLevel.baseSpeed : 16.5;
  return Math.min(maxSpd, baseSpd + Math.max(0, atDistance) * 0.0055);
}

function spawnCoinLine(lane, startZ, count, spacing = 2.0, arc = false, baseY = 1.02) {
  const progSpd = getProgressionSpeed(distance + Math.max(0, -startZ));
  if (arc) {
    // Exact parabolic trajectory matched to normal jump physics at progression speed!
    const g = Math.abs(GRAVITY);
    const tAir = (2 * JUMP_VEL) / g;                 // ~0.434s
    const peakH = (JUMP_VEL * JUMP_VEL) / (2 * g);   // ~1.37m
    const arcLen = Math.max(6.8, progSpd * tAir * 0.90);
    const step = count > 1 ? arcLen / (count - 1) : 0;
    const centerStart = startZ - (count > 1 ? (step * (count - 1)) * 0.5 : 0);
    const startOffset = centerStart + arcLen * 0.5;
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? i / (count - 1) : 0.5;
      const parabola = 4 * u * (1 - u); // 0 at ends, 1 at exact peak
      // Nikan's pickup center is playerY + 0.88; baseline ~0.95 -> apex ~2.19 (exact chest match!)
      const y = 0.95 + (peakH - 0.13) * parabola;
      spawnCoin(lane, startOffset - i * step, y);
    }
    return;
  }
  const scaledSpacing = spacing * Math.max(1.0, progSpd / 20);
  for (let i = 0; i < count; i++) {
    spawnCoin(lane, startZ - i * scaledSpacing, baseY);
  }
}

function spawnPowerup(lane, z) {
  const types = [
    { id: 'magnet', color: 0xff5e7e, label: 'آهنربا' },
    { id: 'sneakers', color: 0x73ffd8, label: 'پرش بلند' },
    { id: 'board', color: 0x48e5ff, label: 'هاوربورد' },
    { id: 'jetpack', color: 0xffb347, label: 'جت‌پک 🚀' },
    { id: 'mystery', color: 0xc28cff, label: 'جعبه شانس 🎁' },
  ];
  const pick = types[Math.floor(Math.random() * types.length)];
  const g = new THREE.Group();
  if (pick.id === 'mystery') {
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), mysteryBoxMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), mats.gold));
  } else {
    const pm = getPowerupMats(pick.color);
    g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), pm.core));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 22), pm.ring));
  }
  g.position.set(LANES[lane], 1.25, z);
  g.userData = { ...pick, baseY: 1.25 };
  scene.add(g);
  powerups.push(g);
}

let spawnCursorZ = -28;
function spawnPattern(z) {
  const r = Math.random();
  const lanes = [0, 1, 2];
  const freeLane = Math.floor(Math.random() * 3);

  if (r < 0.28) {
    lanes.forEach((l) => {
      if (l === freeLane) spawnCoinLine(l, z + 3, 5, 2.0, false);
      else {
        const b = makeLowBarrier();
        b.position.set(LANES[l], 0, z);
        scene.add(b);
        obstacles.push(b);
        if (Math.random() > 0.35) spawnCoinLine(l, z, 5, 2.0, true, 0.95);
      }
    });
    return 21;
  }
  if (r < 0.52) {
    lanes.forEach((l) => {
      if (l === freeLane) spawnCoinLine(l, z + 2, 4, 2.1, false, 0.65);
      else {
        const gate = makeOverheadGate();
        gate.position.set(LANES[l], 0, z);
        scene.add(gate);
        obstacles.push(gate);
        spawnCoinLine(l, z + 2, 3, 2.1, false, 0.6);
      }
    });
    return 20;
  }
  if (r < 0.76) {
    const blockedCount = Math.random() > 0.48 ? 2 : 1;
    const shuffled = [...lanes].sort(() => Math.random() - 0.5);
    const allowMoving = runMode === 'endless' || currentLevel.id >= 2;
    for (let i = 0; i < blockedCount; i++) {
      const tram = makeCyberTram();
      tram.position.set(LANES[shuffled[i]], 0, z);
      // Oncoming moving cyber-tram for genuine urgency (at most 1 per row!)
      if (allowMoving && i === 0 && Math.random() > 0.58) {
        tram.userData.oncomingSpeed = 5.5 + Math.random() * 3.0;
        tram.position.z = z - 10;
      }
      scene.add(tram);
      obstacles.push(tram);
    }
    const open = shuffled[blockedCount];
    spawnCoinLine(open, z + 4, 5, 2.0, false);
    if (Math.random() > 0.7) spawnPowerup(open, z - 8);
    return 26;
  }
  const rt = makeRampTram();
  rt.position.set(LANES[freeLane], 0, z);
  scene.add(rt);
  obstacles.push(rt);
  spawnCoinLine(freeLane, z - 0.2, 5, 1.65, false, 3.3);
  const sideLane = (freeLane + 1) % 3;
  const b = makeLowBarrier();
  b.position.set(LANES[sideLane], 0, z);
  scene.add(b);
  obstacles.push(b);
  return 26;
}

function clearEntities() {
  [...obstacles, ...coins, ...powerups].forEach((o) => scene.remove(o));
  obstacles.length = 0;
  coins.length = 0;
  powerups.length = 0;
}

/* ---------- Game State ---------- */
let state = 'menu'; // menu | playing | paused | celebrate | gameover | photo
let celebrateTimer = 0;
let celebrateConfettiTimer = 0;
let prevState = 'menu';
let runMode = 'stage'; // stage | endless
let currentLevel = LEVELS[Math.min(save.unlockedLevel - 1, LEVELS.length - 1)];

let speed = currentLevel.baseSpeed;
let distance = 0;
let score = 0;
let runCoins = 0;
let comboTimer = 0;
let multiplier = 1;

let laneIdx = 1;
let playerX = 0;
let playerY = 0;
let playerVelY = 0;
let groundY = 0;
let isSliding = false;
let slideTimer = 0;
let invulnTimer = 0;
let shakeTimer = 0;
let camSweepTimer = 0;
let menuPullTime = 0;
let menuOrbitYaw = 0;
let menuOrbitPitch = 0;
let menuOrbitDragging = false;
let menuOrbitLastX = 0;
let menuOrbitLastY = 0;
let menuOrbitIdleTimer = 0;
let stumbleRecoilTimer = 0;
let beatTimer = 0;
let beatStep = 0;
let footSplashTimer = 0;

let boardsOwned = save.boardStock;
let activeBoardTimer = 0;
let magnetTimer = 0;
let sneakerTimer = 0;
let jetpackTimer = 0;
let jetpackCoinTimer = 0;
let jumpBuffer = 0;
let reviveUsed = false;

/* ---------- Sync Menu & Campaign UI ---------- */
function syncMenuStats() {
  menuBestEl.textContent = save.bestScore.toLocaleString('en-US');
  menuTotalCoinsEl.textContent = save.totalCoins.toLocaleString('en-US');
  menuActiveStageEl.textContent = `مرحله ${currentLevel.id} · ${currentLevel.name}`;
  btnPlayLabel.textContent = `شروع مرحله ${currentLevel.id}`;
  const ch = getActiveChar();
  if (menuCharPerkEl) menuCharPerkEl.textContent = `${ch.name} · ${ch.perkLabel || ''}`;
}
syncMenuStats();

function cycleCharacter(dir) {
  const unlocked = CHARACTER_ROSTER.filter((c) => c.unlockedByDefault);
  if (unlocked.length <= 1) return;
  const idx = unlocked.findIndex((c) => c.id === save.selectedChar);
  const next = unlocked[(idx + dir + unlocked.length) % unlocked.length];
  save.selectedChar = next.id;
  persistSave();
  syncMenuStats();
  loadCharacter(true);
  haptic(14);
}

function renderLeaderboard() {
  const list = document.getElementById('leaderboard-list');
  const rows = CHARACTER_ROSTER.filter((c) => c.unlockedByDefault).map((ch) => {
    const st = save.charStats[ch.id] || { bestScore: 0, runs: 0, wins: 0 };
    return { name: ch.name, perk: ch.perkLabel || '', ...st };
  }).sort((a, b) => b.bestScore - a.bestScore);
  const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  list.innerHTML = rows.map((r, i) => `
    <div class="shop-row">
      <div>
        <h4>${medals[i] || ''} ${r.name}</h4>
        <p>${r.runs} بازی · ${r.wins} برد</p>
      </div>
      <strong class="mono" style="color:var(--gold);font-size:1.05rem">${r.bestScore.toLocaleString('en-US')}</strong>
    </div>
  `).join('');
}

function renderLevelsGrid() {
  const grid = document.getElementById('levels-grid');
  grid.innerHTML = LEVELS.map((lv) => {
    const locked = lv.id > save.unlockedLevel;
    const stars = save.starsByLevel[lv.id] || 0;
    const starStr = [0, 1, 2].map((i) => (i < stars ? '⭐' : '☆')).join('');
    return `
      <button class="level-card ${locked ? 'locked' : ''} ${lv.id === currentLevel.id ? 'active' : ''}" data-lv="${lv.id}" ${locked ? 'disabled' : ''}>
        <span class="level-num">${locked ? '🔒 قفل' : `مرحله ${lv.id}`}</span>
        <span class="level-name">${lv.name}</span>
        <span class="level-goal">${lv.targetDistance}m · 🐻 ${lv.targetCoins}</span>
        <span class="level-stars">${starStr}</span>
      </button>
    `;
  }).join('');

  grid.querySelectorAll('[data-lv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.lv);
      const found = LEVELS.find((x) => x.id === id);
      if (!found || id > save.unlockedLevel) return;
      currentLevel = found;
      levelsOverlay.classList.add('hidden');
      syncMenuStats();
      startRun('stage');
    });
  });
}

function renderShop() {
  document.getElementById('shop-coins').textContent = save.totalCoins.toLocaleString('en-US');
  const bGrid = document.getElementById('boards-grid');
  bGrid.innerHTML = HOVERBOARDS.map((b) => {
    const owned = save.ownedBoards.includes(b.id);
    const equipped = save.equippedBoard === b.id;
    const btnHtml = equipped
      ? `<button class="shop-btn done" disabled>انتخاب شده ✓</button>`
      : owned
        ? `<button class="shop-btn ghost" data-equip-board="${b.id}">استفاده</button>`
        : `<button class="shop-btn" data-buy-board="${b.id}">خرید (🐻 ${b.price})</button>`;
    return `
      <div class="board-card ${equipped ? 'equipped' : ''}">
        <div class="board-swatch" style="background:${b.hex};box-shadow:0 0 12px ${b.hex}"></div>
        <h4>${b.name}</h4>
        <p>${b.ability}</p>
        ${btnHtml}
      </div>
    `;
  }).join('');

  bGrid.querySelectorAll('[data-equip-board]').forEach((btn) => {
    btn.addEventListener('click', () => {
      save.equippedBoard = btn.dataset.equipBoard;
      applyEquippedBoardStyle();
      persistSave();
      renderShop();
      showToast(`بورد «${getActiveBoard().name}» انتخاب شد`);
    });
  });
  bGrid.querySelectorAll('[data-buy-board]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = HOVERBOARDS.find((x) => x.id === btn.dataset.buyBoard);
      if (!b || save.totalCoins < b.price) return showToast('سکه کافی نداری!');
      save.totalCoins -= b.price;
      save.ownedBoards.push(b.id);
      save.equippedBoard = b.id;
      applyEquippedBoardStyle();
      persistSave();
      syncMenuStats();
      renderShop();
      sfx.powerup();
      haptic([20, 40, 20]);
      showToast(`${b.name} خریداری و فعال شد!`);
    });
  });

  const uGrid = document.getElementById('upgrades-grid');
  uGrid.innerHTML = UPGRADES.map((u) => {
    const lv = save.upgrades[u.id] || 1;
    const isMax = lv >= u.maxLevel;
    const price = u.basePrice + (lv - 1) * u.stepPrice;
    return `
      <div class="shop-row">
        <div>
          <h4>${u.name} <span class="mono" style="color:var(--accent-2);font-size:0.75rem">Lv ${lv}/${u.maxLevel}</span></h4>
          <p>${u.desc}</p>
        </div>
        ${isMax
          ? `<button class="shop-btn done" disabled>حداکثر ✓</button>`
          : `<button class="shop-btn" data-up="${u.id}">ارتقا (${price})</button>`}
      </div>
    `;
  }).join('');

  uGrid.querySelectorAll('[data-up]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const u = UPGRADES.find((x) => x.id === btn.dataset.up);
      const lv = save.upgrades[u.id] || 1;
      const price = u.basePrice + (lv - 1) * u.stepPrice;
      if (!u || lv >= u.maxLevel || save.totalCoins < price) return showToast('سکه کافی نداری!');
      save.totalCoins -= price;
      save.upgrades[u.id] = lv + 1;
      persistSave();
      syncMenuStats();
      renderShop();
      sfx.powerup();
      haptic(20);
      showToast(`${u.name} ارتقا یافت!`);
    });
  });

  // Render Cross-Character Victory Dances Shop!
  const dGrid = document.getElementById('dances-grid');
  if (dGrid) {
    dGrid.innerHTML = DANCES.map((d) => {
      const owned = save.ownedDances.includes(d.id);
      const eq = save.equippedDance === d.id;
      const btn = eq
        ? `<button class="shop-btn done" disabled>انتخاب شده ✓</button>`
        : owned
          ? `<button class="shop-btn ghost" data-eq-dance="${d.id}">استفاده</button>`
          : `<button class="shop-btn" data-buy-dance="${d.id}">خرید (🐻 ${d.price})</button>`;
      return `<div class="shop-row"><div><h4>${d.name}</h4><p>${d.desc}</p></div>${btn}</div>`;
    }).join('');

    dGrid.querySelectorAll('[data-eq-dance]').forEach((btn) => {
      btn.addEventListener('click', () => {
        save.equippedDance = btn.dataset.eqDance;
        persistSave();
        applySelectedDance();
        renderShop();
        showToast('رقص پیروزی تغییر کرد! 💃');
      });
    });
    dGrid.querySelectorAll('[data-buy-dance]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = DANCES.find((x) => x.id === btn.dataset.buyDance);
        if (!d || save.totalCoins < d.price) return showToast('سکه کافی نداری!');
        save.totalCoins -= d.price;
        save.ownedDances.push(d.id);
        save.equippedDance = d.id;
        persistSave();
        applySelectedDance();
        syncMenuStats();
        renderShop();
        sfx.win();
        haptic([20, 30, 20]);
        showToast(`رقص «${d.name}» برای همه کاراکترها باز شد! 💃`);
      });
    });
  }
}

function renderMissions() {
  const list = document.getElementById('missions-list');
  list.innerHTML = MISSIONS.map((m) => {
    const cur = Math.min(m.target, Math.floor(save.stats[m.statKey] || 0));
    const claimed = save.claimedMissions.includes(m.id);
    const done = cur >= m.target;
    const pct = Math.min(100, (cur / m.target) * 100);
    return `
      <div class="shop-row">
        <div>
          <h4>${m.title}</h4>
          <p><span class="mono">${cur}/${m.target}</span> · جایزه: 🐻 ${m.reward}</p>
          <div class="mission-bar"><div class="mission-fill" style="width:${pct}%"></div></div>
        </div>
        ${claimed
          ? `<button class="shop-btn done" disabled>دریافت شد ✓</button>`
          : done
            ? `<button class="shop-btn" data-claim="${m.id}">دریافت جایزه</button>`
            : `<button class="shop-btn ghost" disabled>در حال انجام</button>`}
      </div>
    `;
  }).join('');

  list.querySelectorAll('[data-claim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = MISSIONS.find((x) => x.id === btn.dataset.claim);
      if (!m || save.claimedMissions.includes(m.id)) return;
      save.claimedMissions.push(m.id);
      save.totalCoins += m.reward;
      persistSave();
      syncMenuStats();
      renderMissions();
      sfx.win();
      haptic([20, 30, 30]);
      showToast(`+${m.reward} خرس طلایی دریافت شد!`);
    });
  });

  // Render Achievements
  const achEl = document.getElementById('achievements-list');
  if (achEl) {
    const achs = [
      { title: 'اولین پیروزی', desc: 'تکمیل اولین مرحله', done: save.unlockedLevel > 1 || Object.keys(save.starsByLevel).length > 0 },
      { title: 'کلکسیونر طلایی', desc: 'جمع‌آوری مجموعاً ۳۰۰ سکه', done: (save.stats.totalCollected || 0) >= 300 },
      { title: 'رکورددار شهر', desc: 'ثبت امتیاز بالای ۱۵٬۰۰۰', done: save.bestScore >= 15000 },
      { title: 'قهرمان تمام فصول', desc: 'باز کردن آخرین مرحله', done: save.unlockedLevel >= LEVELS.length },
    ];
    achEl.innerHTML = achs.map((a) => `
      <div class="shop-row">
        <div>
          <h4>${a.done ? '🏅' : '🔒'} ${a.title}</h4>
          <p>${a.desc}</p>
        </div>
        <span class="shop-btn ${a.done ? 'done' : 'ghost'}">${a.done ? 'باز شد ✓' : 'قفل'}</span>
      </div>
    `).join('');
  }
}

function renderCharsGrid() {
  const grid = document.getElementById('chars-grid');
  grid.innerHTML = CHARACTER_ROSTER.map((ch) => {
    const isActive = ch.id === save.selectedChar;
    const locked = !ch.unlockedByDefault;
    return `
      <div class="char-card ${isActive ? 'active' : ''} ${locked ? 'locked' : ''}" data-char-id="${ch.id}" style="${locked ? '' : 'cursor:pointer'}">
        <div class="char-info">
          <h4>${ch.name}</h4>
          <div class="char-era">${ch.era}</div>
          <p class="char-desc">${locked ? ch.unlockHint : ch.description}</p>
        </div>
        ${isActive
          ? `<span class="char-badge">انتخاب شده ✓</span>`
          : locked
            ? `<span class="char-badge">قفل</span>`
            : `<button class="shop-btn" data-select-char="${ch.id}">انتخاب</button>`}
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-select-char]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.selectChar;
      if (id === save.selectedChar) return;
      save.selectedChar = id;
      persistSave();
      renderCharsGrid();
      charsOverlay.classList.add('hidden');
      loadCharacter(true);
      haptic(18);
    });
  });
}

/* ---------- Dynamic Mood Interpolation ---------- */
const cTmp = new THREE.Color();
function lerpColor(target, hex, a) {
  cTmp.setHex(hex);
  target.lerp(cTmp, a);
}
function resolveTargetMood() {
  if (runMode === 'stage' && state === 'playing') return MOODS[currentLevel.mood];
  if (save.moodMode !== 'auto') return MOODS[save.moodMode];
  if (state === 'menu') return MOODS[currentLevel.mood];
  return MOODS[MOOD_ORDER[Math.floor(distance / 260) % MOOD_ORDER.length]];
}

let lastZone = '';
function updateMood(dt) {
  const target = resolveTargetMood();
  const a = 1 - Math.exp(-dt * 1.4);
  lerpColor(skyMat.uniforms.uTop.value, target.skyTop, a);
  lerpColor(skyMat.uniforms.uMid.value, target.skyMid, a);
  lerpColor(skyMat.uniforms.uHorizon.value, target.skyHorizon, a);
  lerpColor(scene.fog.color, target.fogColor, a);
  scene.fog.density += (target.fogDensity - scene.fog.density) * a;
  lerpColor(sunLight.color, target.sunColor, a);
  sunLight.intensity += (target.sunIntensity - sunLight.intensity) * a;
  lerpColor(hemiLight.color, target.hemiSky, a);
  lerpColor(hemiLight.groundColor, target.hemiGround, a);
  hemiLight.intensity += (target.hemiIntensity - hemiLight.intensity) * a;
  lerpColor(rimLight.color, target.rimColor, a);
  rimLight.intensity += (target.rimIntensity - rimLight.intensity) * a;
  lerpColor(mats.road.color, target.roadTint, a);
  mats.road.roughness += (target.roadRoughness - mats.road.roughness) * a;
  mats.road.metalness += (target.roadMetalness - mats.road.metalness) * a;
  lerpColor(mats.neonA.color, target.neonA, a);
  lerpColor(mats.neonB.color, target.neonB, a);
  lerpColor(mats.reflA.color, target.neonA, a);
  lerpColor(mats.reflB.color, target.neonB, a);
  lerpColor(mats.treeBloom.color, target.treeColor, a);
  lerpColor(mats.treeBloom.emissive, target.treeColor, a);
  lerpColor(mats.lampGlow.color, target.neonA, a);
  mats.facades.forEach((fm) => {
    lerpColor(fm.emissive, target.facadeEmissive, a);
    fm.emissiveIntensity += (target.facadeIntensity - fm.emissiveIntensity) * a;
  });
  rainLayer.mat.opacity += (target.rainOpacity - rainLayer.mat.opacity) * a;
  petalLayer.mat.opacity += (target.petalOpacity - petalLayer.mat.opacity) * a;

  if (lastZone !== target.name) {
    lastZone = target.name;
    zoneName.textContent = target.name;
    const hex = '#' + target.neonA.toString(16).padStart(6, '0');
    zoneDot.style.background = hex;
    zoneDot.style.boxShadow = `0 0 10px ${hex}`;
  }
}

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 1800);
}

/* ---------- Gameplay Actions ---------- */
function moveLane(dir) {
  if (state !== 'playing') return;
  const next = Math.max(0, Math.min(2, laneIdx + dir));
  if (next !== laneIdx) { laneIdx = next; sfx.lane(); }
}

function doJump() {
  if (state !== 'playing') return;
  if (activeBoardTimer > 0 || jetpackTimer > 0) return; // NO jump while riding Hoverboard or Jetpack!
  if (playerY <= groundY + 0.08) {
    isSliding = false;
    slideTimer = 0;
    playerVelY = sneakerTimer > 0 ? SUPER_JUMP_VEL : JUMP_VEL;
    sfx.jump();
    if (isRigged && animActions.jump) {
      const ch = CHARACTER_ROSTER.find((c) => c.id === save.selectedChar) || CHARACTER_ROSTER[0];
      playAnim('jump', ch.jumpTimeScale || 1.32, 0.06);
      if (ch.jumpStartSec) animActions.jump.time = ch.jumpStartSec;
    }
  } else {
    jumpBuffer = 0.16;
  }
}

function doSlide() {
  if (state !== 'playing') return;
  if (activeBoardTimer > 0 || jetpackTimer > 0) return; // NO slide while riding Hoverboard or Jetpack!
  if (isSliding) return; // avoid stacking/extending slide!
  if (playerY > groundY + 0.25) playerVelY = Math.min(playerVelY, -32);
  isSliding = true;
  slideTimer = 0.46; // crisp snappy slide!
  sfx.slide();
  if (isRigged && animActions.slide) playAnim('slide', 1.55, 0.06);
}

function activateBoard() {
  if (state !== 'playing') return;
  if (activeBoardTimer > 0 || boardsOwned <= 0) {
    if (boardsOwned <= 0) showToast('هاوربوردی نداری!');
    return;
  }
  boardsOwned -= 1;
  save.boardStock = boardsOwned;
  save.stats.boardsUsed = (save.stats.boardsUsed || 0) + 1;
  persistSave();

  const b = getActiveBoard();
  applyEquippedBoardStyle();
  const chPerk = getActiveChar().perk;
  const dur = 8 + ((save.upgrades.board || 1) - 1) * 2.2 + (chPerk === 'board_longer' ? 3.0 : 0);
  activeBoardTimer = dur;
  isSliding = false;
  slideTimer = 0;
  hoverboardGroup.visible = true;
  boardCountEl.textContent = boardsOwned;
  sfx.powerup();
  haptic([18, 30, 18]);
  spawnBurst(new THREE.Vector3(playerX, playerY + 0.4, 0), b.glowColor, 16, 8);
  if (isRigged && animActions.walk) playAnim('walk', 0.85, 0.14);
  showToast(`${b.name} فعال شد! 🛹`);
}

function startRun(mode = runMode) {
  sfx.unlock();
  runMode = mode;
  clearEntities();
  state = 'playing';
  distance = 0;
  score = 0;
  runCoins = 0;
  speed = runMode === 'stage' ? currentLevel.baseSpeed : 16.5;
  comboTimer = 0;
  multiplier = 1;
  laneIdx = 1;
  playerX = 0;
  playerY = 0;
  playerVelY = 0;
  groundY = 0;
  isSliding = false;
  slideTimer = 0;
  invulnTimer = 0;
  activeBoardTimer = 0;
  magnetTimer = 0;
  sneakerTimer = 0;
  jetpackTimer = 0;
  reviveUsed = false;
  buddyGiftTimer = 12;
  headstartTimer = 4.5;
  const hsBtn = document.getElementById('btn-headstart');
  if (hsBtn) hsBtn.classList.toggle('hidden', save.totalCoins < 100);
  boardsOwned = save.boardStock;
  applyEquippedBoardStyle();
  hoverboardGroup.visible = false;
  jetpackGroup.visible = false;
  // Apply Fereshteh Bean passive perk: short starting hoverboard shield!
  if (getActiveChar().perk === 'start_shield') {
    activeBoardTimer = 4.0;
    hoverboardGroup.visible = true;
    showToast('سپر شروعی فرشته فعال شد! 🛡️');
  }
  boardCountEl.textContent = boardsOwned;
  finishArch.visible = false;
  camSweepTimer = 0.72; // smooth cinematic orbit from front of character -> behind!

  // Dramatic opening chase: villain sprints behind Nikan briefly then falls back as speed climbs!
  chaserAlertTimer = 3.2;
  slowdownTimer = 0;
  chaserZ = 2.6;
  chaserTargetZ = 2.6;
  chaserX = 0;
  chaserRoot.position.set(0, 0, chaserZ);
  chaserRoot.visible = chaserReady;

  spawnCursorZ = -26;
  for (let i = 0; i < 6; i++) spawnCursorZ -= spawnPattern(spawnCursorZ);

  menuOverlay.classList.add('hidden');
  levelsOverlay.classList.add('hidden');
  shopOverlay.classList.add('hidden');
  missionsOverlay.classList.add('hidden');
  wheelOverlay.classList.add('hidden');
  leaderboardOverlay.classList.add('hidden');
  charsOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  photoBar.classList.add('hidden');
  ghostGroup.visible = false;
  rivalDist = 20;
  ensureFamilyRival();
  hud.classList.remove('hidden');
  stageProgressWrap.classList.toggle('hidden', runMode !== 'stage');
  zoneBadge.classList.toggle('hidden', runMode === 'stage');
  hudStageLabel.textContent = `مرحله ${currentLevel.id}`;
  touchControls.classList.toggle('hidden', !save.showTouchPad);
  orbit.enabled = false;
  if (isRigged) playAnim('run', 1.0, 0.16);
}

function finishStage() {
  state = 'celebrate';
  celebrateTimer = 3.2; // let Nikan celebrate & dance in full view BEFORE showing the popup!
  celebrateConfettiTimer = 0.25;
  hud.classList.add('hidden');
  touchControls.classList.add('hidden');
  jetpackTimer = 0;
  jetpackGroup.visible = false;
  finishArch.visible = false;
  clearEntities();
  sfx.win();
  haptic([25, 45, 25]);
  spawnBurst(new THREE.Vector3(playerX, playerY + 1.8, 0), 0xffd15c, 28, 12);
  if (isRigged && animActions.dance) playAnim('dance', 1.0, 0.18);
  else if (isRigged && animActions.walk) playAnim('walk', 0.9, 0.22);

  const earnedStars = runCoins >= currentLevel.targetCoins ? 3 : runCoins >= Math.floor(currentLevel.targetCoins * 0.5) ? 2 : 1;
  const prevStars = save.starsByLevel[currentLevel.id] || 0;
  save.starsByLevel[currentLevel.id] = Math.max(prevStars, earnedStars);
  save.totalCoins += runCoins + currentLevel.rewardCoins;
  if (currentLevel.isDaily) {
    save.dailyDoneDate = getTodayKey();
  } else if (currentLevel.id >= save.unlockedLevel && currentLevel.id < LEVELS.length) {
    save.unlockedLevel = currentLevel.id + 1;
  }
  const finalScore = Math.floor(score);
  if (finalScore > save.bestScore) save.bestScore = finalScore;
  recordCharRun(finalScore, true);
  persistSave();
  syncMenuStats();

  document.getElementById('go-kicker').textContent = 'STAGE CLEARED!';
  document.getElementById('go-title').textContent = currentLevel.isDaily ? 'چالش روزانه کامل شد! 🎉' : `مرحله ${currentLevel.id} تکمیل شد!`;
  const starsEl = document.getElementById('go-stars');
  starsEl.textContent = [0, 1, 2].map((i) => (i < earnedStars ? '⭐' : '☆')).join('');
  starsEl.classList.remove('hidden');
  document.getElementById('go-score').textContent = finalScore.toLocaleString('en-US');
  document.getElementById('go-best').textContent = save.bestScore.toLocaleString('en-US');
  document.getElementById('go-dist').textContent = `${Math.floor(distance)}m`;
  document.getElementById('go-coins').textContent = `${runCoins} (+${currentLevel.rewardCoins})`;

  const reviveBtn = document.getElementById('btn-revive');
  if (reviveBtn) reviveBtn.classList.add('hidden');
  const nextBtn = document.getElementById('btn-next-level');
  nextBtn.classList.toggle('hidden', currentLevel.isDaily || currentLevel.id >= LEVELS.length);
  showToast('آفرین! 🎉');
}

function triggerHit(impactPos, fatal = false) {
  if (invulnTimer > 0) return;
  if (activeBoardTimer > 0) {
    activeBoardTimer = 0;
    hoverboardGroup.visible = false;
    invulnTimer = 1.4;
    shakeTimer = 0.28;
    // Hoverboard blast pushes the villain back into the mist!
    chaserAlertTimer = 0;
    slowdownTimer = 0;
    chaserTargetZ = 14;
    hitFlash.classList.add('active');
    setTimeout(() => hitFlash.classList.remove('active'), 180);
    spawnBurst(impactPos || new THREE.Vector3(playerX, playerY + 0.6, 0), 0x48e5ff, 20, 10);
    sfx.boardBreak();
    showToast('هاوربورد نجاتت داد!');
    return;
  }

  // Subway Surfers stumble mechanic: first non-fatal bump slows Nikan & brings villain right behind!
  if (!fatal && chaserAlertTimer <= 0) {
    chaserAlertTimer = 8.5;
    slowdownTimer = 1.25;
    stumbleRecoilTimer = 0.42;
    invulnTimer = 0.95;
    shakeTimer = 0.32;
    chaserX = playerX;
    chaserZ = Math.min(chaserZ, 5.2);
    chaserTargetZ = 2.05;
    chaserRoot.visible = chaserReady;
    hitFlash.classList.add('active');
    setTimeout(() => hitFlash.classList.remove('active'), 200);
    spawnBurst(impactPos || new THREE.Vector3(playerX, playerY + 0.8, 0), 0xff4f6d, 14, 8);
    sfx.boardBreak();
    showToast('سرعتت کم شد! سریع فرار کن ⚔️');
    return;
  }

  // Caught by villain or fatal crash!
  chaserZ = 1.55;
  chaserX = playerX;
  chaserRoot.position.set(chaserX, 0, chaserZ);
  chaserRoot.visible = chaserReady;

  state = 'gameover';
  shakeTimer = 0.4;
  hitFlash.classList.add('active');
  setTimeout(() => hitFlash.classList.remove('active'), 240);
  spawnBurst(new THREE.Vector3(playerX, playerY + 0.9, 0), 0xff7e57, 22, 10);
  sfx.crash();
  if (isRigged && animActions.walk) playAnim('walk', 0.4, 0.25);

  const finalScore = Math.floor(score);
  save.totalCoins += runCoins;
  const isNewRecord = finalScore > save.bestScore;
  if (isNewRecord) save.bestScore = finalScore;
  recordCharRun(finalScore, false);
  persistSave();
  syncMenuStats();

  document.getElementById('go-kicker').textContent = fatal ? 'CRASHED' : 'CAUGHT BY CHASER';
  document.getElementById('go-title').textContent = isNewRecord ? 'رکورد جدید! 🎉' : fatal ? 'برخورد شدید!' : 'شکارچی بهت رسید! ⚔️';
  document.getElementById('go-stars').classList.add('hidden');
  document.getElementById('btn-next-level').classList.add('hidden');
  const reviveBtn = document.getElementById('btn-revive');
  if (reviveBtn) reviveBtn.classList.toggle('hidden', reviveUsed || save.totalCoins < 150);
  document.getElementById('go-score').textContent = finalScore.toLocaleString('en-US');
  document.getElementById('go-best').textContent = save.bestScore.toLocaleString('en-US');
  document.getElementById('go-dist').textContent = `${Math.floor(distance)}m`;
  document.getElementById('go-coins').textContent = runCoins.toLocaleString('en-US');

  touchControls.classList.add('hidden');
  gameoverOverlay.classList.remove('hidden');
}

function togglePause() {
  if (state === 'playing') {
    state = 'paused';
    pauseOverlay.classList.remove('hidden');
    touchControls.classList.add('hidden');
  } else if (state === 'paused') {
    state = 'playing';
    pauseOverlay.classList.add('hidden');
    touchControls.classList.toggle('hidden', !save.showTouchPad);
  }
}

function enterPhotoMode() {
  if (state === 'photo') return exitPhotoMode();
  prevState = state;
  state = 'photo';
  hud.classList.add('hidden');
  menuOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  touchControls.classList.add('hidden');
  settingsDrawer.classList.add('hidden');
  photoBar.classList.remove('hidden');
  orbit.target.set(playerX, playerY + 0.95, 0);
  orbit.enabled = true;
}

function exitPhotoMode() {
  orbit.enabled = false;
  photoBar.classList.add('hidden');
  state = prevState === 'playing' ? 'playing' : 'menu';
  if (state === 'playing') {
    hud.classList.remove('hidden');
    touchControls.classList.toggle('hidden', !save.showTouchPad);
  } else {
    menuOverlay.classList.remove('hidden');
  }
}

function returnToMenu() {
  state = 'menu';
  clearEntities();
  finishArch.visible = false;
  menuPullTime = 0;
  menuOrbitYaw = 0;
  menuOrbitPitch = 0;
  menuOrbitIdleTimer = 0;
  ghostGroup.visible = false;
  sfx.updateAmbience(false, 0, 0);
  laneIdx = 1;
  playerX = 0;
  playerY = 0;
  groundY = 0;
  isSliding = false;
  hoverboardGroup.visible = false;
  jetpackTimer = 0;
  jetpackGroup.visible = false;
  orbit.enabled = false;
  hud.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  touchControls.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
  syncMenuStats();
  if (isRigged && animActions.walk) playAnim('walk', 1.08, 0.25);
}

/* ---------- HUD Sync (Dirty-Checked to Eliminate 60fps DOM Thrashing!) ---------- */
let _lastScoreStr = '';
let _lastCoinsVal = -1;
let _lastPuHtml = '';
let _lastDistStr = '';
let _lastMult = -1;
function updateHUD() {
  const scoreStr = String(Math.floor(score)).padStart(5, '0');
  if (scoreStr !== _lastScoreStr) { _lastScoreStr = scoreStr; hudScore.textContent = scoreStr; }
  if (runCoins !== _lastCoinsVal) { _lastCoinsVal = runCoins; hudCoins.textContent = runCoins; }
  const showCombo = comboTimer > 0 && multiplier > 1;
  if (multiplier !== _lastMult || hudCombo.classList.contains('hidden') === showCombo) {
    _lastMult = multiplier;
    hudCombo.classList.toggle('hidden', !showCombo);
    hudMultiplier.textContent = multiplier;
  }
  if (runMode === 'stage') {
    const pct = Math.min(100, (distance / currentLevel.targetDistance) * 100);
    const distStr = `${Math.floor(distance)} / ${currentLevel.targetDistance}m`;
    if (distStr !== _lastDistStr) {
      _lastDistStr = distStr;
      hudStageFill.style.width = `${pct.toFixed(1)}%`;
      hudDistGoal.textContent = distStr;
    }
  }
  const chips = [];
  if (chaserAlertTimer > 0) chips.push(`<span class="pu-chip" style="border-color:#ff4f6d;color:#ff8ea3">⚔️ تعقیب ${Math.ceil(chaserAlertTimer)}s</span>`);
  if (jetpackTimer > 0) chips.push(`<span class="pu-chip" style="border-color:#ffb347;color:#ffd08a">🚀 ${Math.ceil(jetpackTimer)}s</span>`);
  if (activeBoardTimer > 0) chips.push(`<span class="pu-chip">🛹 ${Math.ceil(activeBoardTimer)}s</span>`);
  if (magnetTimer > 0) chips.push(`<span class="pu-chip">🧲 ${Math.ceil(magnetTimer)}s</span>`);
  if (sneakerTimer > 0) chips.push(`<span class="pu-chip">👟 ${Math.ceil(sneakerTimer)}s</span>`);
  const puHtml = chips.join('');
  if (puHtml !== _lastPuHtml) {
    _lastPuHtml = puHtml;
    powerupStrip.innerHTML = puHtml;
  }
  speedLines.style.opacity = state === 'playing' ? Math.max(0, Math.min(0.28, (speed - 22) / 14)).toFixed(2) : '0';
}

/* ---------- Main Loop ---------- */
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  updateMood(dt);
  if (mixer && state !== 'paused') mixer.update(dt);
  if (rivalMixer && state === 'playing') rivalMixer.update(dt);
  if (chaserMixer && state !== 'paused' && state !== 'photo') chaserMixer.update(dt);

  // Match menu road scroll speed strictly to natural human walking stride (~1.45 m/s) so feet don't slide!
  // On menu/photo, center the recycled road symmetrically so orbiting 360° never sees the end of the world!
  const envMove = state === 'playing' ? speed * dt : state === 'menu' ? -1.45 * dt : 0;
  const maxChunkZ = (state === 'menu' || state === 'photo') ? CHUNK_LEN * 4.5 : CHUNK_LEN * 1.3;
  const minChunkZ = maxChunkZ - CHUNK_LEN * CHUNK_COUNT;
  for (const ch of chunks) {
    ch.position.z += envMove;
    while (ch.position.z > maxChunkZ) ch.position.z -= CHUNK_LEN * CHUNK_COUNT;
    while (ch.position.z < minChunkZ) ch.position.z += CHUNK_LEN * CHUNK_COUNT;
  }

  // Move overhead SHUTO sky-traffic light trails
  for (const tr of skyTrails) {
    tr.position.z += tr.userData.spd * dt + envMove * 0.2;
    if (tr.position.z > 24) tr.position.z = -185;
    if (tr.position.z < -195) tr.position.z = 18;
  }

  // Particles
  const rPos = rainLayer.pts.geometry.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    let y = rPos.getY(i) - 18 * dt;
    let z = rPos.getZ(i) + envMove * 1.1;
    if (y < 0) y += rainLayer.spreadY;
    if (z > 14) z -= rainLayer.spreadZ;
    rPos.setY(i, y);
    rPos.setZ(i, z);
  }
  rPos.needsUpdate = true;

  const pPos = petalLayer.pts.geometry.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    let x = pPos.getX(i) + Math.sin(now * 0.001 + i) * 0.9 * dt;
    let y = pPos.getY(i) - 1.5 * dt;
    let z = pPos.getZ(i) + envMove * 0.85;
    if (y < 0.2) y += petalLayer.spreadY;
    if (z > 14) z -= petalLayer.spreadZ;
    pPos.setX(i, x);
    pPos.setY(i, y);
    pPos.setZ(i, z);
  }
  pPos.needsUpdate = true;

  // Pooled Burst FX update (zero allocations!)
  for (let i = 0; i < POOL_SIZE; i++) {
    const m = burstPool[i];
    if (!m.userData.active) continue;
    m.userData.life -= dt;
    if (m.userData.life <= 0) {
      m.userData.active = false;
      m.visible = false;
      continue;
    }
    m.userData.v.y -= 17 * dt;
    m.position.addScaledVector(m.userData.v, dt);
    m.material.opacity = m.userData.life / m.userData.maxLife;
  }

  if (state !== 'playing') sfx.updateAmbience(false, 0, 0);
  sfx.updateMusic(dt, state === 'playing');

  if (state === 'playing') {
    const activeBoard = activeBoardTimer > 0 ? getActiveBoard() : null;
    const normalSpd = getProgressionSpeed(distance);
    const boardBoost = activeBoard && activeBoard.id === 'volt' ? 1.08 : 1.0;
    const jetBoost = jetpackTimer > 0 ? 1.12 : 1.0;
    if (slowdownTimer > 0) {
      slowdownTimer -= dt;
      speed = Math.max(11.5, normalSpd * 0.65);
    } else {
      speed += (normalSpd * boardBoost * jetBoost - speed) * (1 - Math.exp(-dt * 3.0));
    }
    distance += speed * dt;
    save.stats.totalDistance = (save.stats.totalDistance || 0) + speed * dt;
    const boardScoreMult = activeBoard && activeBoard.id === 'blaze' ? 2 : 1;
    const charScoreMult = getActiveChar().perk === 'score_boost' ? 1.5 : 1;
    score += speed * dt * 1.6 * multiplier * boardScoreMult * charScoreMult;

    // Companion Flying Mini-Teddy: gifts +1 coin every 12s AND warns (red halo) when an oncoming tram is ahead in your lane!
    buddyGroup.visible = true;
    buddyGroup.position.set(0.88 + Math.sin(now * 0.0022) * 0.12, 1.98 + Math.sin(now * 0.004) * 0.14, 0.12);
    buddyGroup.rotation.y = now * 0.0018;
    const dangerAhead = obstacles.some((o) => o.userData.type === 'tram' && o.userData.oncomingSpeed && Math.abs(o.position.x - playerX) < 1.3 && o.position.z < -4 && o.position.z > -42);
    buddyHalo.material = dangerAhead ? mats.neonA : mats.neonB;
    buddyGiftTimer -= dt;
    if (buddyGiftTimer <= 0) {
      buddyGiftTimer = 12;
      runCoins += 1;
      save.stats.totalCollected = (save.stats.totalCollected || 0) + 1;
      sfx.coin(2);
      spawnBurst(new THREE.Vector3(playerX + 0.85, playerY + 2.0, 0.1), 0xffd15c, 6, 4.0);
      showToast('خرس پرنده یک سکه هدیه داد! 🧸');
    }

    // Headstart boost button countdown (first 4.5s of run)
    if (headstartTimer > 0) {
      headstartTimer -= dt;
      if (headstartTimer <= 0 || jetpackTimer > 0) {
        const hsBtn = document.getElementById('btn-headstart');
        if (hsBtn) hsBtn.classList.add('hidden');
      }
    }

    // Update procedural rain/wind ambience audio
    const speedRatio = Math.max(0, Math.min(1, (speed - 17) / 24));
    sfx.updateAmbience(true, rainLayer.mat.opacity, speedRatio);

    // Real Family AI Rival with live OBSTACLE-AVOIDANCE (never clips straight through barriers or trams!)
    if (runMode === 'endless' || currentLevel.id >= 2) {
      const rivalSpd = normalSpd * (0.97 + Math.sin(now * 0.0005) * 0.05);
      rivalDist += rivalSpd * dt;
      if (rivalDist < distance - 18) rivalDist = distance + 28;
      if (rivalDist > distance + 55) rivalDist = distance + 16;
      const relZ = distance - rivalDist; // negative = ahead of player
      if (relZ > -58 && relZ < 10) {
        ghostGroup.visible = true;
        // Scan upcoming obstacles around the rival's current Z to pick a real open lane!
        const blocked = [false, false, false];
        let mustHop = false;
        let rivalRoofY = 0;
        for (const o of obstacles) {
          const d = o.userData;
          const dz = o.position.z - relZ; // negative = ahead of rival
          if (dz > -14 && dz < d.halfD + 2.5) {
            const oLane = LANES.reduce((best, lx, li) => (Math.abs(lx - o.position.x) < Math.abs(LANES[best] - o.position.x) ? li : best), 0);
            if (d.type === 'tram' || d.type === 'high' || d.type === 'low') {
              blocked[oLane] = true;
            }
            if (Math.abs(o.position.x - ghostGroup.position.x) < d.halfW + 0.35 && Math.abs(dz) < d.halfD + 1.8) {
              if (d.type === 'low') mustHop = true;
              else if (d.type === 'tram' || d.type === 'ramp') rivalRoofY = Math.max(rivalRoofY, d.height);
            }
          }
        }
        // Choose open lane (prefer NOT player's lane so they never overlap)
        const prefOrder = [0, 2, 1].filter((l) => l !== laneIdx).concat([laneIdx]);
        const safeLane = prefOrder.find((l) => !blocked[l]);
        if (safeLane !== undefined) rivalLaneX = LANES[safeLane];
        ghostGroup.position.x += (rivalLaneX - ghostGroup.position.x) * (1 - Math.exp(-dt * 9));
        const targetRY = rivalRoofY > 0 ? rivalRoofY : (mustHop ? 1.25 : (rivalModel ? 0 : Math.abs(Math.sin(now * 0.012)) * 0.14));
        rivalHopY += (targetRY - rivalHopY) * (1 - Math.exp(-dt * 12));
        ghostGroup.position.y = rivalHopY;
        ghostGroup.position.z = relZ;
      } else {
        ghostGroup.visible = false;
      }
    } else {
      ghostGroup.visible = false;
    }

    // Music sequencer handles groove cleanly without white-noise hiss or overlapping beat ticks!

    // Wet-asphalt sneaker splash droplets while sprinting on ground (light cadence for silky FPS)
    if (playerY <= groundY + 0.08 && !isSliding && groundY === 0) {
      footSplashTimer -= dt;
      if (footSplashTimer <= 0) {
        spawnBurst(new THREE.Vector3(playerX + (Math.random() - 0.5) * 0.28, 0.08, 0.2), 0xa8e4ff, 2, 2.4);
        footSplashTimer = 0.24;
      }
    }

    // Villain chase dynamics: closes in when Nikan slows/stumbles, drops back as speed recovers!
    if (chaserAlertTimer > 0) {
      chaserAlertTimer -= dt;
      // Gently drift back from 2.05m to 3.4m as Nikan accelerates cleanly
      chaserTargetZ = slowdownTimer > 0 ? 1.95 : 2.15 + Math.max(0, (8.5 - chaserAlertTimer) * 0.16);
    } else {
      chaserTargetZ = 14.5;
    }
    chaserZ += (chaserTargetZ - chaserZ) * (1 - Math.exp(-dt * (slowdownTimer > 0 ? 5.2 : 2.2)));
    chaserX += (playerX - chaserX) * (1 - Math.exp(-dt * 6.5));
    chaserRoot.position.set(chaserX, groundY > 0 ? groundY * 0.35 : 0, chaserZ);
    chaserAnchor.rotation.z = -(playerX - chaserX) * 0.08;
    chaserRoot.visible = chaserReady && chaserZ < 12.2;
    if (chaserAction) {
      const chSpd = slowdownTimer > 0 ? speed * 1.2 : speed;
      chaserAction.timeScale = Math.max(1.05, Math.min(1.55, 0.82 + chSpd * 0.02));
    }

    // Stage finish gate approaching
    if (runMode === 'stage') {
      const rem = currentLevel.targetDistance - distance;
      if (rem < 95 && rem > -10) {
        finishArch.visible = true;
        finishArch.position.z = -rem;
      }
      if (rem <= 0) {
        finishStage();
      }
    }

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) multiplier = 1;
    }
    if (invulnTimer > 0) invulnTimer -= dt;
    if (activeBoardTimer > 0) {
      activeBoardTimer -= dt;
      if (activeBoardTimer <= 0) {
        hoverboardGroup.visible = false;
        if (isRigged && animActions.run) playAnim('run', 1.0, 0.16);
        showToast('زمان هاوربورد تموم شد');
      }
    }
    if (magnetTimer > 0) magnetTimer -= dt;
    if (sneakerTimer > 0) sneakerTimer -= dt;
    if (jetpackTimer > 0) {
      jetpackTimer -= dt;
      jetpackGroup.visible = true;
      jetpackCoinTimer -= dt;
      if (jetpackCoinTimer <= 0) {
        // Spawn clean reachable coin ribbon directly ahead at flight height!
        spawnCoin(laneIdx, -42, 4.45);
        spawnBurst(new THREE.Vector3(playerX, playerY + 0.25, 0.3), 0xffa838, 3, 4.2);
        jetpackCoinTimer = 0.19;
      }
      if (jetpackTimer <= 0) {
        jetpackGroup.visible = false;
        showToast('جت‌پک تموم شد!');
      }
    } else {
      jetpackGroup.visible = false;
    }

    const targetX = LANES[laneIdx];
    const dx = targetX - playerX;
    playerX += dx * (1 - Math.exp(-dt * 16));

    if (isSliding) {
      slideTimer -= dt;
      if (slideTimer <= 0) {
        isSliding = false;
        if (isRigged && playerY <= groundY + 0.08) playAnim('run', 1.0, 0.14);
      }
    }

    groundY = 0;
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      const oSpd = speed + (o.userData.oncomingSpeed || 0);
      o.position.z += oSpd * dt;
      const d = o.userData;
      const inX = Math.abs(playerX - o.position.x) < d.halfW + 0.28;
      if (d.type === 'ramp' && inX) {
        // EXACT local coordinates: ramp slopes from localZ=+5.8 (y=0) up to localZ=+1.2 (y=2.4), roof=[-6.2..+1.2]
        const localZ = -o.position.z;
        if (localZ <= d.rampStartZ && localZ >= d.rampEndZ) {
          const t = (d.rampStartZ - localZ) / (d.rampStartZ - d.rampEndZ);
          groundY = Math.max(groundY, t * d.height);
        } else if (localZ < d.rampEndZ && localZ >= d.bodyEndZ) {
          groundY = Math.max(groundY, d.height);
        }
      } else if (d.type === 'tram' && inX) {
        if (Math.abs(o.position.z) < d.halfD + 0.35 && playerY >= d.height - 0.55) {
          groundY = Math.max(groundY, d.height);
        }
      }
      if (o.position.z > 16) { scene.remove(o); obstacles.splice(i, 1); }
    }

    const boardHoverY = activeBoardTimer > 0 ? (getActiveBoard().id === 'sky' ? 1.15 : 0.22) : 0;
    const effectiveGround = jetpackTimer > 0 ? 4.1 : Math.max(groundY, boardHoverY);
    if (jetpackTimer > 0) {
      playerY += (4.1 - playerY) * (1 - Math.exp(-dt * 6));
      playerVelY = 0;
    } else if (activeBoardTimer > 0 && playerY <= effectiveGround + 0.3) {
      playerY += (effectiveGround - playerY) * (1 - Math.exp(-dt * 12));
      playerVelY = 0;
    } else {
      playerVelY += GRAVITY * dt;
      playerY += playerVelY * dt;
      if (playerY <= effectiveGround) {
        const landed = playerVelY < -6 && !isSliding;
        if (landed) {
          spawnBurst(new THREE.Vector3(playerX, effectiveGround + 0.08, 0.1), 0xc4efff, 8, 5.2);
        }
        playerY = effectiveGround;
        playerVelY = 0;
        if (landed && isRigged && activeBoardTimer <= 0) playAnim('run', 1.0, 0.12);
        if (jumpBuffer > 0) { jumpBuffer = 0; doJump(); }
      } else if (jumpBuffer > 0) {
        jumpBuffer -= dt;
      }
    }

    const playerH = isSliding ? 0.78 : 1.6;
    if (jetpackTimer <= 0) {
      const boardObj = activeBoardTimer > 0 ? getActiveBoard() : null;
      for (const o of obstacles) {
        const d = o.userData;
        if (d.type === 'ramp') {
          // Solid side-wall check on tram body behind the ramp (can't clip sideways through it!)
          const localZ = -o.position.z;
          if (Math.abs(playerX - o.position.x) < d.halfW + 0.14 && localZ < d.rampEndZ - 0.1 && localZ >= d.bodyEndZ) {
            if (playerY < d.height - 0.6) triggerHit(new THREE.Vector3(playerX, playerY + 0.8, 0), false);
          }
          continue;
        }
        if (Math.abs(playerX - o.position.x) >= d.halfW + 0.14 || Math.abs(o.position.z) >= d.halfD + 0.22) {
          // Near-Miss adrenaline bonus: grazing close past a tram without colliding!
          if (d.type === 'tram' && !d.nearMissed && Math.abs(o.position.z) < d.halfD && Math.abs(playerX - o.position.x) < d.halfW + 1.15 && playerY < d.height - 0.3) {
            d.nearMissed = true;
            score += 65 * multiplier;
            comboTimer = Math.max(comboTimer, 2.2);
            sfx.lane();
            haptic(10);
            spawnBurst(new THREE.Vector3(playerX, playerY + 1.1, 0), 0x48e5ff, 6, 4.5);
            showToast(`جاخالی خفن! +${65 * multiplier} ⚡`);
          }
          continue;
        }
        if (d.type === 'low') {
          if (playerY < d.height - 0.18) {
            // Volt board shatters low barriers without stopping!
            if (boardObj && boardObj.id === 'volt') {
              spawnBurst(o.position.clone().setY(0.8), 0x5cff9d, 16, 10);
              o.position.z = 25;
              haptic(20);
              continue;
            }
            triggerHit(o.position.clone().setY(0.8), false);
          }
        } else if (d.type === 'high' && playerY + playerH > d.minY + 0.08 && playerY < d.maxY) {
          triggerHit(o.position.clone().setY(1.6), false);
        } else if (d.type === 'tram' && playerY < d.height - 0.55) {
          triggerHit(new THREE.Vector3(playerX, playerY + 0.8, 0), false);
        }
      }
    }

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.position.z += speed * dt;
      c.rotation.y += 3.2 * dt;
      c.position.y = c.userData.baseY + Math.sin(now * 0.004 + c.userData.phase) * 0.12;
      const chPerk = getActiveChar().perk;
      const pullActive = magnetTimer > 0 || (activeBoardTimer > 0 && getActiveBoard().id === 'cyber');
      const pullRangeZ = chPerk === 'magnet_bonus' ? -15 : -11;
      if (pullActive && c.position.z > pullRangeZ && c.position.z < 3) {
        c.position.x += (playerX - c.position.x) * (1 - Math.exp(-dt * (chPerk === 'magnet_bonus' ? 18 : 14)));
        c.position.y += (playerY + 0.9 - c.position.y) * (1 - Math.exp(-dt * 14));
      }
      // Strict per-lane pickup hitbox so coins are ONLY collected when Nikan actually passes through them!
      const hitX = Math.abs(c.position.x - playerX) < 0.72;
      const hitZ = Math.abs(c.position.z) < 0.82;
      const hitY = Math.abs(c.position.y - (playerY + 0.88)) < 0.92;
      if (hitX && hitZ && hitY) {
        runCoins += 1;
        save.stats.totalCollected = (save.stats.totalCollected || 0) + 1;
        comboTimer = chPerk === 'combo_longer' ? 3.8 : 2.6;
        multiplier = Math.min(8, 1 + Math.floor(runCoins / 15));
        score += 25 * multiplier;
        sfx.coin(multiplier);
        haptic(8);
        spawnBurst(c.position, 0xffd15c, 7, 5);
        scene.remove(c);
        coins.splice(i, 1);
        continue;
      }
      if (c.position.z > 10) { scene.remove(c); coins.splice(i, 1); }
    }

    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.position.z += speed * dt;
      p.rotation.y += 2.6 * dt;
      const hitPX = Math.abs(p.position.x - playerX) < 0.82;
      const hitPZ = Math.abs(p.position.z) < 0.95;
      const hitPY = Math.abs(p.position.y - (playerY + 0.9)) < 1.05;
      if (hitPX && hitPZ && hitPY) {
        const id = p.userData.id;
        const magDur = 6 + ((save.upgrades.magnet || 1) - 1) * 2.0;
        const snkDur = 6 + ((save.upgrades.sneakers || 1) - 1) * 2.0;
        if (id === 'magnet') magnetTimer = magDur;
        else if (id === 'sneakers') sneakerTimer = snkDur;
        else if (id === 'jetpack') jetpackTimer = 6.0;
        else if (id === 'board') {
          boardsOwned += 1;
          save.boardStock = boardsOwned;
          boardCountEl.textContent = boardsOwned;
          persistSave();
        } else if (id === 'mystery') {
          save.stats.boxesOpened = (save.stats.boxesOpened || 0) + 1;
          const r = Math.random();
          if (r < 0.4) {
            runCoins += 25;
            save.totalCoins += 25;
            showToast('جعبه شانس: +۲۵ خرس طلایی! 🎁');
          } else if (r < 0.72) {
            boardsOwned += 2;
            save.boardStock = boardsOwned;
            boardCountEl.textContent = boardsOwned;
            showToast('جعبه شانس: +۲ هاوربورد! 🛹');
          } else {
            jetpackTimer = 5.5;
            showToast('جعبه شانس: جت‌پک پرواز! 🚀');
          }
          persistSave();
        }
        sfx.powerup();
        haptic([14, 24, 14]);
        spawnBurst(p.position, p.userData.color, 14, 7);
        if (id !== 'mystery') showToast(`${p.userData.label} گرفتی!`);
        scene.remove(p);
        powerups.splice(i, 1);
        continue;
      }
      if (p.position.z > 10) { scene.remove(p); powerups.splice(i, 1); }
    }

    spawnCursorZ += speed * dt;
    const stopSpawning = runMode === 'stage' && (currentLevel.targetDistance - distance) < 95;
    while (spawnCursorZ > -106 && !stopSpawning) spawnCursorZ -= spawnPattern(spawnCursorZ);

    // Character transforms & synced rigged animation speed (ZERO lateral bias during Jump/Slide!)
    playerRoot.position.set(playerX, playerY, 0);
    const baseRotY = save.flip180 ? 0 : Math.PI;
    const isAirborne = playerY > groundY + 0.14;
    let recoilX = 0;
    let recoilZ = 0;
    if (stumbleRecoilTimer > 0) {
      stumbleRecoilTimer -= dt;
      recoilX = -Math.sin(stumbleRecoilTimer * 24) * 0.22;
      recoilZ = Math.cos(stumbleRecoilTimer * 30) * 0.18;
    }
    characterAnchor.rotation.y = isAirborne ? baseRotY : baseRotY - dx * 0.11;
    characterAnchor.rotation.z = (isAirborne ? 0 : -dx * 0.08) + recoilZ;
    if (isSliding && !animActions.slide) {
      // Clean athletic forward duck under overhead gates (no ugly backward tilt or pancake squash!)
      characterAnchor.rotation.x = 0.58 + recoilX;
      characterAnchor.scale.set(1.0, 0.82, 1.0);
    } else if (jetpackTimer > 0) {
      // Forward flying rocket pose while on Jetpack!
      characterAnchor.rotation.x = 0.38;
      characterAnchor.scale.set(1, 1, 1);
    } else if (isAirborne && !animActions.jump) {
      characterAnchor.rotation.x = 0.14 + recoilX;
      characterAnchor.scale.set(0.97, 1.04, 0.97);
    } else {
      characterAnchor.rotation.x = recoilX;
      characterAnchor.scale.set(1, 1, 1);
    }
    if (isRigged && animActions.run && activeAction === animActions.run) {
      // Balanced, natural running leg cadence (1.12x - 1.62x)
      animActions.run.timeScale = Math.max(1.12, Math.min(1.62, 0.85 + speed * 0.02));
    }

    shadowMesh.position.set(playerX, groundY + 0.03, 0);
    shadowMesh.scale.setScalar(Math.max(0.45, 1 - (playerY - groundY) * 0.14));
    playerRoot.visible = invulnTimer > 0 ? Math.floor(now / 70) % 2 === 0 : true;
    updateHUD();
  } else if (state === 'celebrate') {
    // Full front-facing victory dance showcase with confetti!
    chaserRoot.visible = false;
    ghostGroup.visible = false;
    buddyGroup.visible = false;
    hoverboardGroup.visible = false;
    playerRoot.visible = true;
    playerRoot.position.set(playerX, 0, 0);
    shadowMesh.position.set(playerX, 0.03, 0);
    shadowMesh.scale.setScalar(1);
    characterAnchor.rotation.set(0, save.flip180 ? Math.PI : 0, 0); // turn to face the camera!
    characterAnchor.scale.set(1, 1, 1);

    celebrateConfettiTimer -= dt;
    if (celebrateConfettiTimer <= 0) {
      const col = [0xffd15c, 0x48e5ff, 0xff7e57, 0x5cff9d][Math.floor(Math.random() * 4)];
      spawnBurst(new THREE.Vector3(playerX + (Math.random() - 0.5) * 2.2, 2.6, (Math.random() - 0.5) * 1.2), col, 10, 7);
      celebrateConfettiTimer = 0.55;
    }

    celebrateTimer -= dt;
    if (celebrateTimer <= 0) {
      state = 'gameover';
      gameoverOverlay.classList.remove('hidden');
    }
  } else if (state === 'menu') {
    sfx.updateAmbience(false, 0, 0);
    ghostGroup.visible = false;
    buddyGroup.visible = false;
    chaserRoot.visible = false;
    playerRoot.visible = true;
    playerRoot.position.set(0, 0, 0);
    shadowMesh.position.set(0, 0.03, 0);
    shadowMesh.scale.setScalar(1);
    // Face directly toward the front menu camera as the character walks toward the viewer!
    characterAnchor.rotation.set(0, save.flip180 ? Math.PI : 0, 0);
    characterAnchor.scale.set(1, 1, 1);
    menuPullTime += dt;
  } else if (state === 'photo') {
    orbit.update();
  }

  playerSpot.position.set(playerX, playerY + (state === 'menu' ? 2.4 : 3.0), state === 'menu' ? 4.0 : 2.2);

  if (state !== 'photo') {
    let targetCamX = playerX * 0.62;
    let targetCamY = playerY + 3.9;
    let targetCamZ = 8.2;
    let targetLookX = playerX * 0.45;
    let targetLookY = playerY + 1.35;
    let targetLookZ = -7;
    let targetFov = 56 + (state === 'playing' ? Math.min(4.5, ((speed - 16) / 14) * 4.5) : 0);

    if (state === 'celebrate') {
      targetCamX = playerX + Math.sin(now * 0.0012) * 1.1;
      targetCamY = 1.65;
      targetCamZ = 4.2;
      targetLookX = playerX;
      targetLookY = 0.95;
      targetLookZ = 0;
      targetFov = 46;
    } else if (state === 'menu') {
      // Interactive front-facing camera: drag with touch/mouse around center character; auto-returns after 2s!
      if (!menuOrbitDragging) {
        if (menuOrbitIdleTimer > 0) {
          menuOrbitIdleTimer -= dt;
        } else {
          const ret = 1 - Math.exp(-dt * 3.8);
          menuOrbitYaw += (0 - menuOrbitYaw) * ret;
          menuOrbitPitch += (0 - menuOrbitPitch) * ret;
        }
      }
      const pull = Math.min(1, menuPullTime * 0.08);
      const radius = 3.7 + pull * 2.5;
      const basePitch = 0.16 + pull * 0.08;
      const yaw = menuOrbitYaw + (menuOrbitIdleTimer <= 0 && !menuOrbitDragging ? Math.sin(now * 0.00045) * 0.11 : 0);
      const pitch = Math.max(0.05, Math.min(0.85, basePitch + menuOrbitPitch));
      targetCamX = Math.sin(yaw) * Math.cos(pitch) * radius;
      targetCamY = 1.05 + Math.sin(pitch) * radius;
      targetCamZ = Math.cos(yaw) * Math.cos(pitch) * radius;
      targetLookX = 0;
      targetLookY = 1.05;
      targetLookZ = 0;
      targetFov = 46;
    } else if (save.cameraMode === 'close') {
      targetCamY = playerY + 3.0;
      targetCamZ = 6.4;
    } else if (save.cameraMode === 'high') {
      targetCamY = playerY + 5.6;
      targetCamZ = 9.6;
    }

    if (shakeTimer > 0) {
      shakeTimer -= dt;
      targetCamX += (Math.random() - 0.5) * 0.18;
      targetCamY += (Math.random() - 0.5) * 0.12;
    }

    if (camSweepTimer > 0 && state === 'playing') {
      // Smooth curved arc sweep around the character from front view to behind view!
      camSweepTimer = Math.max(0, camSweepTimer - dt);
      const t = 1 - camSweepTimer / 0.72;
      const ease = t * t * (3 - 2 * t);
      const arcAngle = ease * Math.PI * 0.5;
      const sweepX = targetCamX + Math.sin(arcAngle * 2) * 3.2 * (1 - ease);
      const sweepY = THREE.MathUtils.lerp(2.0, targetCamY, ease);
      const sweepZ = THREE.MathUtils.lerp(4.6, targetCamZ, ease);
      camera.position.set(sweepX, sweepY, sweepZ);
      camera.fov = THREE.MathUtils.lerp(46, targetFov, ease);
      camera.updateProjectionMatrix();
      camera.lookAt(
        THREE.MathUtils.lerp(0, targetLookX, ease),
        THREE.MathUtils.lerp(1.05, targetLookY, ease),
        THREE.MathUtils.lerp(0, targetLookZ, ease)
      );
    } else {
      const ca = 1 - Math.exp(-dt * 8);
      camera.position.x += (targetCamX - camera.position.x) * ca;
      camera.position.y += (targetCamY - camera.position.y) * ca;
      camera.position.z += (targetCamZ - camera.position.z) * ca;
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 5));
      camera.updateProjectionMatrix();
      camera.lookAt(targetLookX, targetLookY, targetLookZ);
    }
  }

  renderer.render(scene, camera);
}

/* ---------- Events ---------- */
function syncMusicUI() {
  const id = save.musicTrack || 'shuto';
  const tr = MUSIC_TRACKS[id] || MUSIC_TRACKS.shuto;
  document.querySelectorAll('[data-music]').forEach((el) => el.classList.toggle('active', el.dataset.music === id));
  const btnHud = document.getElementById('btn-music');
  if (btnHud) btnHud.classList.toggle('muted', id === 'off');
  const btnPause = document.getElementById('btn-pause-music');
  if (btnPause) btnPause.textContent = id === 'off' ? '🔇 موزیک: خاموش' : `🎵 موزیک: ${tr.name}`;
}

function setMusicTrack(id) {
  sfx.unlock();
  save.musicTrack = MUSIC_TRACKS[id] ? id : 'off';
  persistSave();
  sfx.setMusicTrack(save.musicTrack);
  syncMusicUI();
  const tr = MUSIC_TRACKS[save.musicTrack];
  showToast(save.musicTrack === 'off' ? 'موزیک خاموش شد 🔇' : `🎵 ${tr.name}`);
}

function cycleMusicTrack() {
  const curIdx = MUSIC_ORDER.indexOf(save.musicTrack || 'shuto');
  const next = MUSIC_ORDER[(curIdx + 1) % MUSIC_ORDER.length];
  setMusicTrack(next);
}

document.querySelectorAll('[data-music]').forEach((btn) => {
  btn.addEventListener('click', () => setMusicTrack(btn.dataset.music));
});
document.getElementById('btn-music').addEventListener('click', cycleMusicTrack);
document.getElementById('btn-pause-music').addEventListener('click', cycleMusicTrack);

document.querySelectorAll('[data-pose]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const pose = btn.dataset.pose;
    if (!isRigged || !animActions[pose]) return showToast('این انیمیشن برای کاراکتر فعلی موجود نیست');
    playAnim(pose, pose === 'jump' ? (getActiveChar().jumpTimeScale || 1.2) : 1.0, 0.14);
    if (pose === 'jump' && getActiveChar().jumpStartSec) animActions.jump.time = getActiveChar().jumpStartSec;
    document.querySelectorAll('[data-pose]').forEach((el) => el.classList.toggle('active', el === btn));
  });
});

document.querySelectorAll('[data-mood]').forEach((btn) => {
  btn.addEventListener('click', () => {
    save.moodMode = btn.dataset.mood;
    persistSave();
    document.querySelectorAll('[data-mood]').forEach((el) => el.classList.toggle('active', el.dataset.mood === save.moodMode));
  });
});
document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    save.cameraMode = btn.dataset.cam;
    persistSave();
    document.querySelectorAll('[data-cam]').forEach((el) => el.classList.toggle('active', el === btn));
  });
});

document.getElementById('btn-play').addEventListener('click', () => startRun('stage'));
document.getElementById('btn-daily').addEventListener('click', () => {
  if (save.dailyDoneDate === getTodayKey()) return showToast('چالش امروز رو انجام دادی! فردا برگرد 📅');
  currentLevel = getDailyChallengeLevel();
  startRun('stage');
});
document.getElementById('btn-revive').addEventListener('click', () => {
  if (reviveUsed || save.totalCoins < 150) return;
  save.totalCoins -= 150;
  reviveUsed = true;
  persistSave();
  syncMenuStats();
  state = 'playing';
  invulnTimer = 2.6;
  chaserAlertTimer = 0;
  slowdownTimer = 0;
  chaserTargetZ = 15;
  gameoverOverlay.classList.add('hidden');
  touchControls.classList.toggle('hidden', !save.showTouchPad);
  spawnBurst(new THREE.Vector3(playerX, playerY + 1.0, 0), 0x48e5ff, 26, 12);
  sfx.powerup();
  haptic([20, 40, 20]);
  if (isRigged && animActions.run) playAnim('run', 1.0, 0.14);
  showToast('برگشتی به بازی! ❤️');
});
document.getElementById('btn-endless').addEventListener('click', () => startRun('endless'));
document.getElementById('btn-retry').addEventListener('click', () => startRun(runMode));
document.getElementById('btn-next-level').addEventListener('click', () => {
  const next = LEVELS.find((x) => x.id === currentLevel.id + 1);
  if (next) currentLevel = next;
  startRun('stage');
});
document.getElementById('btn-pause-restart').addEventListener('click', () => startRun(runMode));
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-pause-menu').addEventListener('click', returnToMenu);
document.getElementById('btn-go-menu').addEventListener('click', returnToMenu);
document.getElementById('btn-photo').addEventListener('click', enterPhotoMode);
document.getElementById('btn-menu-photo').addEventListener('click', enterPhotoMode);
document.getElementById('btn-exit-photo').addEventListener('click', exitPhotoMode);
document.getElementById('btn-board').addEventListener('click', activateBoard);
document.getElementById('btn-headstart').addEventListener('click', () => {
  if (state !== 'playing' || headstartTimer <= 0 || jetpackTimer > 0 || save.totalCoins < 100) return;
  save.totalCoins -= 100;
  persistSave();
  syncMenuStats();
  headstartTimer = 0;
  jetpackTimer = 5.5;
  const hsBtn = document.getElementById('btn-headstart');
  if (hsBtn) hsBtn.classList.add('hidden');
  sfx.powerup();
  haptic([20, 40, 20]);
  spawnBurst(new THREE.Vector3(playerX, playerY + 1.0, 0), 0xffb347, 18, 9);
  showToast('شروع سریع جت‌پکی! 🚀');
});

document.getElementById('btn-open-levels').addEventListener('click', () => {
  renderLevelsGrid();
  levelsOverlay.classList.remove('hidden');
});
document.getElementById('btn-close-levels').addEventListener('click', () => levelsOverlay.classList.add('hidden'));

document.getElementById('btn-open-shop').addEventListener('click', () => {
  renderShop();
  shopOverlay.classList.remove('hidden');
});
document.getElementById('btn-close-shop').addEventListener('click', () => shopOverlay.classList.add('hidden'));
document.getElementById('btn-buy-board-charge').addEventListener('click', () => {
  if (save.totalCoins < 60) return showToast('سکه کافی نداری!');
  save.totalCoins -= 60;
  save.boardStock += 1;
  boardsOwned = save.boardStock;
  boardCountEl.textContent = boardsOwned;
  persistSave();
  syncMenuStats();
  renderShop();
  sfx.coin(5);
  haptic(14);
  showToast('+۱ شارژ هاوربورد خریداری شد!');
});

document.getElementById('btn-open-missions').addEventListener('click', () => {
  renderMissions();
  missionsOverlay.classList.remove('hidden');
});
document.getElementById('btn-close-missions').addEventListener('click', () => missionsOverlay.classList.add('hidden'));

const WHEEL_PRIZES = [
  { label: '+100 خرس طلایی 🐻', coins: 100, boards: 0 },
  { label: '+1 هاوربورد 🛹', coins: 0, boards: 1 },
  { label: '+200 خرس طلایی 🐻', coins: 200, boards: 0 },
  { label: '+2 هاوربورد 🛹', coins: 0, boards: 2 },
  { label: '+300 خرس طلایی 🎉', coins: 300, boards: 0 },
  { label: '+3 هاوربورد 🔥', coins: 0, boards: 3 },
];
let wheelSpinning = false;
let wheelAngle = 0;

document.getElementById('btn-open-wheel').addEventListener('click', () => {
  const doneToday = save.wheelDate === getTodayKey();
  document.getElementById('btn-spin-wheel').disabled = doneToday;
  document.getElementById('btn-spin-wheel').textContent = doneToday ? 'فردا دوباره بیا ✓' : 'چرخاندن چرخ 🎡';
  wheelOverlay.classList.remove('hidden');
});
document.getElementById('btn-close-wheel').addEventListener('click', () => wheelOverlay.classList.add('hidden'));
document.getElementById('btn-spin-wheel').addEventListener('click', () => {
  if (wheelSpinning || save.wheelDate === getTodayKey()) return;
  sfx.unlock();
  wheelSpinning = true;
  const pickIdx = Math.floor(Math.random() * WHEEL_PRIZES.length);
  const prize = WHEEL_PRIZES[pickIdx];
  const sliceCenter = pickIdx * 60 + 30;
  wheelAngle += 360 * 5 + (360 - sliceCenter);
  document.getElementById('lucky-wheel').style.transform = `rotate(${wheelAngle}deg)`;
  document.getElementById('btn-spin-wheel').disabled = true;
  document.getElementById('wheel-result').textContent = 'در حال چرخش...';
  setTimeout(() => {
    wheelSpinning = false;
    save.wheelDate = getTodayKey();
    save.totalCoins += prize.coins;
    save.boardStock += prize.boards;
    boardsOwned = save.boardStock;
    boardCountEl.textContent = boardsOwned;
    persistSave();
    syncMenuStats();
    document.getElementById('wheel-result').textContent = `تبریک! برنده شدی: ${prize.label}`;
    document.getElementById('btn-spin-wheel').textContent = 'فردا دوباره بیا ✓';
    sfx.win();
    haptic([20, 35, 20]);
    showToast(prize.label);
  }, 3250);
});

document.getElementById('btn-open-board').addEventListener('click', () => {
  renderLeaderboard();
  leaderboardOverlay.classList.remove('hidden');
});
document.getElementById('btn-close-board').addEventListener('click', () => leaderboardOverlay.classList.add('hidden'));

document.getElementById('btn-char-prev').addEventListener('click', () => cycleCharacter(-1));
document.getElementById('btn-char-next').addEventListener('click', () => cycleCharacter(1));

document.getElementById('btn-open-chars').addEventListener('click', () => {
  renderCharsGrid();
  charsOverlay.classList.remove('hidden');
});
document.getElementById('btn-close-chars').addEventListener('click', () => charsOverlay.classList.add('hidden'));

document.getElementById('btn-snap').addEventListener('click', () => {
  renderer.render(scene, camera);
  const a = document.createElement('a');
  a.download = `nikan-run-${Date.now()}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
  showToast('عکس ذخیره شد!');
});

document.getElementById('btn-settings').addEventListener('click', () => settingsDrawer.classList.toggle('hidden'));
document.getElementById('btn-close-settings').addEventListener('click', () => settingsDrawer.classList.add('hidden'));

function bindSwitch(id, initial, onChange) {
  const el = document.getElementById(id);
  let val = initial;
  el.classList.toggle('on', val);
  el.setAttribute('aria-checked', String(val));
  el.addEventListener('click', () => {
    val = !val;
    el.classList.toggle('on', val);
    el.setAttribute('aria-checked', String(val));
    onChange(val);
    persistSave();
  });
}
bindSwitch('toggle-audio', save.audioEnabled, (v) => { save.audioEnabled = v; sfx.setSfxEnabled(v); });
bindSwitch('toggle-facing', save.flip180, (v) => { save.flip180 = v; });
bindSwitch('toggle-pad', save.showTouchPad, (v) => {
  save.showTouchPad = v;
  if (state === 'playing') touchControls.classList.toggle('hidden', !v);
});

document.querySelectorAll('.pad-btn').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlock();
    const a = btn.dataset.act;
    if (a === 'left') moveLane(-1);
    if (a === 'right') moveLane(1);
    if (a === 'up') doJump();
    if (a === 'down') doSlide();
  });
});

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
  if (k === 'escape') {
    if (state === 'photo') exitPhotoMode();
    else if (state === 'playing' || state === 'paused') togglePause();
    return;
  }
  if (k === 'p') return enterPhotoMode();
  if (k === 'm') return cycleMusicTrack();
  const anyModalOpen = [levelsOverlay, shopOverlay, missionsOverlay, wheelOverlay, leaderboardOverlay, charsOverlay, exitOverlay, settingsDrawer].some((el) => !el.classList.contains('hidden'));
  if ((k === 'enter' || k === ' ') && !anyModalOpen && (state === 'menu' || state === 'gameover')) return startRun(runMode);
  if (state !== 'playing') return;
  if (k === 'a' || k === 'arrowleft') moveLane(-1);
  if (k === 'd' || k === 'arrowright') moveLane(1);
  if (k === 'w' || k === 'arrowup' || k === ' ') doJump();
  if (k === 's' || k === 'arrowdown') doSlide();
  if (k === 'h') activateBoard();
});

let touchStartX = 0, touchStartY = 0, lastTapTime = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (state === 'menu') {
    menuOrbitDragging = true;
    menuOrbitLastX = e.clientX;
    menuOrbitLastY = e.clientY;
    menuOrbitIdleTimer = 2.0;
    return;
  }
  if (state !== 'playing') return;
  sfx.unlock();
  touchStartX = e.clientX;
  touchStartY = e.clientY;
  const now = performance.now();
  if (now - lastTapTime < 260) activateBoard();
  lastTapTime = now;
});
canvas.addEventListener('pointermove', (e) => {
  if (state === 'menu' && menuOrbitDragging) {
    const dx = e.clientX - menuOrbitLastX;
    const dy = e.clientY - menuOrbitLastY;
    menuOrbitLastX = e.clientX;
    menuOrbitLastY = e.clientY;
    menuOrbitYaw -= dx * 0.0085;
    menuOrbitPitch = Math.max(-0.18, Math.min(0.62, menuOrbitPitch + dy * 0.006));
    menuOrbitIdleTimer = 2.0;
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (state === 'menu') {
    menuOrbitDragging = false;
    menuOrbitIdleTimer = 2.0;
    return;
  }
  if (state !== 'playing') return;
  const dx = e.clientX - touchStartX;
  const dy = e.clientY - touchStartY;
  if (Math.hypot(dx, dy) < 24) return;
  if (Math.abs(dx) > Math.abs(dy)) moveLane(dx > 0 ? 1 : -1);
  else if (dy < 0) doJump();
  else doSlide();
});
canvas.addEventListener('pointercancel', () => {
  menuOrbitDragging = false;
  menuOrbitIdleTimer = 2.0;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ---------- Mobile Back Button Guard & Exit Confirmation ---------- */
let allowExit = false;
function pushGuardState() {
  try {
    history.pushState({ nikanGuard: true }, '', window.location.href);
  } catch { /* ignore */ }
}
pushGuardState();

document.getElementById('btn-exit-stay').addEventListener('click', () => {
  exitOverlay.classList.add('hidden');
  pushGuardState();
});
document.getElementById('btn-exit-confirm').addEventListener('click', () => {
  allowExit = true;
  exitOverlay.classList.add('hidden');
  history.back();
});

window.addEventListener('popstate', () => {
  if (allowExit) return;
  if (!settingsDrawer.classList.contains('hidden')) {
    settingsDrawer.classList.add('hidden');
    return pushGuardState();
  }
  if (!levelsOverlay.classList.contains('hidden')) {
    levelsOverlay.classList.add('hidden');
    return pushGuardState();
  }
  if (!shopOverlay.classList.contains('hidden')) {
    shopOverlay.classList.add('hidden');
    return pushGuardState();
  }
  if (!missionsOverlay.classList.contains('hidden')) {
    missionsOverlay.classList.add('hidden');
    return pushGuardState();
  }
  if (!wheelOverlay.classList.contains('hidden')) {
    wheelOverlay.classList.add('hidden');
    return pushGuardState();
  }
  if (!leaderboardOverlay.classList.contains('hidden')) {
    leaderboardOverlay.classList.add('hidden');
    return pushGuardState();
  }
  if (!charsOverlay.classList.contains('hidden')) {
    charsOverlay.classList.add('hidden');
    return pushGuardState();
  }
  if (!exitOverlay.classList.contains('hidden')) {
    exitOverlay.classList.add('hidden');
    return pushGuardState();
  }
  if (state === 'photo') {
    exitPhotoMode();
    return pushGuardState();
  }
  if (state === 'playing') {
    togglePause();
    return pushGuardState();
  }
  if (state === 'paused' || state === 'gameover') {
    returnToMenu();
    return pushGuardState();
  }
  // On menu: show exit confirmation modal!
  exitOverlay.classList.remove('hidden');
  pushGuardState();
});

/* ---------- Offline-First PWA Service Worker Registration ---------- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      pwaStatusText.textContent = reg.active ? 'آماده اجرا آفلاین ✓' : 'ذخیره فایل‌های آفلاین...';
      pwaBadge.classList.toggle('ready', !!reg.active);
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'activated') {
            pwaStatusText.textContent = 'آماده اجرا آفلاین ✓';
            pwaBadge.classList.add('ready');
          }
        });
      });
    }).catch(() => {
      pwaStatusText.textContent = 'حالت آنلاین';
    });
  });
}

/* ---------- Sync Saved Settings UI on Boot ---------- */
document.querySelectorAll('[data-mood]').forEach((el) => el.classList.toggle('active', el.dataset.mood === save.moodMode));
document.querySelectorAll('[data-cam]').forEach((el) => el.classList.toggle('active', el.dataset.cam === save.cameraMode));
syncMusicUI();

/* ---------- Boot ---------- */
loadCharacter();
loadChaser();
loadProps();
requestAnimationFrame(animate);
