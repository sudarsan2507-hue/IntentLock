import { ArrowLeft, Volume2 } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { ewma } from '../core/baseline';
import { speak } from './speak';
import { useApp } from './state';

export function PageHead({
  icon, title, sub, colour, say, back = true,
}: { icon: ReactNode; title: string; sub?: string; colour: string; say?: string; back?: boolean }) {
  const { patient } = useApp();
  return (
    <div className="page-head" style={{ '--c': colour } as CSSProperties}>
      {back && (
        <a className="icon-btn" href="#/" aria-label="Back to home">
          <ArrowLeft size={26} />
        </a>
      )}
      <div className="page-icon" aria-hidden>{icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {say && (
        <button className="icon-btn" onClick={() => speak(say, patient?.voiceLang)} aria-label="Read this aloud">
          <Volume2 size={24} />
        </button>
      )}
    </div>
  );
}

export function Chip({ level, children }: { level: string; children: ReactNode }) {
  return <span className={`chip lv-${level}`}>{children}</span>;
}

export const LEVEL_TEXT: Record<string, string> = {
  learning: 'Learning their normal',
  normal: 'As usual',
  ok: 'As usual',
  watch: 'Keep an eye on it',
  flag: 'Changed',
  check: 'Please check on them',
  urgent: 'Check on them today',
};

/** A small trend line with the person's usual range shaded. */
export function Sparkline({
  values, usual, spread, colour, width = 220, height = 54,
}: { values: number[]; usual?: number; spread?: number; colour: string; width?: number; height?: number }) {
  if (values.length < 2) return <svg width={width} height={height} aria-hidden />;
  const smooth = ewma(values, 0.4);
  const all = [...values, ...(usual !== undefined && spread ? [usual - 2 * spread, usual + 2 * spread] : [])];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const pad = (hi - lo) * 0.12 || 1;
  const y = (v: number) => height - 4 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (height - 8);
  const x = (i: number) => 4 + (i / (values.length - 1)) * (width - 8);
  const line = smooth.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Trend">
      {usual !== undefined && spread && (
        <rect x={0} width={width} y={y(usual + 2 * spread)} height={Math.max(1, y(usual - 2 * spread) - y(usual + 2 * spread))}
          fill={colour} opacity={0.1} rx={6} />
      )}
      {usual !== undefined && <line x1={0} x2={width} y1={y(usual)} y2={y(usual)} stroke={colour} strokeDasharray="4 4" opacity={0.5} />}
      {values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={2.2} fill={colour} opacity={0.35} />)}
      <path d={line} fill="none" stroke={colour} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={5} fill={colour} />
    </svg>
  );
}
