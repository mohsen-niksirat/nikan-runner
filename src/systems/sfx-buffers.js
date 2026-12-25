/* =========================================================================
   NIKAN RUN — One-Time Pre-Rendered Procedural SFX AudioBuffers (OfflineAudioContext)
   Zero runtime buffer allocation on pickup/jump/slide; zero lingering white noise hiss!
   ========================================================================= */

async function renderOne(durationSec, sampleRate, buildFn) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC) return null;
  const frames = Math.max(256, Math.floor(sampleRate * durationSec));
  const ctx = new OAC(1, frames, sampleRate);
  buildFn(ctx, durationSec);
  try {
    return await ctx.startRendering();
  } catch {
    return null;
  }
}

function makeShortNoise(ctx, durSec) {
  const len = Math.max(64, Math.floor(ctx.sampleRate * durSec));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function envGain(ctx, peak, attack, dur) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, 0);
  g.gain.linearRampToValueAtTime(peak, Math.min(attack, dur * 0.35));
  g.gain.exponentialRampToValueAtTime(0.0001, dur);
  return g;
}

export async function buildProceduralSfxCache(sampleRate = 44100) {
  const cache = new Map();
  const entries = [
    [
      'coin',
      0.16,
      (ctx, d) => {
        const o1 = ctx.createOscillator();
        o1.type = 'sine';
        o1.frequency.setValueAtTime(698, 0);
        o1.frequency.exponentialRampToValueAtTime(880, 0.085);
        const g1 = envGain(ctx, 0.42, 0.006, 0.12);
        o1.connect(g1).connect(ctx.destination);
        o1.start(0);
        o1.stop(0.13);

        const o2 = ctx.createOscillator();
        o2.type = 'triangle';
        o2.frequency.setValueAtTime(1046.5, 0.035);
        const g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.0001, 0);
        g2.gain.setValueAtTime(0.0001, 0.035);
        g2.gain.linearRampToValueAtTime(0.24, 0.045);
        g2.gain.exponentialRampToValueAtTime(0.0001, d);
        o2.connect(g2).connect(ctx.destination);
        o2.start(0.035);
        o2.stop(d);
      },
    ],
    [
      'jump',
      0.18,
      (ctx, d) => {
        // Short tight upward air whoosh + soft pitch lift
        const ns = ctx.createBufferSource();
        ns.buffer = makeShortNoise(ctx, 0.14);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(420, 0);
        bp.frequency.exponentialRampToValueAtTime(1450, 0.12);
        bp.Q.value = 2.4;
        ns.connect(bp)
          .connect(envGain(ctx, 0.24, 0.015, 0.14))
          .connect(ctx.destination);
        ns.start(0);

        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(240, 0);
        o.frequency.exponentialRampToValueAtTime(520, 0.13);
        o.connect(envGain(ctx, 0.34, 0.01, d)).connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'land',
      0.12,
      (ctx, d) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(132, 0);
        o.frequency.exponentialRampToValueAtTime(48, d);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 220;
        o.connect(lp)
          .connect(envGain(ctx, 0.45, 0.005, d))
          .connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'slide',
      0.22,
      (ctx, d) => {
        // Tight cloth/asphalt brush — strictly bandpass swept downward, zero lingering hiss!
        const ns = ctx.createBufferSource();
        ns.buffer = makeShortNoise(ctx, d);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1450, 0);
        bp.frequency.exponentialRampToValueAtTime(420, d);
        bp.Q.value = 2.8;
        ns.connect(bp)
          .connect(envGain(ctx, 0.28, 0.02, d))
          .connect(ctx.destination);
        ns.start(0);

        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(240, 0);
        o.frequency.exponentialRampToValueAtTime(110, d * 0.85);
        o.connect(envGain(ctx, 0.16, 0.01, d * 0.85)).connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'lane',
      0.07,
      (ctx, d) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(340, 0);
        o.frequency.exponentialRampToValueAtTime(440, d);
        o.connect(envGain(ctx, 0.2, 0.005, d)).connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'powerup',
      0.34,
      (ctx) => {
        const notes = [440, 659.25, 880, 1174.66];
        notes.forEach((f, i) => {
          const t0 = i * 0.065;
          const o = ctx.createOscillator();
          o.type = i % 2 === 0 ? 'triangle' : 'sine';
          o.frequency.setValueAtTime(f, t0);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, 0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.28, t0 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
          o.connect(g).connect(ctx.destination);
          o.start(t0);
          o.stop(t0 + 0.16);
        });
      },
    ],
    [
      'boardBreak',
      0.3,
      (ctx, d) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(260, 0);
        o.frequency.exponentialRampToValueAtTime(64, d);
        o.connect(envGain(ctx, 0.5, 0.006, d)).connect(ctx.destination);
        o.start(0);
        o.stop(d);

        const ns = ctx.createBufferSource();
        ns.buffer = makeShortNoise(ctx, 0.16);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1800;
        bp.Q.value = 1.6;
        ns.connect(bp)
          .connect(envGain(ctx, 0.25, 0.004, 0.15))
          .connect(ctx.destination);
        ns.start(0);
      },
    ],
    [
      'crash',
      0.42,
      (ctx, d) => {
        const o1 = ctx.createOscillator();
        o1.type = 'triangle';
        o1.frequency.setValueAtTime(150, 0);
        o1.frequency.exponentialRampToValueAtTime(38, d);
        o1.connect(envGain(ctx, 0.56, 0.006, d)).connect(ctx.destination);
        o1.start(0);
        o1.stop(d);

        const o2 = ctx.createOscillator();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(88, 0);
        o2.frequency.exponentialRampToValueAtTime(32, d);
        o2.connect(envGain(ctx, 0.4, 0.006, d)).connect(ctx.destination);
        o2.start(0);
        o2.stop(d);
      },
    ],
    [
      'nearMiss',
      0.16,
      (ctx, d) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(520, 0);
        o.frequency.exponentialRampToValueAtTime(1020, d * 0.7);
        o.connect(envGain(ctx, 0.28, 0.01, d)).connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'stumble',
      0.24,
      (ctx, d) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(185, 0);
        o.frequency.exponentialRampToValueAtTime(78, d);
        o.connect(envGain(ctx, 0.45, 0.006, d)).connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'chaseAlert',
      0.32,
      (ctx) => {
        [587.33, 440].forEach((f, i) => {
          const t0 = i * 0.13;
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f, t0);
          o.frequency.exponentialRampToValueAtTime(f * 0.94, t0 + 0.12);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 1400;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, 0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.24, t0 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
          o.connect(lp).connect(g).connect(ctx.destination);
          o.start(t0);
          o.stop(t0 + 0.14);
        });
      },
    ],
    [
      'chaserStep',
      0.1,
      (ctx, d) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(118, 0);
        o.frequency.exponentialRampToValueAtTime(48, d);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 260;
        o.connect(lp)
          .connect(envGain(ctx, 0.48, 0.005, d))
          .connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'uiClick',
      0.055,
      (ctx, d) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(640, 0);
        o.frequency.exponentialRampToValueAtTime(780, d);
        o.connect(envGain(ctx, 0.16, 0.004, d)).connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'wheelTick',
      0.04,
      (ctx, d) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(880, 0);
        o.frequency.exponentialRampToValueAtTime(580, d);
        o.connect(envGain(ctx, 0.2, 0.003, d)).connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'electricZap',
      0.19,
      (ctx, d) => {
        // Tight crisp neon zap (no lingering white noise!)
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(220, 0);
        o.frequency.exponentialRampToValueAtTime(920, 0.05);
        o.frequency.exponentialRampToValueAtTime(120, d);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1100;
        bp.Q.value = 3.2;
        o.connect(bp)
          .connect(envGain(ctx, 0.36, 0.004, d))
          .connect(ctx.destination);
        o.start(0);
        o.stop(d);
      },
    ],
    [
      'deckCrumble',
      0.34,
      (ctx, d) => {
        const sub = ctx.createOscillator();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(160, 0);
        sub.frequency.exponentialRampToValueAtTime(42, d);
        sub.connect(envGain(ctx, 0.42, 0.006, d)).connect(ctx.destination);
        sub.start(0);
        sub.stop(d);
        [980, 740, 560].forEach((f, idx) => {
          const t0 = idx * 0.055;
          const shard = ctx.createOscillator();
          shard.type = 'sine';
          shard.frequency.setValueAtTime(f, t0);
          shard.frequency.exponentialRampToValueAtTime(f * 0.65, t0 + 0.09);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, 0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.16, t0 + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);
          shard.connect(g).connect(ctx.destination);
          shard.start(t0);
          shard.stop(t0 + 0.1);
        });
      },
    ],
    [
      'waveAccent',
      0.48,
      (ctx, d) => {
        [329.63, 493.88, 659.25].forEach((f, idx) => {
          const o = ctx.createOscillator();
          o.type = idx === 0 ? 'sine' : 'triangle';
          o.frequency.setValueAtTime(f * 0.96, 0);
          o.frequency.exponentialRampToValueAtTime(f * 1.04, d);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(600, 0);
          lp.frequency.exponentialRampToValueAtTime(2200, d * 0.55);
          o.connect(lp)
            .connect(envGain(ctx, 0.16, 0.06, d))
            .connect(ctx.destination);
          o.start(0);
          o.stop(d);
        });
      },
    ],
    [
      'heroSlowmo',
      0.38,
      (ctx, d) => {
        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(210, 0);
        sub.frequency.exponentialRampToValueAtTime(48, d);
        sub.connect(envGain(ctx, 0.48, 0.015, d)).connect(ctx.destination);
        sub.start(0);
        sub.stop(d);
      },
    ],
  ];

  await Promise.all(
    entries.map(async ([name, dur, fn]) => {
      const buf = await renderOne(dur, sampleRate, fn);
      if (buf) cache.set(name, buf);
    })
  );
  return cache;
}

/**
 * Generates a tiny seamless warm rumble loop buffer (low-passed <320Hz, zero airy hiss)
 * specifically for the Jetpack rocket flame.
 */
export function buildJetpackRumbleBuffer(ctx) {
  const len = Math.floor(ctx.sampleRate * 0.8);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  // Smooth brown-ish low-frequency noise with seamless wrap fade
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    d[i] = last * 3.2;
  }
  const fade = Math.floor(ctx.sampleRate * 0.05);
  for (let i = 0; i < fade; i++) {
    const w = i / fade;
    d[i] = d[i] * w + d[len - fade + i] * (1 - w);
  }
  return buf;
}
