import { describe, expect, it } from 'vitest';
import { dayKey } from '../core/storage';
import type { DoseLog, Medicine } from '../core/types';
import { adherence, habits, remindersIcs } from './adherence';

const med = (id: string, slots: Medicine['slots']): Medicine => ({
  id, label: id, colour: 'white', shape: 'round', count: 1, slots, food: 'after',
});
const at = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h).getTime();
const log = (medicineId: string, day: Date, slot: DoseLog['slot'], status: DoseLog['status']): DoseLog => ({
  medicineId, slot, day: dayKey(day), status, at: day.getTime(),
});

describe('adherence', () => {
  const meds = [med('a', ['morning', 'night'])];
  const now = at(2026, 12, 8, 12); // noon: today's morning dose is over, the night dose is not

  it('counts only doses whose time is over', () => {
    const a = adherence(meds, [], now, 1);
    expect(a.due).toBe(1);
    expect(a.pct).toBe(0);
  });

  it('works out the share taken over the week', () => {
    const doses: DoseLog[] = [];
    for (let i = 1; i <= 6; i++) {
      const d = new Date(2026, 11, 8 - i, 9);
      doses.push(log('a', d, 'morning', 'taken'), log('a', d, 'night', i % 2 ? 'taken' : 'skipped'));
    }
    doses.push(log('a', new Date(2026, 11, 8, 9), 'morning', 'taken'));
    const a = adherence(meds, doses, now, 7);
    expect(a.due).toBe(13);
    expect(a.taken).toBe(10);
    expect(Math.round(a.pct!)).toBe(77);
  });

  it('counts the run of missed doses that ends now', () => {
    const doses = [log('a', new Date(2026, 11, 6, 9), 'morning', 'taken')];
    // 6 Dec night, 7 Dec morning and night, 8 Dec morning: four missed in a row
    expect(adherence(meds, doses, now, 7).missedInARow).toBe(4);
  });

  it('has no percentage when nothing was due', () => {
    expect(adherence([], [], now).pct).toBeUndefined();
  });
});

describe('habits', () => {
  const meds = [med('a', ['morning'])];
  const now = at(2026, 12, 8, 12);
  const days = (n: number, status: DoseLog['status']) =>
    Array.from({ length: n }, (_, i) => log('a', new Date(2026, 11, 8 - i, 9), 'morning', status));

  it('needs one reminder for a strong habit', () => {
    const [h] = habits(meds, days(20, 'taken'), now);
    expect(h.reminders).toBe(1);
    expect(h.recall).toBeGreaterThan(0.85);
  });

  it('adds reminders when doses keep being missed', () => {
    const [h] = habits(meds, days(6, 'skipped'), now);
    expect(h.reminders).toBe(3);
  });
});

describe('remindersIcs', () => {
  it('writes a daily event with one alarm per reminder', () => {
    const ics = remindersIcs([med('a', ['night'])], [{ slot: 'night', strength: 1, recall: 0.4, reminders: 3 }], new Date(2026, 11, 8));
    expect(ics).toContain('RRULE:FREQ=DAILY');
    expect(ics).toContain('DTSTART:20261208T210000');
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(3);
  });
});
