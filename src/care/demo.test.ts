import { describe, expect, it } from 'vitest';
import { assess } from '../core/alerts';
import { adherence } from '../meds/adherence';
import { demoDoses, demoMedicines, demoReadings } from './demo';

describe('demo patient', () => {
  const now = new Date(2026, 11, 8, 12).getTime();
  const readings = demoReadings(now);
  const meds = demoMedicines();
  const a = adherence(meds, demoDoses(meds, now), now);
  const result = assess(readings, { adherence7d: a.pct, missedInARow: a.missedInARow }, now);

  it('marks every record as demo data', () => {
    expect(readings.every((r) => r.demo)).toBe(true);
  });

  it('tells the intended story: voice, medicines and movement change, pain does not', () => {
    expect(result.level).toBe('urgent');
    expect(result.flaggedTracks).toEqual(['voice', 'meds', 'move']);
    expect(result.findings.some((f) => f.track === 'pain')).toBe(false);
  });

  it('explains each change in words', () => {
    expect(result.reasons.join(' ')).toMatch(/Speaking slower than usual/);
    expect(result.reasons.join(' ')).toMatch(/Slower to stand up than usual/);
    expect(result.reasons.join(' ')).toMatch(/Missing medicines/);
  });
});
