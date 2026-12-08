import { describe, expect, it } from 'vitest';
import { vocalDistress } from './vocal';

const SR = 16000;

/** Glottal pulses through two resonances, with a loudness envelope and pitch. */
function voice(seconds: number, f0: number, env: (t: number) => number) {
  const n = Math.round(seconds * SR);
  const x = new Float32Array(n);
  let t = 0.01;
  while (t < seconds) {
    const a = env(t);
    const s0 = Math.round(t * SR);
    if (a > 0) for (let i = 0; i < 0.012 * SR && s0 + i < n; i++) {
      const tt = i / SR;
      x[s0 + i] += 0.3 * a * (Math.exp(-tt / 0.0025) * Math.sin(2 * Math.PI * 650 * tt) + 0.6 * Math.exp(-tt / 0.0018) * Math.sin(2 * Math.PI * 1100 * tt));
    }
    t += 1 / f0;
  }
  for (let i = 0; i < n; i++) x[i] += 1e-4 * Math.sin(i * 12.9898);
  return x;
}

describe('vocalDistress', () => {
  it('is zero for silence', () => {
    expect(vocalDistress(new Float32Array(SR * 10), SR).index).toBe(0);
  });

  it('scores long steady moans high', () => {
    // 2 s moan, 1 s quiet, repeated
    const r = vocalDistress(voice(12, 140, (t) => ((t % 3) < 2 ? 1 : 0)), SR);
    expect(r.moanSeconds).toBeGreaterThan(6);
    expect(r.index).toBe(1);
  });

  it('scores ordinary syllabic speech low', () => {
    const speech = (t: number) => { const p = (t * 4) % 1; return p < 0.72 ? Math.sin((Math.PI * p) / 0.72) ** 0.6 : 0.03; };
    expect(vocalDistress(voice(12, 140, speech), SR).index).toBeLessThan(0.2);
  });

  it('counts high-pitched sustained sounds as crying', () => {
    const r = vocalDistress(voice(10, 480, (t) => ((t % 2.5) < 1.5 ? 1 : 0)), SR);
    expect(r.crySeconds).toBeGreaterThan(4);
  });
});
