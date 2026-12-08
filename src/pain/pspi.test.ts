import { describe, expect, it } from 'vitest';
import { actionUnits, auIntensity, averageBlend, PainSession, pspi, type Blend } from './pspi';

const both = (name: string, v: number): Blend => ({ [`${name}Left`]: v, [`${name}Right`]: v });
const face = (...parts: Blend[]): Blend => Object.assign({}, ...parts);

describe('auIntensity', () => {
  it('maps 0–1 onto the 0–5 action-unit scale', () => {
    expect(auIntensity(0)).toBe(0);
    expect(auIntensity(1)).toBe(5);
    expect(auIntensity(0.5)).toBeCloseTo(2.5);
  });

  it('measures from the resting face, never below zero', () => {
    expect(auIntensity(0.3, 0.3)).toBe(0);
    expect(auIntensity(0.1, 0.3)).toBe(0);
    expect(auIntensity(0.65, 0.3)).toBeCloseTo(2.5);
  });
});

describe('pspi', () => {
  it('is zero for a relaxed face', () => {
    expect(pspi(actionUnits({}), false)).toBe(0);
  });

  it('follows the PSPI formula: AU4 + max(AU6, AU7) + max(AU9, AU10) + AU43', () => {
    const b = face(both('browDown', 0.6), both('cheekSquint', 0.2), both('eyeSquint', 0.4), both('noseSneer', 0.1), both('mouthUpperUp', 0.3));
    // 3 + max(1, 2) + max(0.5, 1.5) + 1
    expect(pspi(actionUnits(b), true)).toBeCloseTo(7.5);
  });

  it('tops out at 16', () => {
    const b = face(both('browDown', 1), both('eyeSquint', 1), both('noseSneer', 1));
    expect(pspi(actionUnits(b), true)).toBe(16);
  });

  it('does not count someone whose brow always sits low', () => {
    const rest = both('browDown', 0.5);
    expect(pspi(actionUnits(both('browDown', 0.5), rest), false)).toBe(0);
  });
});

describe('PainSession', () => {
  it('ignores ordinary blinks but counts eyes held shut', () => {
    const blink = new PainSession();
    for (let t = 0; t < 2000; t += 33) blink.add(both('eyeBlink', t % 1000 < 150 ? 0.9 : 0), t);
    expect(blink.peak).toBe(0);

    const shut = new PainSession();
    for (let t = 0; t < 2000; t += 33) shut.add(both('eyeBlink', 0.9), t);
    expect(shut.peak).toBe(1);
  });

  it('scores a sustained grimace higher than a single odd frame', () => {
    const grimace = face(both('browDown', 0.7), both('eyeSquint', 0.6), both('noseSneer', 0.5));
    const oneOff = new PainSession();
    for (let i = 0; i < 60; i++) oneOff.add(i === 30 ? grimace : {}, i * 33);
    const sustained = new PainSession();
    for (let i = 0; i < 60; i++) sustained.add(i > 20 ? grimace : {}, i * 33);
    expect(oneOff.score()).toBe(0);
    expect(sustained.score()).toBeGreaterThan(8);
  });

  it('learns the resting face from calm frames', () => {
    const rest = averageBlend([both('browDown', 0.2), both('browDown', 0.4)]);
    expect(rest.browDownLeft).toBeCloseTo(0.3);
  });
});
