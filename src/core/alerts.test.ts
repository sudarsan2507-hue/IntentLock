import { describe, expect, it } from 'vitest';
import { assess } from './alerts';
import { DAY } from './baseline';
import type { Reading } from './types';

const T0 = Date.UTC(2026, 10, 1, 9);
let n = 0;
const r = (day: number, track: Reading['track'], metrics: Record<string, number>): Reading => ({
  id: `r${n++}`, track, at: T0 + day * DAY, metrics,
});

/** Three weeks of steady readings on one track. */
const steady = (track: Reading['track'], metrics: Record<string, number>, days = 21) =>
  Array.from({ length: days }, (_, d) => r(d, track, metrics));

const NOW = T0 + 24 * DAY;

describe('assess', () => {
  it('says learning before any baseline exists', () => {
    expect(assess([r(0, 'voice', { speechRate: 4 })], undefined, T0 + DAY).level).toBe('learning');
  });

  it('is calm when everything matches the usual pattern', () => {
    const h = [...steady('voice', { speechRate: 4 }), r(22, 'voice', { speechRate: 4 })];
    expect(assess(h, undefined, NOW).level).toBe('ok');
  });

  it('only watches a single bad reading instead of raising an alert', () => {
    const h = [...steady('voice', { speechRate: 4 }), r(22, 'voice', { speechRate: 4 }), r(23, 'voice', { speechRate: 3 })];
    const a = assess(h, undefined, NOW);
    expect(a.level).toBe('watch');
    expect(a.findings[0].persistent).toBe(false);
    expect(a.reasons[0]).toMatch(/latest check only/);
  });

  it('asks for a check when the change persists on one track', () => {
    const h = [...steady('voice', { speechRate: 4 }), r(22, 'voice', { speechRate: 3 }), r(23, 'voice', { speechRate: 3.1 })];
    const a = assess(h, undefined, NOW);
    expect(a.level).toBe('check');
    expect(a.reasons[0]).toMatch(/Speaking slower than usual on 2 of the last 3 checks/);
  });

  it('escalates when two tracks change together', () => {
    const h = [
      ...steady('voice', { speechRate: 4 }), r(22, 'voice', { speechRate: 3 }), r(23, 'voice', { speechRate: 3 }),
      ...steady('move', { sts5: 10 }), r(22, 'move', { sts5: 15 }), r(23, 'move', { sts5: 16 }),
    ];
    const a = assess(h, undefined, NOW);
    expect(a.level).toBe('urgent');
    expect(a.flaggedTracks).toEqual(['voice', 'move']);
    expect(a.reasons[0]).toMatch(/voice and movement/);
  });

  it('treats a run of missed medicines as a persistent finding', () => {
    const a = assess([], { adherence7d: 60, missedInARow: 3 }, NOW);
    expect(a.level).toBe('check');
    expect(a.reasons[0]).toMatch(/60% of doses taken.*3 doses missed in a row/);
  });

  it('notes when a track has gone quiet', () => {
    const h = steady('pain', { pspi: 1 }, 10);
    expect(assess(h, undefined, NOW).notes[0]).toMatch(/No pain check for 15 days/);
  });
});
