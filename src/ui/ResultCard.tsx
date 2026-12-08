import type { CSSProperties } from 'react';
import { compareReading } from '../core/baseline';
import { metricById } from '../core/metrics';
import type { Reading } from '../core/types';
import { Chip, LEVEL_TEXT, Sparkline } from './components';

const show = (metric: string, v: number) => {
  const d = metricById[metric];
  if (!d) return v.toFixed(2);
  if (d.unit === '% of time') return `${Math.round(v * 100)}%`;
  return `${v.toFixed(d.digits)} ${d.unit}`;
};

/** Each metric of a reading next to the person's usual value and recent trend. */
export function ResultCard({ reading, history, colour }: { reading: Reading; history: Reading[]; colour: string }) {
  const comps = compareReading(reading, history);
  const past = history.filter((r) => r.track === reading.track && r.at <= reading.at);
  const learning = comps.every((c) => c.level === 'learning');
  return (
    <div className="card" style={{ '--c': colour } as CSSProperties}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>Compared with their usual</h2>
        {learning && <Chip level="learning">{LEVEL_TEXT.learning}</Chip>}
      </div>
      {learning && (
        <p className="muted small">
          Baseline learns this person's normal from their first five check-ins. After that, each new one is compared with it.
        </p>
      )}
      <div className="metrics">
        {comps.map((c) => {
          const def = metricById[c.metric];
          const series = past.map((r) => r.metrics[c.metric]).filter((v) => v !== undefined);
          return (
            <div className="metric" key={c.metric}>
              <span>{def?.label ?? c.metric}</span>
              <span className="metric-value">{show(c.metric, c.value)}</span>
              <div className="metric-usual">
                {c.baseline ? <>usual {show(c.metric, c.baseline.centre)}</> : <>no baseline yet</>}
                {c.level !== 'learning' && <Chip level={c.level}>{LEVEL_TEXT[c.level]}</Chip>}
                <span style={{ marginLeft: 'auto' }}>
                  <Sparkline values={series.slice(-20)} usual={c.baseline?.centre} spread={c.baseline?.spread} colour={colour} width={140} height={34} />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
