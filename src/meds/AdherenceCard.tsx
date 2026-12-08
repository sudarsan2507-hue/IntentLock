import { CalendarPlus } from 'lucide-react';
import type { CSSProperties } from 'react';
import { ADHERENCE_ALERT } from '../core/alerts';
import { Chip } from '../ui/components';
import { useApp } from '../ui/state';
import { adherence, habits, remindersIcs } from './adherence';
import { SlotIcon } from './SlotIcon';

export function AdherenceCard() {
  const { medicines, doses } = useApp();
  if (!medicines.length) return null;
  const a = adherence(medicines, doses);
  const h = habits(medicines, doses);
  const level = a.pct === undefined ? 'learning' : a.pct < ADHERENCE_ALERT || a.missedInARow >= 3 ? 'check' : a.pct < 90 ? 'watch' : 'ok';

  const download = () => {
    const blob = new Blob([remindersIcs(medicines, h)], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'medicine-reminders.ics';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="card stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>Last 7 days</h2>
        <Chip level={level}>{a.pct === undefined ? 'Nothing due yet' : `${a.taken} of ${a.due} doses taken`}</Chip>
      </div>
      <div className="row" style={{ alignItems: 'baseline', gap: 20 }}>
        <span className="big-number" style={{ color: 'var(--meds)' }}>{a.pct === undefined ? '–' : `${Math.round(a.pct)}%`}</span>
        {a.missedInARow > 0 && <span className="muted">{a.missedInARow} missed in a row</span>}
      </div>
      <div>
        <h3>Reminders, adjusted to each habit</h3>
        <p className="muted small" style={{ marginTop: 0 }}>
          A time of day that keeps being missed gets more reminders, like spaced repetition for a habit.
        </p>
        {h.map((x) => (
          <div key={x.slot} className="row" style={{ borderTop: '1px solid var(--line)', padding: '10px 0' }}>
            <SlotIcon slot={x.slot} size={30} />
            <div className="meter" style={{ flex: 1, minWidth: 100, '--c': 'var(--meds)' } as CSSProperties}>
              <i style={{ '--w': `${Math.round(x.recall * 100)}%` } as CSSProperties} />
            </div>
            <span className="small" style={{ minWidth: 130, textAlign: 'right' }}>
              {Math.round(x.recall * 100)}% likely · {x.reminders} reminder{x.reminders > 1 ? 's' : ''}
            </span>
          </div>
        ))}
      </div>
      <button className="btn ghost" onClick={download}>
        <CalendarPlus size={22} /> Add reminders to the phone calendar
      </button>
    </div>
  );
}
