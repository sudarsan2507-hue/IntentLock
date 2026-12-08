import { YIN } from 'pitchfinder';

/**
 * Turns a voice note into numbers that are known to shift with fatigue, low mood,
 * dehydration, breathlessness and early neurological change. None of them is a
 * diagnosis on its own; what matters is how each one moves against the person's
 * own baseline over days and weeks.
 *
 * jitter and shimmer follow Praat's "local" definitions, measured from glottal
 * cycles found by peak picking inside voiced stretches. They are approximations
 * of a lab measurement taken on a phone microphone, so read them as trends.
 */

export interface VoiceFeatures {
  /** Syllable-like intensity peaks per second of the speaking span. */
  speechRate: number;
  /** Share of the speaking span spent in pauses of 100 ms or longer, 0–1. */
  pauseRatio: number;
  /** Spread of pitch in semitones. Lower means a flatter voice. */
  pitchVar: number;
  /** Cycle-to-cycle period variation, %. */
  jitter: number;
  /** Cycle-to-cycle amplitude variation, %. */
  shimmer: number;
  /** Harmonics-to-noise ratio, dB. Lower means a breathier or hoarser voice. */
  hnr: number;
  /** Median level of speech, dB relative to full scale. */
  loudness: number;
  meanPitch: number;
  voicedSeconds: number;
  speechSeconds: number;
}

export interface FeatureResult {
  features?: VoiceFeatures;
  /** Why no features were produced, in plain words. */
  problem?: string;
}

const FRAME = 0.04;
const HOP = 0.01;
const F0_MIN = 65;
const F0_MAX = 450;

const percentile = (xs: number[], p: number) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))))];
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const std = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};

/** Mixes down to mono. */
export function toMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0];
  const out = new Float32Array(channels[0].length);
  for (const ch of channels) for (let i = 0; i < out.length; i++) out[i] += ch[i] / channels.length;
  return out;
}

/** Normalised autocorrelation at lags near one period; returns the best value, 0–1. */
function periodicity(x: Float32Array, start: number, len: number, period: number): number {
  let best = 0;
  const lo = Math.max(1, Math.floor(period * 0.85));
  const hi = Math.ceil(period * 1.15);
  for (let lag = lo; lag <= hi; lag++) {
    let num = 0, e1 = 0, e2 = 0;
    const n = len - lag;
    for (let i = 0; i < n; i++) {
      const a = x[start + i], b = x[start + i + lag];
      num += a * b; e1 += a * a; e2 += b * b;
    }
    const r = num / Math.sqrt(e1 * e2 + 1e-12);
    if (r > best) best = r;
  }
  return best;
}

/** Analysis rate. Speech features need nothing above 8 kHz, and pitch tracking is far cheaper here. */
export const ANALYSIS_RATE = 16000;

