import { DAY } from '../core/baseline';
import { clearAll, dayKey, newId, saveDoses, saveMedicines, savePatient, saveReadings } from '../core/storage';
import type { DoseLog, Medicine, Reading, TimeSlot } from '../core/types';

/**
 * A made-up patient with three weeks of history, so the app can be shown without
 * waiting weeks for a baseline. The story: steady for about 17 days, then over the
 * last few days her speech slows, night doses start being missed and standing up
 * gets slower. Pain stays normal, to show that only real changes raise an alert.
 * Every record is marked `demo` and labelled as demo data in the app.
 */

function rng(seed: number) {
  let s = seed;
  const u = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return (mean: number, sd: number) => mean + sd * Math.sqrt(-2 * Math.log(u() + 1e-9)) * Math.cos(2 * Math.PI * u());
}

const DAYS = 21;

export function demoReadings(now = Date.now()): Reading[] {
  const n = rng(2507);
  const out: Reading[] = [];
  const at = (daysAgo: number, hour: number) => {
    const d = new Date(now - daysAgo * DAY);
    d.setHours(hour, 10 + Math.floor(Math.abs(n(0, 15))), 0, 0);
    return Math.min(d.getTime(), now - 60_000);
  };
  for (let ago = DAYS; ago >= 0; ago--) {
    const late = ago <= 3; // the change starts three days ago
    if (ago !== 9 && ago !== 15) {
      out.push({
        id: newId(), track: 'voice', at: at(ago, 10), demo: true,
        metrics: {
          speechRate: late ? n(3.25, 0.08) : n(3.9, 0.12),
          pauseRatio: late ? n(0.3, 0.015) : n(0.18, 0.02),
          pitchVar: late ? n(1.85, 0.1) : n(2.4, 0.15),
          jitter: n(0.9, 0.08),
          shimmer: n(7.5, 0.5),
          hnr: late ? n(13.6, 0.4) : n(15, 0.7),
          loudness: late ? n(-26.5, 0.6) : n(-24, 1),
        },
      });
    }
    if (ago % 2 === 0) {
      out.push({
        id: newId(), track: 'pain', at: at(ago, 17), demo: true,
        metrics: { pspi: Math.max(0, n(0.8, 0.35)), vocalDistress: Math.max(0, n(0.03, 0.015)) },
      });
      out.push({
        id: newId(), track: 'move', at: at(ago, 11), demo: true,
        metrics: {
          sts5: ago <= 4 ? n(13.4, 0.3) : n(10.6, 0.45),
          sway: ago <= 4 ? n(2.3, 0.12) : n(1.4, 0.15),
          trunkLean: n(4, 0.5),
        },
      });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

export function demoMedicines(): Medicine[] {
  return [
    { id: 'demo-metformin', label: 'Metformin 500 mg', colour: 'white', shape: 'round', count: 1, slots: ['morning', 'night'], food: 'after' },
    { id: 'demo-amlodipine', label: 'Amlodipine 5 mg', colour: 'pink', shape: 'capsule', count: 1, slots: ['morning'], food: 'any' },
    { id: 'demo-atorvastatin', label: 'Atorvastatin 10 mg', colour: 'yellow', shape: 'oval', count: 1, slots: ['night'], food: 'any' },
  ];
}

const SLOT_HOUR: Record<TimeSlot, number> = { morning: 8, noon: 13, evening: 18, night: 21 };

export function demoDoses(meds: Medicine[], now = Date.now()): DoseLog[] {
  const out: DoseLog[] = [];
  for (let ago = DAYS; ago >= 1; ago--) {
    const d = new Date(now - ago * DAY);
    for (const m of meds) {
      for (const slot of m.slots) {
        // the night doses stop being taken in the last three days; one random miss earlier on
        const missed = (slot === 'night' && ago <= 3) || (ago === 12 && slot === 'morning' && m.id === 'demo-amlodipine');
        if (missed && ago <= 3) continue; // simply never answered
        const t = new Date(d);
        t.setHours(SLOT_HOUR[slot], 15, 0, 0);
        out.push({ medicineId: m.id, slot, day: dayKey(d), status: missed ? 'skipped' : 'taken', at: t.getTime(), demo: true });
      }
    }
  }
  return out;
}

export async function loadDemo(): Promise<void> {
  await clearAll();
  const now = Date.now();
  await savePatient({ id: 'demo', name: 'Lakshmi', age: 72, voiceLang: 'ta-IN', createdAt: now - 22 * DAY });
  const meds = demoMedicines();
  await saveMedicines(meds);
  await saveDoses(demoDoses(meds, now));
  await saveReadings(demoReadings(now));
}
