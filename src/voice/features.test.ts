import { describe, expect, it } from 'vitest';
import { extractFeatures, type VoiceFeatures } from './features';

const SR = 16000;

/** Deterministic pseudo-random normal numbers, so tests never flake. */
function rng(seed: number) {
  let s = seed;
  const u = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
}

interface Synth {
  seconds?: number;
  f0?: (t: number) => number;
  jitter?: number; // fraction, e.g. 0.02 = 2 %
  shimmer?: number;
  noise?: number; // white noise level relative to voice peak
  /** 0–1 loudness over time; 0 means silence. */
  envelope?: (t: number) => number;
  seed?: number;
}

/**
 * A crude but voice-like signal: glottal pulses exciting two damped resonances
 * (formants near 650 and 1100 Hz), with controllable jitter, shimmer and noise.
 */
function synthVoice({ seconds = 12, f0 = () => 130, jitter = 0, shimmer = 0, noise = 0, envelope = () => 1, seed = 7 }: Synth) {
  const n = Math.round(seconds * SR);
  const x = new Float32Array(n);
  const randn = rng(seed);
  let t = 0.02;
  while (t < seconds) {
    const period = (1 / f0(t)) * (1 + jitter * randn());
    const amp = envelope(t) * (1 + shimmer * randn());
    const start = Math.round(t * SR);
    if (amp > 0) {
      for (let i = 0; i < Math.round(0.012 * SR) && start + i < n; i++) {
        const tt = i / SR;
        x[start + i] += amp * (Math.exp(-tt / 0.0025) * Math.sin(2 * Math.PI * 650 * tt) +
          0.6 * Math.exp(-tt / 0.0018) * Math.sin(2 * Math.PI * 1100 * tt));
      }
    }
    t += Math.max(period, 1 / 600);
  }
  const nz = rng(seed + 1);
  for (let i = 0; i < n; i++) x[i] = 0.3 * x[i] + noise * 0.3 * nz() * 0.3 + 1e-4 * nz();
  return x;
}

/** Four "syllables" a second, 180 ms of voice then 70 ms quieter, like running speech. */
const syllables = (rate = 4) => (t: number) => {
  const phase = (t * rate) % 1;
  return phase < 0.72 ? Math.sin((Math.PI * phase) / 0.72) ** 0.6 : 0.05;
};

const feats = (x: Float32Array): VoiceFeatures => {
  const r = extractFeatures(x, SR);
  if (!r.features) throw new Error(r.problem);
  return r.features;
};

describe('extractFeatures', () => {
  it('refuses silence and too-short clips with a plain reason', () => {
    expect(extractFeatures(new Float32Array(SR * 5), SR).problem).toMatch(/silent/);
    expect(extractFeatures(new Float32Array(SR / 2), SR).problem).toMatch(/too short/);
  });

  it('finds the pitch of a steady voice', () => {
    const f = feats(synthVoice({ envelope: syllables() }));
    expect(f.meanPitch).toBeGreaterThan(120);
    expect(f.meanPitch).toBeLessThan(140);
  });

  it('counts syllables per second', () => {
    const f = feats(synthVoice({ envelope: syllables(4) }));
    expect(f.speechRate).toBeGreaterThan(3.2);
    expect(f.speechRate).toBeLessThan(4.8);
  });

  it('reports a slower speaker as slower', () => {
    const fast = feats(synthVoice({ envelope: syllables(4.5) }));
    const slow = feats(synthVoice({ envelope: syllables(2.5) }));
    expect(slow.speechRate).toBeLessThan(fast.speechRate - 1);
  });

  it('measures pauses as a share of the speaking time', () => {
    // 1.5 s of speech, 1.5 s of silence, repeated
    const f = feats(synthVoice({ envelope: (t) => ((t % 3) < 1.5 ? syllables()(t) : 0) }));
    expect(f.pauseRatio).toBeGreaterThan(0.35);
    expect(f.pauseRatio).toBeLessThan(0.6);
    const continuous = feats(synthVoice({ envelope: syllables() }));
    expect(continuous.pauseRatio).toBeLessThan(0.1);
  });

  it('sees a flat voice as having less pitch variation than a lively one', () => {
    const flat = feats(synthVoice({ envelope: syllables() }));
    const lively = feats(synthVoice({ envelope: syllables(), f0: (t) => 130 * 2 ** ((3 * Math.sin(2 * Math.PI * 0.7 * t)) / 12) }));
    expect(lively.pitchVar).toBeGreaterThan(flat.pitchVar + 1);
  });

  it('measures more jitter when cycle lengths vary more', () => {
    const steady = feats(synthVoice({ envelope: syllables(), jitter: 0.002 }));
    const shaky = feats(synthVoice({ envelope: syllables(), jitter: 0.03 }));
    expect(shaky.jitter).toBeGreaterThan(steady.jitter * 2);
  });

  it('measures more shimmer when cycle amplitudes vary more', () => {
    const steady = feats(synthVoice({ envelope: () => 1, shimmer: 0.01 }));
    const rough = feats(synthVoice({ envelope: () => 1, shimmer: 0.15 }));
    expect(rough.shimmer).toBeGreaterThan(steady.shimmer * 2);
  });

  it('gives a breathier, noisier voice a lower harmonics-to-noise ratio', () => {
    const clear = feats(synthVoice({ envelope: syllables() }));
    const breathy = feats(synthVoice({ envelope: syllables(), noise: 0.3 }));
    expect(breathy.hnr).toBeLessThan(clear.hnr - 3);
  });

  it('reports a quieter recording as quieter', () => {
    const loud = feats(synthVoice({ envelope: syllables() }));
    const quiet = feats(synthVoice({ envelope: (t) => 0.3 * syllables()(t) }));
    expect(quiet.loudness).toBeLessThan(loud.loudness - 6);
  });
});

describe('extractFeatures on a buried voice', () => {
  it('refuses instead of guessing when noise drowns the voice', () => {
    expect(extractFeatures(synthVoice({ envelope: syllables(), noise: 3 }), SR).problem).toMatch(/voiced speech|no speech/i);
  });
});

describe('resampling', () => {
  it('gives the same pitch from a 48 kHz recording', async () => {
    const { resample } = await import('./features');
    const x16 = synthVoice({ envelope: syllables() });
    // upsample by repetition to fake a 48 kHz capture of the same sound
    const x48 = new Float32Array(x16.length * 3);
    for (let i = 0; i < x48.length; i++) x48[i] = x16[Math.floor(i / 3)];
    expect(resample(x48, 48000).length).toBe(x16.length);
    const f = extractFeatures(x48, 48000).features!;
    expect(f.meanPitch).toBeGreaterThan(120);
    expect(f.meanPitch).toBeLessThan(140);
  });
});