/** Downsamples to 16 kHz with a box low-pass filter, which is enough for these features. */
export function resample(x: Float32Array, from: number, to = ANALYSIS_RATE): Float32Array {
  if (from === to) return x;
  const ratio = from / to;
  const width = Math.max(1, Math.round(ratio));
  const out = new Float32Array(Math.floor(x.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const c = Math.floor(i * ratio);
    let s = 0, n = 0;
    for (let k = c - (width >> 1); k <= c + (width >> 1); k++) if (k >= 0 && k < x.length) { s += x[k]; n++; }
    out[i] = s / n;
  }
  return out;
}

export function extractFeatures(input: Float32Array, inputRate: number): FeatureResult {
  const samples = resample(input, inputRate);
  const sampleRate = inputRate === ANALYSIS_RATE ? inputRate : ANALYSIS_RATE;
  const frameLen = Math.round(FRAME * sampleRate);
  const hop = Math.round(HOP * sampleRate);
  const nFrames = Math.floor((samples.length - frameLen) / hop) + 1;
  if (nFrames < 100) return { problem: 'The recording is too short. Please record for about 30 seconds.' };

  // 1. Loudness per frame, and which frames contain speech.
  const db = new Float64Array(nFrames);
  for (let f = 0; f < nFrames; f++) {
    let e = 0;
    const s = f * hop;
    for (let i = 0; i < frameLen; i++) e += samples[s + i] ** 2;
    db[f] = 10 * Math.log10(e / frameLen + 1e-12);
  }
  const dbs = Array.from(db);
  const floor = percentile(dbs, 10);
  const peak = percentile(dbs, 99);
  if (peak < -60) return { problem: 'The recording is silent. Check the microphone and speak a little louder.' };
  // Speech sits well above the noise floor. When there is no quiet part at all (a steady
  // "aaah", or a noisy room), fall back to "close to the loudest level".
  const thresh = Math.min(Math.max(floor + 9, peak - 32), peak - 6);
  let speech = dbs.map((d) => d > thresh);

  // Close gaps shorter than 100 ms: those are between sounds of one word, not pauses.
  const minGap = Math.round(0.1 / HOP);
  for (let f = 0; f < nFrames; ) {
    if (speech[f]) { f++; continue; }
    let g = f;
    while (g < nFrames && !speech[g]) g++;
    if (f > 0 && g < nFrames && g - f < minGap) for (let k = f; k < g; k++) speech[k] = true;
    f = g;
  }
  const first = speech.indexOf(true);
  const last = speech.lastIndexOf(true);
  if (first < 0) return { problem: 'No speech was found. Please speak closer to the phone.' };
  const span = last - first + 1;
  speech = speech.map((v, i) => v && i >= first && i <= last);
  const speechFrames = speech.filter(Boolean).length;
  const pauseRatio = 1 - speechFrames / span;

  // 2. Pitch on speech frames.
  const yin = YIN({ sampleRate, threshold: 0.12 });
  const pitch = new Float64Array(nFrames);
  for (let f = 0; f < nFrames; f++) {
    if (!speech[f]) continue;
    const p = yin(samples.subarray(f * hop, f * hop + frameLen));
    if (p && p >= F0_MIN && p <= F0_MAX) pitch[f] = p;
  }
  let voiced = Array.from(pitch).map((p, f) => ({ p, f })).filter((v) => v.p > 0);
  if (voiced.length < 30) return { problem: 'Too little voiced speech. Please talk for the whole 30 seconds.' };

  // Drop octave jumps: anything more than 10 semitones from the median pitch.
  const medP = percentile(voiced.map((v) => v.p), 50);
  voiced = voiced.filter((v) => Math.abs(12 * Math.log2(v.p / medP)) <= 10);
  const voicedSet = new Map(voiced.map((v) => [v.f, v.p]));
  const semis = voiced.map((v) => 12 * Math.log2(v.p / medP));
  const pitchVar = std(semis);

  // 3. Glottal cycles by peak picking inside voiced runs, for jitter and shimmer.
  const periods: number[] = [];
  const amps: number[] = [];
  const jit: number[] = [];
  const shim: number[] = [];
  let f = 0;
  while (f < nFrames) {
    if (!voicedSet.has(f)) { f++; continue; }
    let g = f;
    while (g < nFrames && voicedSet.has(g)) g++;
    if (g - f >= 4) {
      const startS = f * hop;
      const endS = Math.min(samples.length - 1, (g - 1) * hop + frameLen);
      const T0 = sampleRate / voicedSet.get(f)!;
      let idx = startS;
      let best = 0;
      for (let i = startS; i < startS + T0 && i < endS; i++) if (Math.abs(samples[i]) > best) { best = Math.abs(samples[i]); idx = i; }
      const runPeriods: number[] = [];
      const runAmps: number[] = [Math.abs(samples[idx])];
      while (true) {
        const fr = Math.min(nFrames - 1, Math.floor(idx / hop));
        const T = sampleRate / (voicedSet.get(fr) ?? voicedSet.get(f)!);
        const lo = Math.round(idx + 0.8 * T);
        const hi = Math.round(idx + 1.25 * T);
        if (hi >= endS) break;
        let nIdx = lo;
        let nBest = -1;
        for (let i = lo; i <= hi; i++) if (Math.abs(samples[i]) > nBest) { nBest = Math.abs(samples[i]); nIdx = i; }
        runPeriods.push(nIdx - idx);
        runAmps.push(nBest);
        idx = nIdx;
      }
      for (let i = 1; i < runPeriods.length; i++) jit.push(Math.abs(runPeriods[i] - runPeriods[i - 1]));
      for (let i = 1; i < runAmps.length; i++) shim.push(Math.abs(runAmps[i] - runAmps[i - 1]));
      periods.push(...runPeriods);
      amps.push(...runAmps);
    }
    f = g;
  }
  if (periods.length < 20) return { problem: 'The voice was too unsteady to measure. Please try again in a quiet room.' };
  const jitter = (100 * mean(jit)) / mean(periods);
  const shimmer = (100 * mean(shim)) / mean(amps);

  // 4. Harmonics-to-noise ratio from the autocorrelation peak at one period.
  const hnrs: number[] = [];
  voiced.forEach((v, i) => {
    if (i % 3) return; // every third voiced frame is plenty
    const start = v.f * hop;
    const len = Math.min(frameLen, samples.length - start - Math.ceil((sampleRate / v.p) * 1.2));
    if (len < frameLen / 2) return;
    const r = Math.min(0.999, Math.max(0.001, periodicity(samples, start, len, sampleRate / v.p)));
    hnrs.push(10 * Math.log10(r / (1 - r)));
  });
  const hnr = percentile(hnrs, 50);

  // 5. Speech rate: peaks in the smoothed loudness contour that sit on voiced speech.
  const smooth = dbs.map((_, i) => {
    let s = 0, n = 0;
    for (let k = i - 3; k <= i + 3; k++) if (k >= 0 && k < nFrames) { s += dbs[k]; n++; }
    return s / n;
  });
  const minDist = Math.round(0.1 / HOP);
  let peaks = 0;
  let lastPeak = -minDist;
  for (let i = first + 1; i < last; i++) {
    if (!speech[i] || !(smooth[i] > smooth[i - 1] && smooth[i] >= smooth[i + 1])) continue;
    // prominence: must rise at least 2 dB above the lowest point on either side within 150 ms
    let leftMin = smooth[i], rightMin = smooth[i];
    for (let k = 1; k <= 15; k++) {
      if (i - k >= 0) leftMin = Math.min(leftMin, smooth[i - k]);
      if (i + k < nFrames) rightMin = Math.min(rightMin, smooth[i + k]);
    }
    const prominent = smooth[i] - Math.max(leftMin, rightMin) >= 2;
    const nearVoiced = [-2, -1, 0, 1, 2].some((d) => voicedSet.has(i + d));
    if (prominent && nearVoiced && i - lastPeak >= minDist) {
      peaks++;
      lastPeak = i;
    }
  }
  const spanSeconds = span * HOP;
  const speechRate = peaks / spanSeconds;

  const loudness = percentile(dbs.filter((_, i) => speech[i]), 50);

  return {
    features: {
      speechRate, pauseRatio, pitchVar, jitter, shimmer, hnr, loudness,
      meanPitch: mean(voiced.map((v) => v.p)),
      voicedSeconds: voiced.length * HOP,
      speechSeconds: speechFrames * HOP,
    },
  };
}

/** The metrics that go into the baseline. The rest are for quality checks. */
export const voiceMetrics = (v: VoiceFeatures) => ({
  speechRate: v.speechRate,
  pauseRatio: v.pauseRatio,
  pitchVar: v.pitchVar,
  jitter: v.jitter,
  shimmer: v.shimmer,
  hnr: v.hnr,
  loudness: v.loudness,
});
