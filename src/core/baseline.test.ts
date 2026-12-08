import { describe, expect, it } from 'vitest';
import { compare, compareReading, DAY, ewma, mad, median, referenceReadings, robustBaseline } from './baseline';
import type { Reading } from './types';

const T0 = Date.UTC(2026, 10, 1);
const reading = (day: number, metrics: Record<string, number>, track: Reading['track'] = 'voice'): Reading => ({
  id: `r${day}`, track, at: T0 + day * DAY, metrics,
});

describe('robust statistics', () => {
  it('median handles odd and even lengths', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('MAD ignores one wild value that would inflate a standard deviation', () => {
    expect(mad([10, 10, 11, 9, 10, 10, 200])).toBeCloseTo(0, 5);
  });
});

describe('robustBaseline', () => {
  it('waits for enough readings before trusting a baseline', () => {
    expect(robustBaseline('speechRate', [4, 4.1, 3.9, 4])).toBeUndefined();
    expect(robustBaseline('speechRate', [4, 4.1, 3.9, 4, 4.2])?.centre).toBeCloseTo(4, 5);
  });

  it('never assumes a spread smaller than the metric floor', () => {
    const b = robustBaseline('speechRate', [4, 4, 4, 4, 4, 4]);
    expect(b?.spread).toBe(0.25);
  });
});

describe('compare', () => {
  const base = { metric: 'speechRate', n: 10, centre: 4, spread: 0.25 };

  it('signs z so that positive is worse, for metrics where lower is worse', () => {
    const c = compare('speechRate', 3.4, base);
    expect(c.z).toBeCloseTo(2.4, 5);
    expect(c.level).toBe('flag');
  });

  it('treats a change in the harmless direction as normal', () => {
    expect(compare('speechRate', 4.6, base).level).toBe('normal');
  });

  it('marks a moderate change as watch', () => {
    expect(compare('speechRate', 3.7, base).level).toBe('watch');
  });

  it('reports learning when there is no baseline yet', () => {
    expect(compare('speechRate', 3, undefined).level).toBe('learning');
  });
});

describe('referenceReadings', () => {
  it('leaves the most recent week out of the baseline', () => {
    const history = Array.from({ length: 30 }, (_, d) => reading(d, { speechRate: 4 }));
    const ref = referenceReadings(history, 'voice', T0 + 30 * DAY);
    expect(ref.every((r) => r.at <= T0 + 23 * DAY)).toBe(true);
    expect(ref.length).toBeGreaterThanOrEqual(5);
  });

  it('falls back to older readings when history is short', () => {
    const history = Array.from({ length: 9 }, (_, d) => reading(d, { speechRate: 4 }));
    const ref = referenceReadings(history, 'voice', T0 + 9 * DAY);
    expect(ref.map((r) => r.id)).toEqual(['r0', 'r1', 'r2', 'r3', 'r4', 'r5']);
  });

  it('only uses readings from the same track', () => {
    const history = [...Array.from({ length: 10 }, (_, d) => reading(d, { pspi: 1 }, 'pain'))];
    expect(referenceReadings(history, 'voice', T0 + 20 * DAY)).toHaveLength(0);
  });
});

describe('compareReading', () => {
  it('flags a slow decline that a population threshold would miss', () => {
    const history = Array.from({ length: 21 }, (_, d) => reading(d, { speechRate: 4.4 + (d % 3) * 0.05 }));
    const today = reading(28, { speechRate: 3.7 });
    const [c] = compareReading(today, history);
    expect(c.level).toBe('flag');
  });
});

describe('ewma', () => {
  it('smooths towards new values', () => {
    expect(ewma([0, 10], 0.5)).toEqual([0, 5]);
  });
});
