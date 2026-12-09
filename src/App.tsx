import { HandHeart, House, Settings, UserRound, Volume2 } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { MotionConfig, motion } from 'motion/react';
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
import { Landing } from './ui/Landing';
import './ui/styles.css';


/** Spoken names for the home tiles, so a person who cannot read can find each one. */
const TILE_SAY: Record<Track, string> = {
  voice: 'Talk to me for thirty seconds',
  meds: 'Your medicines',
  pain: 'Pain check',
  move: 'Stand up test',
};

function Home() {
  const { patient } = useApp();
  return (
    <main className="page">
      <div className="tiles">
        {TRACKS.map((t) => (
          <motion.div key={t.id} className="tile-wrap" style={{ '--c': t.colour } as CSSProperties}
            initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: TRACKS.indexOf(t) * 0.06, type: 'spring', stiffness: 300, damping: 24 }}>
            <motion.a className="tile" href={`#/${t.id}`} whileTap={{ scale: 0.96 }}>
              <span aria-hidden style={{ transform: 'scale(2)', margin: '18px 0 8px' }}>{TRACK_ICON[t.id]}</span>
              <span className="tile-name">{t.short}</span>
            </motion.a>
            <button
              className="tile-say"
              aria-label={`Read aloud: ${t.short}`}
              onClick={() => speak(TILE_SAY[t.id], patient?.voiceLang)}
            >
              <Volume2 size={20} />
            </button>
          </motion.div>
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

/** Bottom tab bar for phones: every check is one thumb-tap away. */
function TabBar({ route }: { route: string }) {
  const { mode } = useApp();
  const tabs = [
    { id: '', label: mode === 'caregiver' ? 'Overview' : 'Home', icon: <House size={24} aria-hidden />, colour: 'var(--brand)' },
    ...TRACKS.map((t) => ({ id: t.id as string, label: t.short, icon: TRACK_ICON[t.id], colour: t.colour })),
  ];
  return (
    <nav className="tabbar" aria-label="Sections">
      {tabs.map((t) => {
        const on = route === t.id || (t.id === '' && route === 'setup');
        return (
          <a key={t.id || 'home'} href={`#/${t.id}`} className="tab" aria-current={on ? 'page' : undefined}
            style={{ '--c': t.colour } as CSSProperties}>
            <span className="tab-icon">
              {on && <motion.span layoutId="tab-pill" className="tab-pill" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />}
              {t.icon}
            </span>
            <span className="tab-label">{t.label}</span>
          </a>
        );
      })}
    </nav>
  );
}

function Shell() {
  const { mode, setMode, patient, ready } = useApp();
  const [route] = useRoute();
  let page: ReactNode;
  switch (route) {
    case '':
      page = !patient ? <Landing /> : mode === 'caregiver' ? <Dashboard /> : <Home />;
      break;
    case 'setup':
      page = <Dashboard />;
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
          <button aria-pressed={mode === 'patient'} aria-label="Patient mode" onClick={() => setMode('patient')}>
            <UserRound size={18} aria-hidden /> <span className="mode-label">Patient</span>
          </button>
          <button aria-pressed={mode === 'caregiver'} aria-label="Caregiver mode" onClick={() => setMode('caregiver')}>
            <Settings size={18} aria-hidden /> <span className="mode-label">Caregiver</span>
          </button>
        </div>
      </header>
      {ready ? (
        <motion.div key={route || 'home'} className="route" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
          {page}
        </motion.div>
      ) : null}
      {ready && patient && <TabBar route={route} />}
      <footer className="foot">
        Everything stays on this device. Baseline is a screening aid for caregivers, not a medical device or a diagnosis.
      </footer>
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <Shell />
      </AppProvider>
    </MotionConfig>
  );
}
