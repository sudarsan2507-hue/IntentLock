import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/**
 * The idea of the app in one picture: three weeks of one person's speech rate stay
 * inside their usual band, a single bad day is ignored, and three slower checks in a
 * row raise an alert. Drawn once when it comes into view, with a replay button.
 */
const VALUES = [
  3.95, 3.9, 4.02, 3.88, 3.97, 3.93, 4.05, 3.9, 3.86, 3.99, 3.94, 3.48, 3.96, 3.91, 4.0, 3.89, 3.95, 3.92, 3.98,
  3.9, 3.94, 3.55, 3.44, 3.36,
];
const W = 560;
const H = 300;
const PAD = { l: 18, r: 18, t: 34, b: 40 };
const LO = 3.2;
const HI = 4.2;
const BAND = [3.78, 4.08];
const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / (VALUES.length - 1);
const y = (v: number) => PAD.t + ((HI - v) * (H - PAD.t - PAD.b)) / (HI - LO);
const path = VALUES.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
const SPIKE = 11;
const DRIFT = VALUES.length - 3;
const DRAW = 2.6;
const at = (i: number) => (i / (VALUES.length - 1)) * DRAW;

export function BaselineStory() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const [run, setRun] = useState(0);
  const [alert, setAlert] = useState(false);

  useEffect(() => {
    if (!inView) return;
    setAlert(false);
    const t = window.setTimeout(() => setAlert(true), reduce ? 0 : (DRAW + 0.3) * 1000);
    return () => window.clearTimeout(t);
  }, [inView, run, reduce]);

  const play = inView ? 'on' : 'off';
  return (
    <div className="story" ref={ref}>
      <div className="story-head">
        <span>Speech rate · Lakshmi, 72</span>
        <button className="story-replay" onClick={() => setRun((r) => r + 1)} aria-label="Replay the animation">
          <RotateCcw size={16} />
        </button>
      </div>
      <svg key={run} viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label="Three weeks of speech rate inside the usual band, one low day ignored, then three slower checks in a row raising an alert.">
        <motion.rect x={PAD.l} width={W - PAD.l - PAD.r} y={y(BAND[1])} height={y(BAND[0]) - y(BAND[1])} rx="10"
          fill="var(--band)" initial={{ opacity: 0, scaleX: 0.6 }} animate={play === 'on' ? { opacity: 1, scaleX: 1 } : {}}
          style={{ originX: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
        <motion.text x={PAD.l + 10} y={y(BAND[1]) - 8} className="story-label" initial={{ opacity: 0 }}
          animate={play === 'on' ? { opacity: 1 } : {}} transition={{ delay: 0.5 }}>
          her usual range
        </motion.text>

        <motion.path d={path} fill="none" stroke="var(--ink)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={play === 'on' ? { pathLength: 1 } : {}}
          transition={{ duration: reduce ? 0 : DRAW, ease: 'linear', delay: 0.4 }} />

        {VALUES.map((v, i) => {
          const out = i >= DRIFT;
          const spike = i === SPIKE;
          return (
            <motion.circle key={i} cx={x(i)} cy={y(v)} r={out || spike ? 5.5 : 3.5}
              fill={out ? 'var(--flag)' : spike ? 'var(--watch)' : 'var(--ink)'} stroke="var(--panel)" strokeWidth="2"
              initial={{ scale: 0 }} animate={play === 'on' ? { scale: 1 } : {}}
              transition={{ delay: reduce ? 0 : 0.4 + at(i), type: 'spring', stiffness: 500, damping: 22 }} />
          );
        })}

        <motion.g initial={{ opacity: 0, y: 6 }} animate={play === 'on' ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: reduce ? 0 : 0.6 + at(SPIKE) }}>
          <line x1={x(SPIKE)} x2={x(SPIKE)} y1={y(VALUES[SPIKE]) + 10} y2={H - PAD.b + 6} className="story-tick" />
          <text x={x(SPIKE)} y={H - 12} textAnchor="middle" className="story-label">one bad day · ignored</text>
        </motion.g>
        <motion.g initial={{ opacity: 0, y: 6 }} animate={play === 'on' ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: reduce ? 0 : 0.6 + DRAW }}>
          <line x1={x(DRIFT)} x2={x(VALUES.length - 1)} y1={H - PAD.b + 6} y2={H - PAD.b + 6} className="story-tick flag" />
          <text x={x(VALUES.length - 1)} y={H - 12} textAnchor="end" className="story-label flag">3 in a row</text>
        </motion.g>
      </svg>

      <div className="story-slot">
      <AnimatePresence>
        {alert && (
          <motion.div className="story-alert" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
            <AlertTriangle size={20} aria-hidden />
            <div>
              <b>Check on Lakshmi today</b>
              <span>Speaking slower than usual on 3 of the last 3 checks</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}
