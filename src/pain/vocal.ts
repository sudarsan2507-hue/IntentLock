import { YIN } from 'pitchfinder';
import { ANALYSIS_RATE, resample } from '../voice/features';

/**
 * Vocal signs of distress: moaning, groaning and crying. No words are recognised.
 * Speech is chopped into syllables about four times a second, so its loudness
 * jumps up and down; a moan is a long, steady voiced sound. A cry is a long voiced
 * sound pitched high. Each voiced stretch of half a second or more is sorted by
 * those two traits.
 */
export interface VocalResult {
  /** 0–1: share of the listening time spent moaning or crying, where 30% or more counts as 1. */
  index: number;
  moanSeconds: number;
  crySeconds: number;
  seconds: number;
}

const HOP = 0.01;
const FRAME = 0.04;
const MIN_RUN = 0.5;
const CRY_PITCH = 350;
/** Loudness wobble, in dB, below which a voiced stretch counts as steady. */
const STEADY_DB = 3.5;

export function vocalDistress(input: Float32Array, inputRate: number): VocalResult {
  const x = resample(input, inputRate);
  const sr = inputRate === ANALYSIS_RATE ? inputRate : ANALYSIS_RATE;
  const frameLen = Math.round(FRAME * sr);
  const hop = Math.round(HOP * sr);
  const n = Math.max(0, Math.floor((x.length - frameLen) / hop) + 1);
  const seconds = x.length / sr;
  if (n < 50) return { index: 0, moanSeconds: 0, crySeconds: 0, seconds };

  const db: number[] = [];
  for (let f = 0; f < n; f++) {
    let e = 0;
    for (let i = 0; i < frameLen; i++) e += x[f * hop + i] ** 2;
    db.push(10 * Math.log10(e / frameLen + 1e-12));
  }
  const floor = [...db].sort((a, b) => a - b)[Math.floor(0.1 * n)];
  const yin = YIN({ sampleRate: sr, threshold: 0.15 });
  const pitch = db.map((d, f) => {
    if (d < floor + 10 || d < -55) return 0;
    const p = yin(x.subarray(f * hop, f * hop + frameLen));
    return p && p >= 70 && p <= 900 ? p : 0;
  });

  let moan = 0;
  let cry = 0;
  for (let f = 0; f < n; ) {
    if (!pitch[f]) { f++; continue; }
    let g = f;
    // allow single-frame dropouts inside one sound
    while (g < n && (pitch[g] || (g + 1 < n && pitch[g + 1]))) g++;
    const len = (g - f) * HOP;
    if (len >= MIN_RUN) {
      const runDb = db.slice(f, g);
      const m = runDb.reduce((a, b) => a + b, 0) / runDb.length;
      const wobble = Math.sqrt(runDb.reduce((a, b) => a + (b - m) ** 2, 0) / runDb.length);
      const voiced = pitch.slice(f, g).filter(Boolean);
      const meanPitch = voiced.reduce((a, b) => a + b, 0) / voiced.length;
      if (meanPitch >= CRY_PITCH) cry += len;
      else if (wobble < STEADY_DB) moan += len;
    }
    f = g;
  }
  const index = Math.min(1, (moan + cry) / Math.max(1, 0.3 * seconds));
  return { index, moanSeconds: moan, crySeconds: cry, seconds };
}
