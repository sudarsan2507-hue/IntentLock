import { ArrowRight, ArrowUpRight, Check, X } from 'lucide-react';
import { motion, useInView, type Variants } from 'motion/react';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { loadDemo } from '../care/demo';
import type { Track } from '../core/types';
import { BaselineStory } from './BaselineStory';
import { useApp } from './state';

const EASE = [0.22, 1, 0.36, 1] as const;

const HEADLINE = ['Notice', 'when', 'someone', 'drifts', 'from', 'their', 'own', 'normal.'];
const word: Variants = {
  hidden: { opacity: 0, y: '0.4em', filter: 'blur(8px)' },
  show: (i: number) => ({ opacity: 1, y: 0, filter: 'blur(0px)', transition: { delay: 0.08 + i * 0.06, duration: 0.7, ease: EASE } }),
};
const rise: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: (d: number = 0) => ({ opacity: 1, y: 0, transition: { delay: d, duration: 0.7, ease: EASE } }),
};

/* Small pictures of what each check actually measures, played once when they scroll into view. */
const BARS = [6, 10, 16, 9, 22, 28, 18, 12, 26, 30, 20, 8, 4, 14, 24, 19, 27, 15, 9, 21, 25, 11, 6, 17];
function VoiceViz({ on }: { on: boolean }) {
  return (
    <div className="viz viz-voice" aria-hidden>
      {BARS.map((h, i) => (
        <motion.i key={i} style={{ height: h * 1.6 }} initial={{ scaleY: 0.1, opacity: 0.3 }}
          animate={on ? { scaleY: 1, opacity: 1 } : {}} transition={{ delay: i * 0.025, duration: 0.5, ease: EASE }} />
      ))}
    </div>
  );
}
function MedsViz({ on }: { on: boolean }) {
  const days = [true, true, true, false, true, false, false];
  return (
    <div className="viz viz-meds" aria-hidden>
      {days.map((ok, i) => (
        <motion.span key={i} className={ok ? 'ok' : 'miss'} initial={{ scale: 0, rotate: -30 }}
          animate={on ? { scale: 1, rotate: 0 } : {}} transition={{ delay: i * 0.09, type: 'spring', stiffness: 420, damping: 18 }}>
          {ok ? <Check size={16} strokeWidth={3} /> : <X size={16} strokeWidth={3} />}
        </motion.span>
      ))}
    </div>
  );
}
function MeterViz({ on, usual, today, max, unit }: { on: boolean; usual: number; today: number; max: number; unit: string }) {
  return (
    <div className="viz viz-meter" aria-hidden>
      <div className="viz-track">
        <span className="viz-usual" style={{ left: `${(usual / max) * 100}%` }} />
        <motion.span className="viz-fill" initial={{ width: 0 }} animate={on ? { width: `${(today / max) * 100}%` } : {}}
          transition={{ duration: 1.1, ease: EASE, delay: 0.15 }} />
      </div>
      <div className="viz-legend"><span>usual {usual}{unit}</span><b>today {today}{unit}</b></div>
    </div>
  );
}

const TRACK_ROWS: { id: Track; no: string; title: string; does: string; viz: (on: boolean) => ReactNode }[] = [
  { id: 'voice', no: '01', title: 'Voice as a vital sign',
    does: 'Thirty seconds of everyday talk. Pace, pauses, pitch and breathiness, never the words.',
    viz: (on) => <VoiceViz on={on} /> },
  { id: 'meds', no: '02', title: 'Care for patients who can’t read',
    does: 'Pills drawn as they look, the time of day as the sky, instructions in a family member’s voice.',
    viz: (on) => <MedsViz on={on} /> },
  { id: 'pain', no: '03', title: 'Health for those who can’t speak up',
    does: 'The camera reads a grimace against their resting face; the microphone listens for moaning.',
    viz: (on) => <MeterViz on={on} usual={0.7} today={3.4} max={8} unit="" /> },
  { id: 'move', no: '04', title: 'Catching injuries before they happen',
    does: 'Five stand-ups from a chair and thirty seconds of standing still. Slower or shakier means fall risk.',
    viz: (on) => <MeterViz on={on} usual={10.7} today={13} max={16} unit=" s" /> },
];

function TrackRow({ row, index }: { row: (typeof TRACK_ROWS)[number]; index: number }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const on = useInView(ref, { once: true, amount: 0.5 });
  return (
    <motion.a ref={ref} href={`#/${row.id}`} className="track-row" style={{ '--c': `var(--${row.id})` } as CSSProperties}
      variants={rise} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }} custom={index * 0.05}>
      <span className="track-row-no">{row.no}</span>
      <div className="track-row-text">
        <h3>{row.title}</h3>
        <p>{row.does}</p>
      </div>
      <div className="track-row-viz">{row.viz(on)}</div>
      <ArrowUpRight className="track-row-go" size={26} aria-hidden />
    </motion.a>
  );
}

export function Landing() {
  const { setMode, refresh } = useApp();
  const [loading, setLoading] = useState(false);

  const demo = async () => {
    setLoading(true);
    await loadDemo();
    await refresh();
    setMode('caregiver');
    location.hash = '#/';
  };
  const setup = () => {
    setMode('caregiver');
    location.hash = '#/setup';
  };

  return (
    <main className="landing">
      <section className="hero">
        <div className="hero-copy">
          <motion.p className="eyebrow" variants={rise} initial="hidden" animate="show">Baseline · offline care companion</motion.p>
          <h1 aria-label={HEADLINE.join(' ')}>
            {HEADLINE.map((w, i) => (
              <motion.span key={i} className={i === 5 || i === 6 ? 'accent' : undefined} variants={word} initial="hidden"
                animate="show" custom={i} aria-hidden>
                {w}{' '}
              </motion.span>
            ))}
          </h1>
          <motion.p className="lede" variants={rise} initial="hidden" animate="show" custom={0.55}>
            One person’s voice, medicines, face and footing, checked for a minute a day and compared only with
            themselves. The family hears about it when a change repeats, in plain words.
          </motion.p>
          <motion.div className="hero-cta" variants={rise} initial="hidden" animate="show" custom={0.7}>
            <motion.button className="btn big cta" onClick={demo} disabled={loading} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
              {loading ? 'Loading…' : 'See the three-week demo'} <ArrowRight size={20} />
            </motion.button>
            <button className="btn big link-btn" onClick={setup}>Set up a person</button>
          </motion.div>
          <motion.p className="fine" variants={rise} initial="hidden" animate="show" custom={0.85}>
            Works offline · nothing leaves the phone · patient screens need no reading
          </motion.p>
        </div>
        <motion.div className="hero-visual" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.9, ease: EASE }}>
          <BaselineStory />
        </motion.div>
      </section>

      <section className="tracks">
        <motion.h2 variants={rise} initial="hidden" whileInView="show" viewport={{ once: true }}>
          Four checks. <span className="muted">One baseline.</span>
        </motion.h2>
        <div className="track-list">
          {TRACK_ROWS.map((row, i) => <TrackRow key={row.id} row={row} index={i} />)}
        </div>
      </section>
    </main>
  );
}
