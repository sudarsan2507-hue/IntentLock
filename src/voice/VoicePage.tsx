import NumberFlow from '@number-flow/react';
import { FileAudio, Mic, Square, ThumbsUp } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { addReading } from '../core/storage';
import type { Reading } from '../core/types';
import { PageHead } from '../ui/components';
import { ResultCard } from '../ui/ResultCard';
import { speak } from '../ui/speak';
import { useApp } from '../ui/state';
import { analyseInWorker, decodeFile } from './analyse';
import { voiceMetrics } from './features';
import { startRecording, type Recorder } from './recorder';

const SECONDS = 30;
const PROMPT = 'Please talk to me for thirty seconds. Tell me about your day, or what you ate today.';

type Phase = { k: 'idle' } | { k: 'recording'; left: number } | { k: 'analysing' } | { k: 'done'; reading: Reading } | { k: 'error'; msg: string };

export function VoicePage() {
  const { patient, readings, refresh, mode } = useApp();
  const [phase, setPhase] = useState<Phase>({ k: 'idle' });
  const [level, setLevel] = useState(0);
  const rec = useRef<Recorder | null>(null);
  const timer = useRef<number>(0);

  useEffect(() => () => {
    window.clearInterval(timer.current);
    rec.current?.cancel();
  }, []);

  async function analyse(samples: Float32Array, sampleRate: number) {
    setPhase({ k: 'analysing' });
    try {
      const res = await analyseInWorker(samples, sampleRate);
      if (!res.features) {
        setPhase({ k: 'error', msg: res.problem ?? 'Could not analyse the recording.' });
        speak(res.problem ?? 'Please try again.', patient?.voiceLang);
        return;
      }
      const reading = await addReading({ track: 'voice', at: Date.now(), metrics: voiceMetrics(res.features) });
      await refresh();
      setPhase({ k: 'done', reading });
      speak('Thank you. That is done.', patient?.voiceLang);
    } catch (e) {
      setPhase({ k: 'error', msg: (e as Error).message });
    }
  }

  async function start() {
    try {
      rec.current = await startRecording((rms) => setLevel(Math.min(1, rms * 8)));
    } catch {
      setPhase({ k: 'error', msg: 'The microphone could not be opened. Allow microphone access and try again.' });
      return;
    }
    const startedAt = Date.now();
    setPhase({ k: 'recording', left: SECONDS });
    timer.current = window.setInterval(() => {
      const left = SECONDS - Math.floor((Date.now() - startedAt) / 1000);
      if (left <= 0) void stop();
      else setPhase({ k: 'recording', left });
    }, 250);
  }

  async function stop() {
    window.clearInterval(timer.current);
    const r = rec.current?.stop();
    rec.current = null;
    setLevel(0);
    if (r) await analyse(r.samples, r.sampleRate);
  }

  async function fromFile(file?: File) {
    if (!file) return;
    try {
      const { samples, sampleRate } = await decodeFile(file);
      await analyse(samples, sampleRate);
    } catch {
      setPhase({ k: 'error', msg: 'That file could not be read as audio.' });
    }
  }

  const recording = phase.k === 'recording';
  const progress = recording ? 1 - phase.left / SECONDS : phase.k === 'done' ? 1 : 0;
  return (
    <main className="page">
      <PageHead icon={<Mic size={30} />} title="Voice check-in" colour="var(--voice)" say={PROMPT}
        sub="Thirty seconds of everyday talk. Changes in how someone speaks can show up before they feel unwell." />
      <div className="grid2">
        <div className="card stack" style={{ '--c': 'var(--voice)', justifyItems: 'center', textAlign: 'center' } as CSSProperties}>
          <div className="ring-wrap">
          <svg className="ring" viewBox="0 0 120 120" aria-hidden>
            <circle cx="60" cy="60" r="52" fill="none" stroke="color-mix(in srgb, var(--voice) 14%, white)" strokeWidth="10" />
            {progress > 0 && (
              <circle cx="60" cy="60" r="52" fill="none" stroke="var(--voice)" strokeWidth="10" strokeLinecap="round"
                strokeDasharray={`${progress * 326.7} 326.7`} transform="rotate(-90 60 60)" />
            )}
          </svg>
          <div className="ring-num" aria-live="off">
            {phase.k === 'done' ? '✓' : <NumberFlow value={recording ? phase.left : SECONDS} trend={-1} />}
          </div>
          </div>
          <div className="meter" style={{ width: '100%' }}>
            <i style={{ '--w': `${Math.round(level * 100)}%` } as CSSProperties} />
          </div>
          {phase.k === 'idle' || phase.k === 'error' || phase.k === 'done' ? (
            <button className="btn big" style={{ background: 'var(--voice)' }} onClick={() => { speak(PROMPT, patient?.voiceLang); void start(); }}>
              <Mic size={30} /> {phase.k === 'done' ? 'Again' : 'Start'}
            </button>
          ) : recording ? (
            <button className="btn big" style={{ background: 'var(--flag)' }} onClick={() => void stop()}>
              <Square size={26} /> Stop
            </button>
          ) : (
            <p className="muted">Listening back…</p>
          )}
          {phase.k === 'error' && <p className="note" role="alert">{phase.msg}</p>}
          {phase.k === 'done' && (
            <p className="row" style={{ justifyContent: 'center', fontSize: 22, fontWeight: 700 }}>
              <ThumbsUp size={28} color="var(--ok)" /> Thank you
            </p>
          )}
          {mode === 'caregiver' && phase.k !== 'recording' && phase.k !== 'analysing' && (
            <label className="btn ghost" style={{ cursor: 'pointer' }}>
              <FileAudio size={22} /> Analyse a recording
              <input type="file" accept="audio/*" hidden onChange={(e) => void fromFile(e.target.files?.[0])} />
            </label>
          )}
        </div>
        {phase.k === 'done' && mode === 'caregiver' ? (
          <ResultCard reading={phase.reading} history={readings} colour="var(--voice)" />
        ) : phase.k === 'done' ? (
          <div className="card empty">
            <ThumbsUp size={56} color="var(--ok)" />
            <h2 style={{ marginTop: 12 }}>Saved</h2>
            <p>Your caregiver can see how today compares with your usual.</p>
          </div>
        ) : (
          <div className="card">
            <h2>What it listens for</h2>
            <p className="muted small">Not the words. Only how they are said, measured on this phone:</p>
            <ul className="small" style={{ paddingLeft: 20, margin: 0, lineHeight: 1.7 }}>
              <li>Speaking rate and pauses</li>
              <li>How much the pitch moves (a flatter voice)</li>
              <li>Jitter and shimmer: tiny wobbles in each vocal cycle</li>
              <li>Voice clarity (harmonics-to-noise ratio) and loudness</li>
            </ul>
            <p className="note" style={{ marginTop: 14 }}>
              Each one is compared with this person's own voice over the past weeks, not with anyone else's.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
