/* =========================================================================
   NIKAN RUN — Clean Zero-Hiss Web Audio Engine (SFX + 3 Original Music Tracks)
   ========================================================================= */

import { save } from '../data/save.js';

export const MUSIC_ORDER = ['shuto', 'sunset', 'arcade', 'off'];

export const MUSIC_TRACKS = {
  shuto: {
    name: 'شوتو نایت',
    bpm: 116,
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

export class SoundFX {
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

  jump() {
    this.tone(250, 520, 0.13, 'sine', 0.065);
  }
  slide() {
    this.tone(310, 130, 0.12, 'triangle', 0.055);
  }
  lane() {
    this.tone(340, 420, 0.05, 'sine', 0.035);
  }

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

  nearMiss() {
    this.tone(520, 980, 0.11, 'sine', 0.055);
    this.tone(780, 1240, 0.09, 'triangle', 0.032, 0.03);
  }

  stumble() {
    this.tone(185, 92, 0.16, 'triangle', 0.09);
    this.tone(130, 62, 0.22, 'sine', 0.075, 0.04);
  }

  land() {
    this.tone(140, 68, 0.08, 'sine', 0.045);
  }

  uiClick() {
    this.tone(620, 740, 0.04, 'sine', 0.025);
  }

  wheelTick() {
    this.tone(880, 620, 0.03, 'triangle', 0.028);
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
    const stepDur = 60 / tr.bpm / 2;
    this.musicAccum += dt;
    if (this.musicAccum < stepDur) return;
    this.musicAccum -= stepDur;

    const s = this.musicStep % 16;
    if (tr.kickSteps.includes(s)) {
      this.tone(148, 44, 0.14, 'sine', 0.24, 0, this.musicBus);
    }
    const bassFreq = tr.bass[s];
    if (bassFreq > 0) {
      this.tone(bassFreq, bassFreq * 0.99, stepDur * 1.45, tr.waveBass, 0.16, 0, this.musicBus);
    }
    const arpFreq = tr.arp[s];
    if (arpFreq > 0) {
      this.tone(arpFreq, arpFreq, stepDur * 0.72, 'triangle', 0.048, 0, this.musicBus);
    }
    const leadFreq = tr.lead[s];
    if (leadFreq > 0) {
      this.tone(leadFreq, leadFreq, stepDur * 1.5, tr.waveLead, 0.072, 0, this.musicBus);
    }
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

export const sfx = new SoundFX();
