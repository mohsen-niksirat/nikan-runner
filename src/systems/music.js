/* =========================================================================
   NIKAN RUN — Reactive Lookahead Web Audio Music Sequencer (Zero Audio Files)
   Seamless clock scheduling, chapter chord morphing, state crossfade layers,
   speed->BPM reaction, zero-hiss tight drums & mobile voice gating.
   ========================================================================= */

import {
  resolveChapterTheme,
  computeTempoForSpeed,
  computeDrumDensity,
  resolveAudioLayer,
  computeLookaheadSteps,
} from './audio-math.js';

const LOOKAHEAD_SEC = 0.12;
const SCHEDULE_INTERVAL_MS = 25;

export class ReactiveMusicEngine {
  constructor() {
    this.ctx = null;
    this.outputNode = null;
    this.trackId = 'shuto';
    this.mood = 'dusk';
    this.quality = 'high'; // high | medium | low
    this.speed = 16;
    this.timeScale = 1.0;
    this.layerParams = resolveAudioLayer({ gameState: 'menu' });

    this.timerId = null;
    this.running = false;
    this.nextStepTime = 0;
    this.stepIndex = 0;
    this.barIndex = 0;
    this.activeTheme = resolveChapterTheme('dusk', 'shuto');
    this.pendingTheme = null;
    this.noiseBuffer = null;

    // Layer buses for smooth zero-click crossfading
    this.masterFilter = null;
    this.layerGain = null;
    this.padBus = null;
    this.bassBus = null;
    this.drumBus = null;
    this.arpBus = null;
    this.tensionBus = null;
    this.glitchBus = null;
    this.delayNode = null;
    this.delayGain = null;

    // Sustained warm ambient pad (detuned oscillators + gentle LFO)
    this.padOscA = null;
    this.padOscB = null;
    this.padFilter = null;
    this.padLfo = null;
    this.padLfoGain = null;
    this.tensionDrone = null;
  }

  init(ctx, destination) {
    if (this.ctx) return;
    this.ctx = ctx;
    this.outputNode = destination;

    // Master musical filter (smoothly closes on pause/menu/chase, opens on hoverboard!)
    this.masterFilter = ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = 1150;
    this.masterFilter.Q.value = 0.8;

    this.layerGain = ctx.createGain();
    this.layerGain.gain.value = 0.0001;
    this.masterFilter.connect(this.layerGain);
    this.layerGain.connect(this.outputNode);

    this.padBus = ctx.createGain();
    this.padBus.gain.value = 0.35;
    this.padBus.connect(this.masterFilter);

    this.bassBus = ctx.createGain();
    this.bassBus.gain.value = 0.1;
    this.bassBus.connect(this.masterFilter);

    this.drumBus = ctx.createGain();
    this.drumBus.gain.value = 0.0;
    this.drumBus.connect(this.masterFilter);

    this.arpBus = ctx.createGain();
    this.arpBus.gain.value = 0.25;
    this.arpBus.connect(this.masterFilter);

    this.tensionBus = ctx.createGain();
    this.tensionBus.gain.value = 0.0;
    this.tensionBus.connect(this.masterFilter);

    this.glitchBus = ctx.createGain();
    this.glitchBus.gain.value = 0.0;
    this.glitchBus.connect(this.masterFilter);

    // Lightweight stereo-feel delay echo for neon arpeggios
    this.delayNode = ctx.createDelay(0.5);
    this.delayNode.delayTime.value = 0.19;
    this.delayGain = ctx.createGain();
    this.delayGain.gain.value = 0.22;
    const delayFb = ctx.createGain();
    delayFb.gain.value = 0.26;
    const delayLp = ctx.createBiquadFilter();
    delayLp.type = 'lowpass';
    delayLp.frequency.value = 1800;
    this.arpBus.connect(this.delayNode);
    this.delayNode.connect(delayLp);
    delayLp.connect(this.delayGain);
    this.delayGain.connect(this.masterFilter);
    delayLp.connect(delayFb);
    delayFb.connect(this.delayNode);

    // One-time tiny 120ms noise buffer strictly for crisp tight hi-hat/snare hits (ZERO ambient hiss!)
    const len = Math.floor(ctx.sampleRate * 0.12);
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Sustained warm analog pad + slow breathing LFO
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 720;
    this.padFilter.connect(this.padBus);

    this.padOscA = ctx.createOscillator();
    this.padOscB = ctx.createOscillator();
    this.padOscA.type = 'triangle';
    this.padOscB.type = 'sine';
    this.padOscA.frequency.value = 220;
    this.padOscB.frequency.value = 220;
    this.padOscB.detune.value = 7;

    const padSub = ctx.createGain();
    padSub.gain.value = 0.085;
    this.padOscA.connect(padSub);
    this.padOscB.connect(padSub);
    padSub.connect(this.padFilter);

    this.padLfo = ctx.createOscillator();
    this.padLfo.frequency.value = 0.18;
    this.padLfoGain = ctx.createGain();
    this.padLfoGain.gain.value = 190;
    this.padLfo.connect(this.padLfoGain);
    this.padLfoGain.connect(this.padFilter.frequency);

    // Subtle tension bass drone (only audible during chase!)
    this.tensionDrone = ctx.createOscillator();
    this.tensionDrone.type = 'sawtooth';
    this.tensionDrone.frequency.value = 55;
    const tLp = ctx.createBiquadFilter();
    tLp.type = 'lowpass';
    tLp.frequency.value = 260;
    const tGain = ctx.createGain();
    tGain.gain.value = 0.09;
    this.tensionDrone.connect(tLp);
    tLp.connect(tGain);
    tGain.connect(this.tensionBus);

    this.padOscA.start();
    this.padOscB.start();
    this.padLfo.start();
    this.tensionDrone.start();

    this.startScheduler();
  }

