import { describe, expect, it } from 'vitest';
import { analyseSitToStand, analyseStance, standHeight, type Point, type Sample } from './analysis';

/** A body seen from the front. `stand` 0 = seated, 1 = upright. `dx` moves the shoulders sideways. */
function body(stand: number, dx = 0): Point[] {
  const lm: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.1 }));
  const hipY = 0.62 - 0.2 * stand;
  const set = (i: number, x: number, y: number) => (lm[i] = { x, y, visibility: 0.95 });
  set(11, 0.42 + dx, hipY - 0.25); set(12, 0.58 + dx, hipY - 0.25);
  set(23, 0.45, hipY); set(24, 0.55, hipY);
  set(25, 0.45, 0.64); set(26, 0.55, 0.64);
  return lm;
}

/** `n` sit-to-stand cycles of `period` seconds, at 30 frames a second. */
function cycles(n: number, period: number, lead = 1): Sample[] {
  const out: Sample[] = [];
  const total = lead + n * period + 1;
  for (let t = 0; t <= total; t += 1 / 30) {
    const phase = t < lead ? 0 : ((t - lead) % period) / period;
    const up = t < lead || t > lead + n * period ? 0 : Math.sin(Math.PI * phase) ** 2;
    out.push({ t, v: standHeight(body(up))! });
  }
  return out;
}

describe('standHeight', () => {
  it('is low when seated and high when standing', () => {
    expect(standHeight(body(0))!).toBeLessThan(0.2);
    expect(standHeight(body(1))!).toBeGreaterThan(0.8);
  });

  it('gives up when the hips or knees are not visible', () => {
    const lm = body(1);
    lm[25].visibility = 0.1;
    expect(standHeight(lm)).toBeUndefined();
  });
});

describe('analyseSitToStand', () => {
  it('times five repetitions', () => {
    const r = analyseSitToStand(cycles(5, 2));
    expect(r.reps).toBe(5);
    // first rise begins just after 1 s; the fifth stand is reached about 8.5 s later
    expect(r.seconds!).toBeGreaterThan(8);
    expect(r.seconds!).toBeLessThan(9.5);
  });

  it('reports a slower person as slower', () => {
    const fast = analyseSitToStand(cycles(5, 1.8)).seconds!;
    const slow = analyseSitToStand(cycles(5, 3)).seconds!;
    expect(slow - fast).toBeGreaterThan(4);
  });

  it('reports an incomplete test without a time', () => {
    const r = analyseSitToStand(cycles(3, 2));
    expect(r.reps).toBe(3);
    expect(r.seconds).toBeUndefined();
  });

  it('does not count someone who never stood', () => {
    const still = Array.from({ length: 200 }, (_, i) => ({ t: i / 30, v: 0.1 + 0.02 * Math.sin(i) }));
    expect(analyseSitToStand(still).reps).toBe(0);
  });
});

describe('analyseStance', () => {
  it('measures more sway in a less steady stance', () => {
    const steady = Array.from({ length: 300 }, (_, i) => body(1, 0.002 * Math.sin(i / 7)));
    const wobbly = Array.from({ length: 300 }, (_, i) => body(1, 0.02 * Math.sin(i / 7)));
    expect(analyseStance(wobbly)!.sway).toBeGreaterThan(analyseStance(steady)!.sway * 5);
  });

  it('measures trunk lean in degrees', () => {
    const upright = analyseStance(Array.from({ length: 30 }, () => body(1)))!;
    const leaning = analyseStance(Array.from({ length: 30 }, () => body(1, 0.05)))!;
    expect(upright.trunkLean).toBeCloseTo(0, 1);
    expect(leaning.trunkLean).toBeGreaterThan(8);
  });

  it('needs enough visible frames', () => {
    expect(analyseStance([body(1)])).toBeUndefined();
  });
});
