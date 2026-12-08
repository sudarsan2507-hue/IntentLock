import { metricById } from './metrics';
import type { Reading, Track } from './types';

/**
 * The idea behind the whole app: compare a person with their own normal,
 * not with a population average. A 75-year-old's slow speech is only worrying
 * if it is slower than *their* speech usually is.
 */

export const DAY = 24 * 60 * 60 * 1000;
/** Readings needed before a baseline is trusted. Until then the app is "learning". */
export const MIN_BASELINE = 5;
/** The most recent days are left out of the baseline, so a slow decline cannot hide in it. */
export const RECENT_DAYS = 7;
export const BASELINE_DAYS = 35;

export interface Baseline {
  metric: string;
  n: number;
  centre: number;
  spread: number;
}

export type Level = 'learning' | 'normal' | 'watch' | 'flag';

export interface Comparison {
  metric: string;
  value: number;
  baseline?: Baseline;
  /** Distance from the person's normal in spreads, signed so that positive is always worse. */
  z?: number;
  level: Level;
}

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Median absolute deviation, scaled to match a standard deviation for normal data. */
export const mad = (xs: number[]) => {
  const m = median(xs);
  return 1.4826 * median(xs.map((x) => Math.abs(x - m)));
};

/**
 * Median and MAD rather than mean and SD: one bad day (a cold, a noisy room)
 * should not move the person's normal.
 */
export function robustBaseline(metric: string, values: number[]): Baseline | undefined {
  const xs = values.filter(Number.isFinite);
  if (xs.length < MIN_BASELINE) return undefined;
  const def = metricById[metric];
  const centre = median(xs);
  const spread = Math.max(mad(xs), def?.floor ?? 1e-6, 1e-6);
  return { metric, n: xs.length, centre, spread };
}

/**
 * Which readings form the baseline for a reading taken at `at`:
 * those from 7 to 35 days earlier. When there is not yet that much history,
 * fall back to every earlier reading except the last three, so the newest
 * readings are never compared with themselves.
 */
export function referenceReadings(history: Reading[], track: Track, at: number): Reading[] {
  const earlier = history.filter((r) => r.track === track && r.at < at).sort((a, b) => a.at - b.at);
  const windowed = earlier.filter((r) => r.at <= at - RECENT_DAYS * DAY && r.at > at - BASELINE_DAYS * DAY);
  if (windowed.length >= MIN_BASELINE) return windowed;
  return earlier.slice(0, Math.max(0, earlier.length - 3));
}

export function levelFor(z: number): Level {
  if (z >= 2) return 'flag';
  if (z >= 1) return 'watch';
  return 'normal';
}

export function compare(metric: string, value: number, baseline?: Baseline): Comparison {
  if (!baseline || !Number.isFinite(value)) return { metric, value, baseline, level: 'learning' };
  const def = metricById[metric];
  const sign = def?.worse === 'down' ? -1 : 1;
  const z = (sign * (value - baseline.centre)) / baseline.spread;
  return { metric, value, baseline, z, level: levelFor(z) };
}

/** Compares every metric of one reading with the person's own history. */
export function compareReading(reading: Reading, history: Reading[]): Comparison[] {
  const ref = referenceReadings(history, reading.track, reading.at);
  return Object.entries(reading.metrics).map(([metric, value]) => {
    const base = robustBaseline(metric, ref.map((r) => r.metrics[metric]).filter((v) => v !== undefined));
    return compare(metric, value, base);
  });
}

/** Exponentially weighted moving average, for drawing a smooth trend line. */
export function ewma(values: number[], alpha = 0.3): number[] {
  const out: number[] = [];
  values.forEach((v, i) => out.push(i === 0 ? v : alpha * v + (1 - alpha) * out[i - 1]));
  return out;
}
