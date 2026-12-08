import { compareReading, DAY } from './baseline';
import { metricById, TRACKS } from './metrics';
import type { Reading, Track } from './types';

/**
 * The alert guard. A single odd reading is usually noise: a cold, a bad night,
 * a dark room. So a change only raises an alert once it has shown up on at least
 * two of the last three check-ins, and the alert is stronger when two different
 * tracks change together. Every alert says, in words, what changed and by how much.
 */

export type AlertLevel = 'learning' | 'ok' | 'watch' | 'check' | 'urgent';

export interface Finding {
  track: Track;
  metric: string;
  /** Flagged on at least 2 of the last 3 readings. */
  persistent: boolean;
  latest: number;
  usual: number;
  z: number;
  message: string;
}

export interface MedicineSignal {
  /** Share of scheduled doses taken in the last 7 days, 0–100, or undefined when nothing was due. */
  adherence7d?: number;
  /** Longest run of consecutive missed doses ending today. */
  missedInARow: number;
}

export interface Assessment {
  level: AlertLevel;
  findings: Finding[];
  reasons: string[];
  flaggedTracks: Track[];
  notes: string[];
}

const LOOKBACK = 3;
const STALE_DAYS = 7;
export const ADHERENCE_ALERT = 80;
export const MISSED_IN_A_ROW_ALERT = 3;

const fmt = (metric: string, v: number) => {
  const def = metricById[metric];
  const digits = def?.digits ?? 1;
  return def?.unit === '% of time' ? `${Math.round(v * 100)}%` : `${v.toFixed(digits)}${def?.unit ? ` ${def.unit}` : ''}`;
};

export function describeFinding(f: Omit<Finding, 'message'>, count: number): string {
  const def = metricById[f.metric];
  const dir = def?.worse ?? 'up';
  const phrase = def ? def.phrase[dir] : f.metric;
  const when = f.persistent ? `on ${count} of the last ${LOOKBACK} checks` : 'on the latest check only';
  return `${phrase} than usual ${when} (${fmt(f.metric, f.latest)}; usual ${fmt(f.metric, f.usual)})`;
}

export function assess(history: Reading[], meds?: MedicineSignal, now = Date.now()): Assessment {
  const findings: Finding[] = [];
  const notes: string[] = [];
  let anyBaseline = false;

  for (const { id: track, short } of TRACKS) {
    if (track === 'meds') continue;
    const mine = history.filter((r) => r.track === track && r.at <= now).sort((a, b) => a.at - b.at);
    if (!mine.length) continue;
    const last = mine[mine.length - 1];
    const ageDays = Math.floor((now - last.at) / DAY);
    if (ageDays >= STALE_DAYS) notes.push(`No ${short.toLowerCase()} check for ${ageDays} days.`);

    const recent = mine.filter((r) => r.at > now - 14 * DAY).slice(-LOOKBACK);
    const comparisons = recent.map((r) => compareReading(r, history));
    const latest = comparisons[comparisons.length - 1] ?? [];
    for (const c of latest) {
      if (c.baseline) anyBaseline = true;
      if (c.level !== 'flag' || c.z === undefined || !c.baseline) continue;
      const flaggedCount = comparisons.filter((cs) => cs.some((x) => x.metric === c.metric && x.level === 'flag')).length;
      const base = {
        track, metric: c.metric, persistent: flaggedCount >= 2,
        latest: c.value, usual: c.baseline.centre, z: c.z,
      };
      findings.push({ ...base, message: describeFinding(base, flaggedCount) });
    }
  }

  if (meds) {
    if (meds.adherence7d !== undefined) anyBaseline = true;
    const low = meds.adherence7d !== undefined && meds.adherence7d < ADHERENCE_ALERT;
    const run = meds.missedInARow >= MISSED_IN_A_ROW_ALERT;
    if (low || run) {
      const parts = [];
      if (low) parts.push(`${Math.round(meds.adherence7d!)}% of doses taken in the last 7 days`);
      if (run) parts.push(`${meds.missedInARow} doses missed in a row`);
      findings.push({
        track: 'meds', metric: 'adherence7d', persistent: true,
        latest: meds.adherence7d ?? 0, usual: 100, z: 0,
        message: `Missing medicines: ${parts.join(', ')}`,
      });
    }
  }

  findings.sort((a, b) => Number(b.persistent) - Number(a.persistent) || b.z - a.z);
  const flaggedSet = new Set(findings.filter((f) => f.persistent).map((f) => f.track));
  const flaggedTracks = TRACKS.map((t) => t.id).filter((t) => flaggedSet.has(t));

  let level: AlertLevel;
  if (flaggedTracks.length >= 2) level = 'urgent';
  else if (flaggedTracks.length === 1) level = 'check';
  else if (findings.length) level = 'watch';
  else level = anyBaseline ? 'ok' : 'learning';

  const reasons = findings.map((f) => f.message);
  if (level === 'urgent') {
    const names = flaggedTracks.map((t) => TRACKS.find((x) => x.id === t)!.short.toLowerCase());
    reasons.unshift(`Changes in ${names.join(' and ')} at the same time. Please check on them today.`);
  }
  return { level, findings, reasons, flaggedTracks, notes };
}