  startScheduler() {
    if (this.running || !this.ctx) return;
    this.running = true;
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.timerId = setInterval(() => this.tick(), SCHEDULE_INTERVAL_MS);
  }

  stopScheduler() {
    this.running = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  setTrack(trackId) {
    this.trackId = trackId;
    if (trackId !== 'off') {
      this.pendingTheme = resolveChapterTheme(this.mood, trackId);
    }
    this.applyCrossfades();
  }

  setQuality(quality) {
    this.quality = quality;
    if (this.delayGain && this.ctx) {
      this.delayGain.gain.setTargetAtTime(quality === 'low' ? 0 : 0.22, this.ctx.currentTime, 0.15);
    }
  }

  updateContext({
    mood,
    speed,
    timeScale = 1.0,
    gameState,
    chaserAlertTimer,
    activeBoardTimer,
    jetpackTimer,
    gameOnlyAudio,
  }) {
    if (mood && mood !== this.mood) {
      this.mood = mood;
      const nextTheme = resolveChapterTheme(mood, this.trackId);
      if (nextTheme.id !== this.activeTheme.id) {
        this.pendingTheme = nextTheme;
      }
    }
    if (Number.isFinite(speed)) this.speed = speed;
    if (Number.isFinite(timeScale)) this.timeScale = Math.max(0.42, Math.min(1.15, timeScale));
    this.layerParams = resolveAudioLayer({
      gameState,
      chaserAlertTimer,
      activeBoardTimer,
      jetpackTimer,
      gameOnlyAudio,
    });
    this.applyCrossfades();
  }

  applyCrossfades() {
    if (!this.ctx || !this.layerGain) return;
    const t = this.ctx.currentTime;
    const off = this.trackId === 'off';
    const lp = this.layerParams;
    const tau = lp.layer === 'chase' ? 0.22 : 0.36; // ~0.5s smooth automation

    this.layerGain.gain.setTargetAtTime(off ? 0 : lp.musicGain, t, tau);
    const filterDip = this.timeScale < 0.9 ? 0.52 + 0.48 * this.timeScale : 1.0;
    this.masterFilter.frequency.setTargetAtTime(lp.musicFilterHz * filterDip, t, tau);
    this.padBus.gain.setTargetAtTime(lp.padGain, t, tau);
    this.bassBus.gain.setTargetAtTime(lp.bassGain, t, tau);
    this.drumBus.gain.setTargetAtTime(lp.drumGain, t, tau);
    this.arpBus.gain.setTargetAtTime(lp.arpGain, t, tau);
    this.tensionBus.gain.setTargetAtTime(lp.tensionGain, t, 0.25);
    this.glitchBus.gain.setTargetAtTime(lp.glitchGain, t, 0.18);
  }

  tick() {
    if (!this.ctx || this.ctx.state !== 'running' || this.trackId === 'off') return;
    const bpm = computeTempoForSpeed(this.activeTheme.baseBpm, this.speed) * this.timeScale;
    const stepDur = 60 / bpm / 2; // 8th-note grid
    const res = computeLookaheadSteps(
      this.nextStepTime,
      this.ctx.currentTime,
      LOOKAHEAD_SEC,
      stepDur,
      this.stepIndex,
      16
    );
    this.nextStepTime = res.nextStepTime;
    this.stepIndex = res.nextStepIndex;

    for (const evt of res.scheduled) {
      if (evt.step === 0) {
        if (this.pendingTheme) {
          this.activeTheme = this.pendingTheme;
          this.pendingTheme = null;
        }
        this.barIndex = (this.barIndex + 1) % 4;
      }
      this.scheduleStep(evt.step, evt.time, stepDur);
    }
  }

  scheduleTone(dest, freq, endFreq, time, dur, type, vol, filterHz = 0) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freq), time);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), time + dur);
    }
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + Math.min(0.012, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    if (filterHz > 0) {
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = filterHz;
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  scheduleNoiseHit(dest, time, dur, filterType, freq, vol, q = 1.8) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.value = freq;
    flt.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(dest);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  scheduleStep(step, time, stepDur) {
    const th = this.activeTheme;
    const lp = this.layerParams;
    const isChase = lp.layer === 'chase';
    const isLow = this.quality === 'low';
    const speedRatio = Math.max(0, Math.min(1, (this.speed - 15) / 14));
    const density = computeDrumDensity(speedRatio, isChase);

    // Update warm ambient pad chord smoothly on each beat-4 change
    if (step % 4 === 0 && this.padOscA && this.padOscB) {
      const chord = th.pads[Math.floor(step / 4) % th.pads.length];
      this.padOscA.frequency.setTargetAtTime(chord[0], time, 0.14);
      if (!isLow) this.padOscB.frequency.setTargetAtTime(chord[1], time, 0.14);
      if (this.tensionDrone) {
        this.tensionDrone.frequency.setTargetAtTime(chord[0] * 0.5, time, 0.16);
      }
    }

    // Bassline (switches seamlessly to urgent minor pattern during chase!)
    if (lp.bassGain > 0.05) {
      const bassArr = isChase ? th.chaseBass : th.bass;
      const bf = bassArr[step];
      if (bf > 0) {
        this.scheduleTone(
          this.bassBus,
          bf,
          bf * 0.992,
          time,
          stepDur * (isChase ? 0.85 : 1.4),
          isChase ? 'sawtooth' : 'triangle',
          isChase ? 0.14 : 0.19,
          isChase ? 420 : 520
        );
      }
    }

    // Neon arpeggio / melody (softened by lowpass for silky SHUTO tone)
    if (lp.arpGain > 0.05) {
      const sparse = lp.layer === 'menu' || lp.layer === 'photo';
      const af = th.arp[step];
      if (af > 0 && (!sparse || step % 4 === 0)) {
        this.scheduleTone(
          this.arpBus,
          af,
          0,
          time,
          stepDur * (sparse ? 1.8 : 0.78),
          isLow ? 'triangle' : 'square',
          sparse ? 0.032 : 0.044,
          sparse ? 950 : 1900
        );
      }
      if (!sparse && !isLow) {
        const lf = th.lead[step];
        if (lf > 0) {
          this.scheduleTone(this.arpBus, lf, 0, time, stepDur * 1.45, 'triangle', 0.068, 2200);
        }
      }
    }

    // Hoverboard glitch/shimmer layer (active ONLY while riding Hoverboard!)
    if (lp.glitchGain > 0.05 && !isLow && step % 2 === 0) {
      const gf = th.arp[step] * 2;
      if (gf > 0) {
        this.scheduleTone(this.glitchBus, gf, gf * 1.03, time, stepDur * 0.35, 'sawtooth', 0.024, 3400);
      }
    }

    // Zero-hiss tight synthesized drum kit
    if (lp.drumGain > 0.05) {
      if (th.kickSteps.includes(step) || (isChase && step % 2 === 0 && step % 4 !== 2)) {
        this.scheduleTone(this.drumBus, 152, 42, time, 0.14, 'sine', 0.25);
      }
      if (th.snareSteps.includes(step) && density >= 0.5) {
        this.scheduleNoiseHit(this.drumBus, time, 0.068, 'bandpass', 1900, 0.046, 2.1);
        this.scheduleTone(this.drumBus, 210, 120, time, 0.06, 'triangle', 0.055);
      }
      const hats = isChase ? th.chaseHatSteps : th.hatSteps;
      if (hats.includes(step) && (!isLow || step % 4 === 2)) {
        this.scheduleNoiseHit(this.drumBus, time, 0.02, 'highpass', 9200, isChase ? 0.032 : 0.024, 1.4);
      }
    }
  }

  playVictoryJingle() {
    if (!this.ctx || this.trackId === 'off') return;
    const t = this.ctx.currentTime + 0.02;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.scheduleTone(this.arpBus, n, 0, t + idx * 0.11, 0.34, 'triangle', 0.085, 3200);
    });
  }
}
