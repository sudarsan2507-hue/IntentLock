import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getDoses, getMedicines, getPatient, getReadings } from '../core/storage';
import type { DoseLog, Medicine, Patient, Reading } from '../core/types';

export type Mode = 'patient' | 'caregiver';

interface AppState {
  ready: boolean;
  patient?: Patient;
  readings: Reading[];
  medicines: Medicine[];
  doses: DoseLog[];
  mode: Mode;
  setMode: (m: Mode) => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

const MODE_KEY = 'baseline-mode';
const readMode = (): Mode => {
  try {
    return localStorage.getItem(MODE_KEY) === 'caregiver' ? 'caregiver' : 'patient';
  } catch {
    return 'patient';
  }
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [patient, setPatient] = useState<Patient>();
  const [readings, setReadings] = useState<Reading[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [doses, setDoses] = useState<DoseLog[]>([]);
  const [mode, setModeState] = useState<Mode>(readMode);

  const refresh = useCallback(async () => {
    const [p, r, m, d] = await Promise.all([getPatient(), getReadings(), getMedicines(), getDoses()]);
    setPatient(p);
    setReadings(r);
    setMedicines(m);
    setDoses(d);
    setReady(true);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setMode = (m: Mode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* private browsing: the choice just isn't remembered */
    }
  };

  return (
    <Ctx.Provider value={{ ready, patient, readings, medicines, doses, mode, setMode, refresh }}>{children}</Ctx.Provider>
  );
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}

/** Tiny hash router: #/voice, #/meds and so on. Works on GitHub Pages with no server config. */
export function useRoute(): [string, (to: string) => void] {
  const read = () => window.location.hash.replace(/^#\/?/, '') || '';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return [route, (to: string) => (window.location.hash = `/${to}`)];
}
