import { ArrowRight, BellRing, HandHeart, LineChart, ShieldCheck, Sparkles, UserPlus, WifiOff } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { loadDemo } from '../care/demo';
import type { Track } from '../core/types';
import { TRACK_ICON } from './icons';
import { useApp } from './state';

const TRACK_CARDS: { id: Track; no: string; title: string; does: string }[] = [
  { id: 'voice', no: '01', title: 'Voice as a vital sign', does: 'A 30-second voice note. Pace, pauses, pitch and breathiness, compared with their usual voice.' },
  { id: 'meds', no: '02', title: "Care for patients who can't read", does: 'Pills as pictures, time of day as the sky, instructions in a family voice. Tap ✓ or ✗.' },
  { id: 'pain', no: '03', title: "Health for those who can't speak up", does: 'The camera reads pain in the face and the mic hears moaning, measured from their resting face.' },
  { id: 'move', no: '04', title: 'Catching injuries before they happen', does: 'Five stand-ups from a chair plus standing sway. Slower or shakier than usual means fall risk.' },
];

const STEPS = [
  { icon: <UserPlus size={22} />, title: 'Learn their normal', text: 'A week of short daily checks sets one person’s own baseline.' },
  { icon: <LineChart size={22} />, title: 'Compare every check', text: 'Each reading is scored against that baseline, not a population average.' },
  { icon: <BellRing size={22} />, title: 'Alert only on repeats', text: 'A change on 2 of the last 3 checks reaches the caregiver, with the reason in plain words.' },
];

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
        <div className="hero-inner">
          <span className="hero-badge"><HandHeart size={16} aria-hidden /> HealthTech Buildathon · all 4 tracks</span>
          <h1>Notice when someone drifts from <em>their own</em> normal.</h1>
          <p>
            Baseline is an offline care companion for older people, people who can’t read and people who can’t say they
            are in pain. Four quick checks a day, and a plain-words alert for the family when something changes.
          </p>
          <div className="hero-cta">
            <button className="btn big cta" onClick={demo} disabled={loading}>
              <Sparkles size={22} /> {loading ? 'Loading demo…' : 'Try the demo'}
            </button>
            <button className="btn big ghost-light" onClick={setup}>
              Set up a person <ArrowRight size={22} />
            </button>
          </div>
          <p className="hero-note">The demo loads a made-up patient with three weeks of history. Nothing leaves this device.</p>
        </div>
      </section>

      <section className="land-section">
        <h2>Four tracks, one baseline</h2>
        <div className="track-cards">
          {TRACK_CARDS.map((t) => (
            <a key={t.id} className="track-card" href={`#/${t.id}`} style={{ '--c': `var(--${t.id})` } as CSSProperties}>
              <div className="track-card-top">
                <span className="track-icon" aria-hidden>{TRACK_ICON[t.id]}</span>
                <span className="track-no">{t.no}</span>
              </div>
              <h3>{t.title}</h3>
              <p>{t.does}</p>
              <span className="track-go">Open <ArrowRight size={16} aria-hidden /></span>
            </a>
          ))}
        </div>
      </section>

      <section className="land-section">
        <h2>How it works</h2>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="step-icon" aria-hidden>{s.icon}</span>
              <div>
                <h3><span className="step-no">{i + 1}</span>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="land-section trust">
        <div><WifiOff size={22} aria-hidden /><span><b>Works offline</b> after the first visit</span></div>
        <div><ShieldCheck size={22} aria-hidden /><span><b>Private:</b> no account, nothing uploaded</span></div>
        <div><HandHeart size={22} aria-hidden /><span><b>Patient mode</b> needs no reading at all</span></div>
      </section>
    </main>
  );
}
