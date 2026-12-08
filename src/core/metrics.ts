import type { Track } from './types';

/**
 * Every number the app tracks, with which direction counts as "worse".
 * `floor` is the smallest spread the baseline will assume, so a very steady
 * person doesn't get flagged for a change too small to matter.
 */
export interface MetricDef {
  id: string;
  track: Track;
  label: string;
  unit: string;
  worse: 'up' | 'down';
  floor: number;
  digits: number;
  /** Plain-language phrase used in alerts: "<phrase> than usual". */
  phrase: { up: string; down: string };
}

export const METRICS: MetricDef[] = [
  // Track 1: voice. Features that shift with fatigue, low mood, dehydration and neurological change.
  { id: 'speechRate', track: 'voice', label: 'Speech rate', unit: 'syll/s', worse: 'down', floor: 0.25, digits: 2,
    phrase: { up: 'Speaking faster', down: 'Speaking slower' } },
  { id: 'pauseRatio', track: 'voice', label: 'Pauses', unit: '% of time', worse: 'up', floor: 0.04, digits: 2,
    phrase: { up: 'Pausing more', down: 'Pausing less' } },
  { id: 'pitchVar', track: 'voice', label: 'Pitch variation', unit: 'semitones', worse: 'down', floor: 0.4, digits: 2,
    phrase: { up: 'More melodic voice', down: 'Flatter voice' } },
  { id: 'jitter', track: 'voice', label: 'Jitter', unit: '%', worse: 'up', floor: 0.25, digits: 2,
    phrase: { up: 'Shakier voice', down: 'Steadier voice' } },
  { id: 'shimmer', track: 'voice', label: 'Shimmer', unit: '%', worse: 'up', floor: 0.8, digits: 2,
    phrase: { up: 'Rougher voice', down: 'Smoother voice' } },
  { id: 'hnr', track: 'voice', label: 'Voice clarity (HNR)', unit: 'dB', worse: 'down', floor: 1.2, digits: 1,
    phrase: { up: 'Clearer voice', down: 'Breathier voice' } },
  { id: 'loudness', track: 'voice', label: 'Loudness', unit: 'dBFS', worse: 'down', floor: 2.5, digits: 1,
    phrase: { up: 'Louder voice', down: 'Quieter voice' } },

  // Track 2: medicines.
  { id: 'adherence7d', track: 'meds', label: 'Doses taken, last 7 days', unit: '%', worse: 'down', floor: 6, digits: 0,
    phrase: { up: 'Taking more doses', down: 'Missing more doses' } },

  // Track 3: pain in people who cannot say it.
  { id: 'pspi', track: 'pain', label: 'Facial pain score (PSPI)', unit: '0–16', worse: 'up', floor: 0.8, digits: 1,
    phrase: { up: 'More facial signs of pain', down: 'Fewer facial signs of pain' } },
  { id: 'vocalDistress', track: 'pain', label: 'Vocal distress', unit: '0–1', worse: 'up', floor: 0.08, digits: 2,
    phrase: { up: 'More moaning or crying', down: 'Less moaning or crying' } },

  // Track 4: movement, before an injury happens.
  { id: 'sts5', track: 'move', label: '5× sit-to-stand', unit: 's', worse: 'up', floor: 0.8, digits: 1,
    phrase: { up: 'Slower to stand up', down: 'Quicker to stand up' } },
  { id: 'sway', track: 'move', label: 'Standing sway', unit: '% shoulder', worse: 'up', floor: 0.6, digits: 1,
    phrase: { up: 'Swaying more when standing', down: 'Steadier when standing' } },
  { id: 'trunkLean', track: 'move', label: 'Trunk lean', unit: '°', worse: 'up', floor: 2, digits: 1,
    phrase: { up: 'Leaning further forward', down: 'Standing straighter' } },
];

export const metricById = Object.fromEntries(METRICS.map((m) => [m.id, m])) as Record<string, MetricDef>;
export const metricsFor = (track: Track) => METRICS.filter((m) => m.track === track);

export const TRACKS: { id: Track; title: string; short: string; colour: string }[] = [
  { id: 'voice', title: 'Voice check-in', short: 'Voice', colour: 'var(--voice)' },
  { id: 'meds', title: 'Medicines', short: 'Medicines', colour: 'var(--meds)' },
  { id: 'pain', title: 'Pain watch', short: 'Pain', colour: 'var(--pain)' },
  { id: 'move', title: 'Movement test', short: 'Movement', colour: 'var(--move)' },
];

/** Shows a metric value the same way everywhere: "29%", "13.0 s", "1.2 of 16". */
export function formatValue(metric: string, v: number): string {
  const d = metricById[metric];
  if (!d) return v.toFixed(2);
  if (d.unit === '% of time') return `${Math.round(v * 100)}%`;
  const scale = /^0–(\d+)$/.exec(d.unit);
  if (scale) return `${v.toFixed(d.digits)} of ${scale[1]}`;
  return `${v.toFixed(d.digits)} ${d.unit}`;
}

/** "a", "a and b", "a, b and c". */
export function listWords(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
