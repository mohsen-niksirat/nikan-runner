/* =========================================================================
   NIKAN RUN — Clean Zero-Hiss Web Audio Engine (Mix Buses + Reactive Music + SFX)
   ========================================================================= */

import { save } from '../data/save.js';
import { ReactiveMusicEngine } from './music.js';
import { computeComboPitch, computeChaserPan, computeWheelTickSchedule } from './audio-math.js';

export const MUSIC_ORDER = ['shuto', 'sunset', 'arcade', 'off'];

export const MUSIC_TRACKS = {
  shuto: { name: 'شوتو نایت' },
  sunset: { name: 'غروب طلایی' },
  arcade: { name: 'انرژی آرکید' },
  off: { name: 'خاموش' },
};

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.comp = null;
    this.music = new ReactiveMusicEngine();

    this.enabled = save.audioEnabled !== false;
    this.trackId = save.musicTrack || 'shuto';
    this.masterVolume = typeof save.masterVolume === 'number' ? save.masterVolume : 0.85;
    this.musicVolume = typeof save.musicVolume === 'number' ? save.musicVolume : 0.7;
    this.sfxVolume = typeof save.sfxVolume === 'number' ? save.sfxVolume : 0.85;
    this.gameOnlyAudio = !!save.gameOnlyAudio;
    this.quality = 'high';

    this.unlocked = false;
    this._onUnlockListeners = [];
    this._lastCtxSyncAt = 0;

    // Pre-rendered procedural SFX AudioBuffer cache (populated once in Phase 3)
    this.sfxCache = new Map();
    this.bufferReady = false;
  }

  onUnlock(fn) {
    if (this.unlocked) fn();
    else this._onUnlockListeners.push(fn);
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // Gentle master limiter prevents clipping when coins + powerup + drums overlap
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 3.5;
      this.comp.attack.value = 0.005;
      this.comp.release.value = 0.14;
      this.comp.connect(this.ctx.destination);

      this.master = this.ctx.createGain();
      this.master.gain.value = this.masterVolume;
      this.master.connect(this.comp);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.enabled ? this.sfxVolume : 0;
      this.sfxBus.connect(this.master);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.trackId === 'off' ? 0 : this.musicVolume;
      this.musicBus.connect(this.master);

      this.music.init(this.ctx, this.musicBus);
      this.music.setTrack(this.trackId);
      this.music.setQuality(this.quality);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => this._markUnlocked())
        .catch(() => {});
    } else if (this.ctx && this.ctx.state === 'running') {
      this._markUnlocked();
    }
  }

  _markUnlocked() {
    if (this.unlocked) return;
    this.unlocked = true;
    for (const fn of this._onUnlockListeners) fn();
    this._onUnlockListeners.length = 0;
  }

  getContextState() {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  setMasterVolume(v) {
    this.masterVolume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this.trackId === 'off' ? 0 : this.musicVolume, this.ctx.currentTime, 0.05);
    }
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(this.enabled ? this.sfxVolume : 0, this.ctx.currentTime, 0.04);
    }
  }

  setGameOnlyAudio(on) {
    this.gameOnlyAudio = !!on;
  }

  setAudioQuality(preset) {
    this.quality = preset === 'low' ? 'low' : preset === 'medium' ? 'medium' : 'high';
    this.music.setQuality(this.quality);
  }

  setSfxEnabled(on) {
    this.enabled = on;
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(on ? this.sfxVolume : 0, this.ctx.currentTime, 0.04);
    }
  }

  setMusicTrack(id) {
    this.trackId = MUSIC_TRACKS[id] ? id : 'off';
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this.trackId === 'off' ? 0 : this.musicVolume, this.ctx.currentTime, 0.08);
    }
    this.music.setTrack(this.trackId);
  }

  /**
   * Throttled zero-GC state/layer sync called from main loop.
   */
  updateMusicContext(nowMs, ctx) {
    if (!this.ctx || !this.unlocked) return;
    if (nowMs - this._lastCtxSyncAt < 80) return;
    this._lastCtxSyncAt = nowMs;
    this.music.updateContext({
      ...ctx,
      gameOnlyAudio: this.gameOnlyAudio,
    });
  }

  tone(freq, endFreq, dur, type = 'sine', vol = 0.08, delay = 0, pan = 0) {
    if (!this.ctx || !this.sfxBus || !this.enabled) return;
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
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      gain.connect(p);
      p.connect(this.sfxBus);
    } else {
      gain.connect(this.sfxBus);
    }
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  coin(combo = 1) {
    const pitch = computeComboPitch(combo);
    const base = 698 * pitch;
    this.tone(base, base * 1.24, 0.09, 'sine', 0.072);
    this.tone(base * 1.5, base * 1.5, 0.11, 'triangle', 0.036, 0.035);
  }

  jump() {
    this.tone(250, 540, 0.13, 'sine', 0.068);
  }

  slide() {
    this.tone(310, 125, 0.13, 'triangle', 0.058);
  }

  lane() {
    this.tone(360, 440, 0.05, 'sine', 0.035);
  }

  powerup() {
    this.tone(440, 659, 0.12, 'triangle', 0.065, 0);
    this.tone(659, 880, 0.14, 'triangle', 0.055, 0.07);
    this.tone(880, 1175, 0.18, 'sine', 0.05, 0.14);
  }

  win() {
    this.music.playVictoryJingle();
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.075, 0);
    this.tone(659.25, 659.25, 0.14, 'triangle', 0.075, 0.12);
    this.tone(783.99, 783.99, 0.14, 'triangle', 0.075, 0.24);
    this.tone(1046.5, 1046.5, 0.36, 'sine', 0.085, 0.36);
  }

  boardBreak() {
    this.tone(240, 68, 0.26, 'triangle', 0.1);
    this.tone(460, 160, 0.18, 'sine', 0.055);
  }

  crash() {
    this.tone(150, 42, 0.36, 'triangle', 0.12);
    this.tone(92, 34, 0.42, 'sine', 0.08);
  }

  nearMiss() {
    this.tone(520, 980, 0.11, 'sine', 0.055);
    this.tone(780, 1240, 0.09, 'triangle', 0.032, 0.03);
  }

  stumble() {
    this.tone(185, 92, 0.16, 'triangle', 0.09);
    this.tone(130, 62, 0.22, 'sine', 0.075, 0.04);
    this.chaseAlert();
  }

  chaseAlert() {
    // Crisp two-note warning alert motif
    this.tone(587.33, 554.37, 0.11, 'sawtooth', 0.036, 0);
    this.tone(440, 415.3, 0.18, 'triangle', 0.055, 0.13);
  }

  chaserStep(chaserX = 0, playerX = 0, chaserZ = 4) {
    const pan = computeChaserPan(chaserX, playerX);
    const atten = Math.max(0.15, Math.min(1, 1 - (chaserZ - 1.5) / 10));
    this.tone(118, 52, 0.08, 'sine', 0.055 * atten, 0, pan);
  }

  land() {
    this.tone(140, 64, 0.085, 'sine', 0.052);
  }

  uiClick() {
    this.tone(620, 740, 0.04, 'sine', 0.025);
  }

  wheelTick() {
    this.tone(880, 620, 0.03, 'triangle', 0.028);
  }

  scheduleWheelSpin(durationSec = 3.1) {
    if (!this.ctx || !this.enabled) return;
    const schedule = computeWheelTickSchedule(durationSec, 18);
    schedule.forEach((delay, idx) => {
      const pitch = 780 + (idx % 3) * 110;
      this.tone(pitch, pitch * 0.72, 0.026, 'triangle', 0.028, delay);
    });
  }

  updateLoops() {
    // Wired in Phase 3 (hoverboard hum + jetpack warm flame rumble)
  }

  updateMusic() {
    // Replaced by lookahead ReactiveMusicEngine via updateMusicContext()
  }

  updateAmbience() {
    // Kept strictly silent (ZERO white-noise hiss in background!)
  }

  handleVisibility(hidden) {
    if (!this.ctx || !this.master) return;
    if (hidden) {
      this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
      this.music.stopScheduler();
      if (this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.unlocked) {
      this.ctx
        .resume()
        .then(() => {
          this.music.startScheduler();
          this.master.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.14);
        })
        .catch(() => {});
    }
  }
}

export const sfx = new SoundFX();
