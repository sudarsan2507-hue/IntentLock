import { DAY } from '../core/baseline';
import { dayKey } from '../core/storage';
import type { DoseLog, Medicine, TimeSlot } from '../core/types';
import { SLOTS, doseDay, dosesForDay, slotEnd, type ScheduledDose } from './schedule';

export interface Adherence {
  due: number;
  taken: number;
  /** 0–100, or undefined when nothing was due in the window. */
  pct?: number;
  missedInARow: number;
}

/** Doses whose time is over (or which were already answered) on the given days. */
function pastDoses(meds: Medicine[], doses: DoseLog[], now: number, days: number): ScheduledDose[] {
  const out: ScheduledDose[] = [];
  const today = doseDay(new Date(now));
  for (let i = days - 1; i >= 0; i--) {
    const day = i === 0 ? today : dayKey(new Date(now - i * DAY - (new Date(now).getHours() < 6 ? 6 * 3600_000 : 0)));
    for (const d of dosesForDay(meds, doses, day)) {
      if (d.log || slotEnd(day, d.slot) <= now) out.push(d);
    }
  }
  return out.sort((a, b) => slotEnd(a.day, a.slot) - slotEnd(b.day, b.slot));
}

export function adherence(meds: Medicine[], doses: DoseLog[], now = Date.now(), days = 7): Adherence {
  const past = pastDoses(meds, doses, now, days);
  const taken = past.filter((d) => d.log?.status === 'taken').length;
  let missedInARow = 0;
  for (let i = past.length - 1; i >= 0 && past[i].log?.status !== 'taken'; i--) missedInARow++;
  return { due: past.length, taken, pct: past.length ? (100 * taken) / past.length : undefined, missedInARow };
}

/**
 * A forgetting curve per time of day (the idea behind spaced repetition):
 * every dose taken makes the habit stronger, every miss weakens it. The chance
 * of remembering the next dose is exp(-1 / strength), with strength in days.
 */
export interface SlotHabit {
  slot: TimeSlot;
  strength: number;
  recall: number;
  reminders: 1 | 2 | 3;
}

export function habits(meds: Medicine[], doses: DoseLog[], now = Date.now()): SlotHabit[] {
  const past = pastDoses(meds, doses, now, 28);
  return SLOTS.filter((s) => meds.some((m) => m.slots.includes(s.id))).map(({ id }) => {
    let strength = 2;
    for (const d of past.filter((p) => p.slot === id)) {
      strength = d.log?.status === 'taken' ? Math.min(14, strength * 1.4 + 0.5) : Math.max(0.5, strength * 0.5);
    }
    const recall = Math.exp(-1 / strength);
    const reminders = recall >= 0.85 ? 1 : recall >= 0.6 ? 2 : 3;
    return { slot: id, strength, recall, reminders };
  });
}

const SLOT_TIME: Record<TimeSlot, [number, number]> = {
  morning: [8, 0], noon: [13, 0], evening: [18, 0], night: [21, 0],
};

/**
 * A calendar file with a daily event per time of day and as many alarms as the
 * habit needs. Phones ring calendar alarms with no internet and no app running.
 */
export function remindersIcs(meds: Medicine[], h: SlotHabit[], start = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Baseline//Medicine reminders//EN', 'CALSCALE:GREGORIAN'];
  for (const habit of h) {
    const [hh, mm] = SLOT_TIME[habit.slot];
    const count = meds.filter((m) => m.slots.includes(habit.slot)).length;
    const local = `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}T${pad(hh)}${pad(mm)}00`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:baseline-${habit.slot}@baseline.local`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${local}`,
      'DURATION:PT30M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:Medicines (${count}) - ${habit.slot}`,
      'DESCRIPTION:Open Baseline and tap the green tick after taking them.',
    );
    for (const offset of [0, 30, 60].slice(0, habit.reminders)) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Time for medicines', `TRIGGER:PT${offset}M`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
