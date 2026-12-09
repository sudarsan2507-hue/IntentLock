import NumberFlow from '@number-flow/react';
import { CloudDownload, CloudOff, Download, Info, RotateCcw, TriangleAlert, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { assess } from '../core/alerts';
import { compareReading, DAY, referenceReadings, robustBaseline } from '../core/baseline';
import { formatValue, metricById, TRACKS } from '../core/metrics';
import { clearAll, dayKey } from '../core/storage';
import type { Reading, Track } from '../core/types';
import { adherence } from '../meds/adherence';
import { Chip, LEVEL_TEXT, Sparkline } from '../ui/components';
import { TRACK_ICON } from '../ui/icons';
import { modelsCached, saveForOffline } from '../ui/offline';
import { useApp } from '../ui/state';
import { Setup } from './Setup';

/** The two numbers that best summarise each track on the dashboard. */
const KEY: Record<Exclude<Track, 'meds'>, string[]> = {
  voice: ['speechRate', 'pauseRatio'],
  pain: ['pspi', 'vocalDistress'],
  move: ['sts5', 'sway'],
};

const ago = (t: number) => {
  const d = Math.floor((Date.now() - t) / DAY);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  return `${d} days ago`;
};

const fmt = formatValue;

const WORST = ['learning', 'normal', 'watch', 'flag'];

export function Dashboard() {
  const { patient, readings, medicines, doses, refresh } = useApp();
  const [editing, setEditing] = useState(false);

  const med = useMemo(() => (medicines.length ? adherence(medicines, doses) : undefined), [medicines, doses]);
  const result = useMemo(
    () => assess(readings, med ? { adherence7d: med.pct, missedInARow: med.missedInARow } : undefined),
    [readings, med],
  );
  const medSeries = useMemo(() => {
    if (!medicines.length) return [];
    const out: number[] = [];
    for (let i = 13; i >= 0; i--) {
      const end = new Date(Date.now() - i * DAY);
      end.setHours(23, 59, 0, 0);
      const a = adherence(medicines, doses, Math.min(end.getTime(), Date.now()), 1);
      if (a.pct !== undefined) out.push(a.pct);
    }
    return out;
  }, [medicines, doses]);

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), patient, readings, medicines: medicines.map(({ photo: _p, ...m }) => m), doses }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baseline-${(patient?.name ?? 'patient').toLowerCase().replace(/\W+/g, '-')}-${dayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!patient || editing) return <main className="page"><Setup onDone={() => setEditing(false)} /></main>;

  const banner = result.level;
  const headline = {
    learning: `Learning ${patient.name}'s normal`,
    ok: `${patient.name} is as usual`,
    watch: 'Something changed once. Keep an eye on it.',
    check: `Please check on ${patient.name}`,
    urgent: `Check on ${patient.name} today`,
  }[banner];

  return (
    <main className="page stack">
      <div className={`card lv-${banner}`} style={{ borderLeft: '10px solid var(--c)' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row">
            {banner === 'check' || banner === 'urgent' ? <TriangleAlert size={30} color="var(--c)" /> : <Info size={30} color="var(--c)" />}
            <h2 style={{ margin: 0, fontSize: 24 }}>{headline}</h2>
          </div>
          <Chip level={banner}>{LEVEL_TEXT[banner]}</Chip>
        </div>
        {result.reasons.length > 0 ? (
          <ul style={{ margin: '12px 0 0', paddingLeft: 22, lineHeight: 1.6 }}>
            {result.reasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
        ) : (
          <p className="muted" style={{ marginBottom: 0 }}>
            {banner === 'learning'
              ? 'After five check-ins on a track, each new one is compared with their own usual.'
              : 'Every check is within their usual range.'}
          </p>
        )}
        {readings.some((r) => r.demo) && (
          <p className="note" style={{ marginTop: 12 }}>
            This is a made-up demo patient with three weeks of history. Use “Start over” below to set up a real person.
          </p>
        )}
        {result.notes.map((n) => <p key={n} className="muted small" style={{ margin: '8px 0 0' }}>{n}</p>)}
        <p className="muted small" style={{ margin: '10px 0 0' }}>
          An alert needs a change on at least two of the last three checks, so one bad day does not raise it.
        </p>
      </div>

      <div className="grid2">
        {TRACKS.map((t) => {
          const style = { '--c': t.colour } as CSSProperties;
          if (t.id === 'meds') {
            return (
              <a key={t.id} href="#/meds" className="card" style={{ ...style, color: 'inherit', textDecoration: 'none' }}>
                <TrackHead track={t.id} title={t.title} sub={medicines.length ? `${medicines.length} medicine${medicines.length > 1 ? 's' : ''}` : 'Not set up'} />
                {med?.pct !== undefined ? (
                  <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
                    <div>
                      <div style={{ fontSize: 30, fontWeight: 700 }}><NumberFlow value={Math.round(med.pct)} suffix="%" /></div>
                      <div className="muted small">doses taken, last 7 days</div>
                    </div>
                    <Sparkline values={medSeries} usual={100} spread={5} colour={t.colour} />
                  </div>
                ) : <p className="muted">Add their medicines to start tracking.</p>}
              </a>
            );
          }
          const mine = readings.filter((r) => r.track === t.id);
          const last = mine[mine.length - 1];
          const comps = last ? compareReading(last, readings) : [];
          const worst = comps.reduce((w, c) => (WORST.indexOf(c.level) > WORST.indexOf(w) ? c.level : w), 'learning');
          return (
            <a key={t.id} href={`#/${t.id}`} className="card" style={{ ...style, color: 'inherit', textDecoration: 'none' }}>
              <TrackHead track={t.id} title={t.title} sub={last ? `Last check ${ago(last.at)} · ${mine.length} in total` : 'No checks yet'}
                chip={last ? <Chip level={worst}>{LEVEL_TEXT[worst]}</Chip> : undefined} />
              {last ? KEY[t.id].filter((m) => last.metrics[m] !== undefined).map((m) => (
                <MetricLine key={m} metric={m} reading={last} history={readings} colour={t.colour} />
              )) : <p className="muted">Tap to do the first one.</p>}
            </a>
          );
        })}
      </div>

      <div className="row">
        <OfflineButton />
        <button className="btn ghost" onClick={exportData}><Download size={20} /> Export for a doctor</button>
        <button className="btn ghost" onClick={() => setEditing(true)}><UserRound size={20} /> Edit {patient.name}</button>
        <button className="btn ghost" onClick={async () => {
          if (confirm('Delete every check, medicine and setting on this phone?')) {
            await clearAll();
            await refresh();
          }
        }}><RotateCcw size={20} /> Start over</button>
      </div>
    </main>
  );
}

function TrackHead({ track, title, sub, chip }: { track: Track; title: string; sub: string; chip?: ReactNode }) {
  return (
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <div className="row">
        <span className="page-icon" style={{ width: 48, height: 48 }} aria-hidden>{TRACK_ICON[track]}</span>
        <div>
          <h3>{title}</h3>
          <div className="muted small">{sub}</div>
        </div>
      </div>
      {chip}
    </div>
  );
}

function MetricLine({ metric, reading, history, colour }: { metric: string; reading: Reading; history: Reading[]; colour: string }) {
  const series = history.filter((r) => r.track === reading.track && r.metrics[metric] !== undefined).slice(-20);
  const base = robustBaseline(metric, referenceReadings(history, reading.track, reading.at).map((r) => r.metrics[metric]).filter((v) => v !== undefined));
  return (
    <div className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 10, marginTop: 10 }}>
      <div>
        <div className="small">{metricById[metric]?.label}</div>
        <div style={{ fontWeight: 700 }}>
          {fmt(metric, reading.metrics[metric])}
          {base && <span className="muted small" style={{ fontWeight: 400 }}> · usual {fmt(metric, base.centre)}</span>}
        </div>
      </div>
      <Sparkline values={series.map((r) => r.metrics[metric])} usual={base?.centre} spread={base?.spread} colour={colour} width={170} />
    </div>
  );
}

function OfflineButton() {
  const [state, setState] = useState<'checking' | 'missing' | 'saving' | 'ready' | 'error'>('checking');
  const [progress, setProgress] = useState('');
  useEffect(() => {
    void modelsCached().then((ok) => setState(ok ? 'ready' : 'missing'));
  }, []);
  if (state === 'ready') return <span className="chip lv-ok" style={{ minHeight: 56, padding: '0 18px' }}><CloudOff size={18} /> Ready to use offline</span>;
  return (
    <button className="btn ghost" disabled={state === 'saving' || state === 'checking'} onClick={async () => {
      setState('saving');
      try {
        await saveForOffline((d, t) => setProgress(`${d} of ${t}`));
        setState((await modelsCached()) ? 'ready' : 'error');
      } catch {
        setState('error');
      }
    }}>
      <CloudDownload size={20} />
      {state === 'saving' ? `Saving ${progress}…` : state === 'error' ? 'Saving failed, try again' : 'Save for offline use (25 MB)'}
    </button>
  );
}
