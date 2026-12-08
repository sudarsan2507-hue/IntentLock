import { HandHeart, Settings, Sparkles, UserRound, Volume2 } from 'lucide-react';
import { loadDemo } from './care/demo';
import type { CSSProperties, ReactNode } from 'react';
import { TRACKS } from './core/metrics';
import type { Track } from './core/types';
import { TRACK_ICON } from './ui/icons';
import { speak } from './ui/speak';
import { AppProvider, useApp, useRoute } from './ui/state';
import { VoicePage } from './voice/VoicePage';
import { MedsPage } from './meds/MedsPage';
import { PainPage } from './pain/PainPage';
import { MovePage } from './move/MovePage';
import { Dashboard } from './care/Dashboard';
import './ui/styles.css';


/** Spoken names for the home tiles, so a person who cannot read can find each one. */
const TILE_SAY: Record<Track, string> = {
  voice: 'Talk to me for thirty seconds',
  meds: 'Your medicines',
  pain: 'Pain check',
  move: 'Stand up test',
};

function Welcome() {
  const { setMode, refresh } = useApp();
  return (
    <div className="card stack" style={{ marginBottom: 18 }}>
      <h2 style={{ fontSize: 26 }}>An offline care companion</h2>
      <p style={{ margin: 0 }}>
        Baseline learns what is normal for one person: their voice, how they take their medicines, their face at rest and
        how they stand up. Then it tells their caregiver, in plain words, when something drifts.
      </p>
      <div className="row">
        <button className="btn" onClick={() => setMode('caregiver')}><Settings size={20} /> Set up a person</button>
        <button className="btn ghost" onClick={async () => { await loadDemo(); await refresh(); setMode('caregiver'); }}>
          <Sparkles size={20} /> See a demo with three weeks of history
        </button>
      </div>
    </div>
  );
}

function Home() {
  const { patient } = useApp();
  return (
    <main className="page">
      {!patient && <Welcome />}
      <div className="tiles">
        {TRACKS.map((t) => (
          <div key={t.id} className="tile-wrap" style={{ '--c': t.colour } as CSSProperties}>
            <a className="tile" href={`#/${t.id}`}>
              <span aria-hidden style={{ transform: 'scale(2)', margin: '18px 0 8px' }}>{TRACK_ICON[t.id]}</span>
              <span className="tile-name">{t.short}</span>
            </a>
            <button
              className="tile-say"
              aria-label={`Read aloud: ${t.short}`}
              onClick={() => speak(TILE_SAY[t.id], patient?.voiceLang)}
            >
              <Volume2 size={20} />
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}

function Placeholder({ name }: { name: string }) {
  return (
    <main className="page">
      <div className="card empty">{name} is coming in the next step.</div>
    </main>
  );
}

function Shell() {
  const { mode, setMode, patient, ready } = useApp();
  const [route] = useRoute();
  let page: ReactNode;
  switch (route) {
    case '':
      page = mode === 'caregiver' ? <Dashboard /> : <Home />;
      break;
    case 'voice':
      page = <VoicePage />;
      break;
    case 'meds':
      page = <MedsPage />;
      break;
    case 'pain':
      page = <PainPage />;
      break;
    case 'move':
      page = <MovePage />;
      break;
    default:
      page = <Placeholder name={route} />;
  }
  return (
    <div className="app">
      <header className="bar">
        <a className="bar-title" href="#/" style={{ color: 'inherit', textDecoration: 'none' }}>
          <HandHeart size={28} aria-hidden />
          Baseline
          {patient && <span className="bar-patient">· {patient.name}</span>}
        </a>
        <div className="mode" role="group" aria-label="Who is using the app">
          <button aria-pressed={mode === 'patient'} onClick={() => setMode('patient')}>
            <UserRound size={18} aria-hidden /> Patient
          </button>
          <button aria-pressed={mode === 'caregiver'} onClick={() => setMode('caregiver')}>
            <Settings size={18} aria-hidden /> Caregiver
          </button>
        </div>
      </header>
      {ready ? page : null}
      <footer className="foot">
        Everything stays on this device. Baseline is a screening aid for caregivers, not a medical device or a diagnosis.
      </footer>
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
