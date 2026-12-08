/**
 * Movement tests from body landmarks (MediaPipe Pose, 33 points, image
 * coordinates with y pointing down).
 *
 * 1. Five-times sit-to-stand (5xSTS): stand up and sit down five times as fast
 *    as is safe, arms crossed. Slower times go with weaker legs and more falls;
 *    in older adults, 12 seconds or more is a commonly used warning sign
 *    (Tiedemann et al., Age and Ageing 2008).
 * 2. Quiet standing for 10 seconds: how much the upper body sways side to side,
 *    and how far the trunk leans forward.
 */

export interface Point {
  x: number;
  y: number;
  visibility?: number;
}

const L_SHOULDER = 11, R_SHOULDER = 12, L_HIP = 23, R_HIP = 24, L_KNEE = 25, R_KNEE = 26;
export const STS_WARNING_SECONDS = 12;

const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const seen = (p?: Point) => !!p && (p.visibility ?? 1) >= 0.5;

/**
 * How "standing" a frame is: the height of the hips above the knees, in units of
 * torso length. About 0–0.3 when seated (thighs level) and 0.8–1.1 when standing,
 * whether the camera is in front or to the side.
 */
export function standHeight(lm: Point[]): number | undefined {
  const need = [L_SHOULDER, R_SHOULDER, L_HIP, R_HIP, L_KNEE, R_KNEE];
  if (need.some((i) => !seen(lm[i]))) return undefined;
  const sh = mid(lm[L_SHOULDER], lm[R_SHOULDER]);
  const hip = mid(lm[L_HIP], lm[R_HIP]);
  const knee = mid(lm[L_KNEE], lm[R_KNEE]);
  const torso = hip.y - sh.y;
  if (torso <= 0.02) return undefined;
  return (knee.y - hip.y) / torso;
}

export interface Sample {
  t: number; // seconds
  v: number;
}

export interface SitToStand {
  /** Full stands detected. */
  reps: number;
  /** Seconds from first rising to the fifth stand, when five were completed. */
  seconds?: number;
  start?: number;
  end?: number;
}

const pct = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
};

export function analyseSitToStand(series: Sample[], target = 5): SitToStand {
  if (series.length < 10) return { reps: 0 };
  const lo = pct(series.map((s) => s.v), 0.05);
  const hi = pct(series.map((s) => s.v), 0.95);
  if (hi - lo < 0.35) return { reps: 0 }; // never really stood up
  const sitLine = lo + 0.3 * (hi - lo);
  const standLine = lo + 0.7 * (hi - lo);

  let state: 'sit' | 'stand' | 'unknown' = series[0].v <= sitLine ? 'sit' : series[0].v >= standLine ? 'stand' : 'unknown';
  let start: number | undefined;
  let reps = 0;
  let end: number | undefined;
  let leftSeatAt: number | undefined;
  for (let i = 1; i < series.length; i++) {
    const { t, v } = series[i];
    const prev = series[i - 1].v;
    if (state === 'sit' && prev <= sitLine && v > sitLine) leftSeatAt = t;
    if (state !== 'stand' && v >= standLine) {
      if (state === 'sit') {
        if (start === undefined) start = leftSeatAt ?? t;
        reps++;
        if (reps === target) end = t;
      }
      state = 'stand';
    } else if (state !== 'sit' && v <= sitLine) {
      state = 'sit';
      leftSeatAt = undefined;
    }
  }
  return { reps, start, end, seconds: end !== undefined && start !== undefined ? end - start : undefined };
}

export interface Stance {
  /** Side-to-side sway of the shoulders, as % of shoulder width (standard deviation). */
  sway: number;
  /** Forward or sideways lean of the trunk from vertical, degrees. */
  trunkLean: number;
  frames: number;
}

export function analyseStance(frames: Point[][]): Stance | undefined {
  const ok = frames.filter((lm) => [L_SHOULDER, R_SHOULDER, L_HIP, R_HIP].every((i) => seen(lm[i])));
  if (ok.length < 20) return undefined;
  const xs: number[] = [];
  const widths: number[] = [];
  const leans: number[] = [];
  for (const lm of ok) {
    const sh = mid(lm[L_SHOULDER], lm[R_SHOULDER]);
    const hip = mid(lm[L_HIP], lm[R_HIP]);
    xs.push(sh.x - hip.x); // relative to the hips, so a slowly drifting camera does not count
    widths.push(Math.abs(lm[L_SHOULDER].x - lm[R_SHOULDER].x));
    leans.push((Math.atan2(Math.abs(sh.x - hip.x), hip.y - sh.y) * 180) / Math.PI);
  }
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
  const width = pct(widths, 0.5) || 1e-3;
  return {
    sway: (100 * sd) / width,
    trunkLean: pct(leans, 0.5),
    frames: ok.length,
  };
}
