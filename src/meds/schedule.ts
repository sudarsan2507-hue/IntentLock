import { dayKey } from '../core/storage';
import type { DoseLog, Medicine, TimeSlot } from '../core/types';

/** Four times of day, each shown as a picture of the sky rather than a clock time. */
export const SLOTS: { id: TimeSlot; start: number; end: number; say: string }[] = [
  { id: 'morning', start: 6, end: 11, say: 'morning' },
  { id: 'noon', start: 11, end: 15, say: 'afternoon' },
  { id: 'evening', start: 15, end: 20, say: 'evening' },
  { id: 'night', start: 20, end: 30, say: 'night' }, // until 6 am the next day
];

export function slotAt(d: Date = new Date()): TimeSlot {
  const h = d.getHours() < 6 ? d.getHours() + 24 : d.getHours();
  return SLOTS.find((s) => h >= s.start && h < s.end)?.id ?? 'night';
}

/** The calendar day a dose belongs to. Night doses taken after midnight count for the evening before. */
export function doseDay(d: Date = new Date()): string {
  return dayKey(d.getHours() < 6 ? new Date(d.getTime() - 6 * 3600_000) : d);
}

/** When a slot on a given day is over, in ms. */
export function slotEnd(day: string, slot: TimeSlot): number {
  const [y, m, dd] = day.split('-').map(Number);
  const end = SLOTS.find((s) => s.id === slot)!.end;
  return new Date(y, m - 1, dd, 0, 0, 0).getTime() + end * 3600_000;
}

export interface ScheduledDose {
  med: Medicine;
  slot: TimeSlot;
  day: string;
  log?: DoseLog;
}

export function dosesForDay(meds: Medicine[], doses: DoseLog[], day: string): ScheduledDose[] {
  const out: ScheduledDose[] = [];
  for (const slot of SLOTS.map((s) => s.id)) {
    for (const med of meds.filter((m) => m.slots.includes(slot))) {
      out.push({ med, slot, day, log: doses.find((d) => d.medicineId === med.id && d.slot === slot && d.day === day) });
    }
  }
  return out;
}

/** Spoken instruction built from the plan, used when no recording exists. */
export function sayDose(med: Medicine, slot: TimeSlot): string {
  const n = med.count === 0.5 ? 'half a' : med.count === 1 ? 'one' : String(med.count);
  const what =
    med.shape === 'liquid' ? `${n} spoon of the ${med.colour} medicine` :
    med.shape === 'drop' ? `${n} drop${med.count > 1 ? 's' : ''}` :
    med.shape === 'inhaler' ? `${n} puff${med.count > 1 ? 's' : ''} of the inhaler` :
    `${n} ${med.colour} ${med.shape === 'capsule' ? 'capsule' : 'tablet'}${med.count > 1 ? 's' : ''}`;
  const food = med.food === 'before' ? ', before eating' : med.food === 'after' ? ', after eating' : '';
  const when = SLOTS.find((s) => s.id === slot)!.say;
  return `This ${when}, take ${what}${food}.`;
}
