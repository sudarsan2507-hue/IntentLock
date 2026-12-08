/**
 * Pain from the face, for people who cannot say it.
 *
 * The Prkachin and Solomon Pain Intensity score (PSPI) is a standard clinical
 * measure built from facial action units (AUs):
 *
 *   PSPI = AU4 + max(AU6, AU7) + max(AU9, AU10) + AU43        (range 0–16)
 *
 *   AU4  brow lowerer          AU6  cheek raiser       AU7  lid tightener
 *   AU9  nose wrinkler         AU10 upper lip raiser   AU43 eyes closed
 *
 * AU4–AU10 are scored 0–5 and AU43 is 0 or 1. MediaPipe's face model reports
 * matching "blendshapes" from 0 to 1. Faces differ at rest, so each blendshape is
 * measured from the person's own resting face (a few calm seconds at the start)
 * before it is scaled to the 0–5 range.
 */

export type Blend = Record<string, number>;

export const PAIN_BLENDSHAPES = [
  'browDownLeft', 'browDownRight',
  'cheekSquintLeft', 'cheekSquintRight',
  'eyeSquintLeft', 'eyeSquintRight',
  'noseSneerLeft', 'noseSneerRight',
  'mouthUpperUpLeft', 'mouthUpperUpRight',
  'eyeBlinkLeft', 'eyeBlinkRight',
] as const;

const pair = (b: Blend, name: string) => ((b[`${name}Left`] ?? 0) + (b[`${name}Right`] ?? 0)) / 2;

/** 0–5 intensity of one action unit, measured from the person's resting value. */
export function auIntensity(value: number, rest = 0): number {
  const span = Math.max(0.05, 1 - rest);
  return 5 * Math.min(1, Math.max(0, (value - rest) / span));
}

export interface ActionUnits {
  au4: number;
  au6: number;
  au7: number;
  au9: number;
  au10: number;
  /** Raw eye closure, 0–1. Turned into AU43 only when it lasts (a blink is not pain). */
  closure: number;
}

export function actionUnits(b: Blend, rest: Blend = {}): ActionUnits {
  return {
    au4: auIntensity(pair(b, 'browDown'), pair(rest, 'browDown')),
    au6: auIntensity(pair(b, 'cheekSquint'), pair(rest, 'cheekSquint')),
    au7: auIntensity(pair(b, 'eyeSquint'), pair(rest, 'eyeSquint')),
    au9: auIntensity(pair(b, 'noseSneer'), pair(rest, 'noseSneer')),
    au10: auIntensity(pair(b, 'mouthUpperUp'), pair(rest, 'mouthUpperUp')),
    closure: pair(b, 'eyeBlink'),
  };
}

export function pspi(au: ActionUnits, eyesClosed: boolean): number {
  return au.au4 + Math.max(au.au6, au.au7) + Math.max(au.au9, au.au10) + (eyesClosed ? 1 : 0);
}

/** Average of several frames, used to learn the resting face. */
export function averageBlend(frames: Blend[]): Blend {
  const out: Blend = {};
  for (const name of PAIN_BLENDSHAPES) out[name] = frames.reduce((s, f) => s + (f[name] ?? 0), 0) / Math.max(1, frames.length);
  return out;
}

/**
 * Scores a stream of frames. Eye closure only counts as AU43 after half a second,
 * so ordinary blinks are ignored. The session score is the 75th percentile of the
 * frame scores: high enough to catch a grimace, steady against single odd frames.
 */
export class PainSession {
  private scores: number[] = [];
  private closedSince = -1;
  peak = 0;

  constructor(readonly rest: Blend = {}) {}

  add(b: Blend, tMs: number): number {
    const au = actionUnits(b, this.rest);
    if (au.closure > 0.6) {
      if (this.closedSince < 0) this.closedSince = tMs;
    } else this.closedSince = -1;
    const closed = this.closedSince >= 0 && tMs - this.closedSince >= 500;
    const s = pspi(au, closed);
    this.scores.push(s);
    this.peak = Math.max(this.peak, s);
    return s;
  }

  get frames() {
    return this.scores.length;
  }

  score(): number {
    if (!this.scores.length) return NaN;
    const s = [...this.scores].sort((a, b) => a - b);
    return s[Math.floor(0.75 * (s.length - 1))];
  }
}
