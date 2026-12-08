import { HeartPulse, Play, RotateCcw, ScanFace, Square, Video } from 'lucide-react';
import { useRef, useState, type CSSProperties } from 'react';
import { addReading, getValue, setValue } from '../core/storage';
import type { Reading } from '../core/types';
import { Chip, PageHead } from '../ui/components';
import { ResultCard } from '../ui/ResultCard';
import { speak } from '../ui/speak';
import { useApp } from '../ui/state';
import { decodeFile } from '../voice/analyse';
import { startRecording, type Recorder } from '../voice/recorder';
import { useCameraLoop } from '../vision/camera';
import { getFaceLandmarker } from '../vision/mediapipe';
import { actionUnits, averageBlend, PainSession, type ActionUnits, type Blend } from './pspi';
import { vocalDistress } from './vocal';

const REST_MS = 4000;
const WATCH_MS = 20000;

type Phase = 'idle' | 'loading' | 'rest' | 'watch' | 'done';

const toBlend = (cats: { categoryName: string; score: number }[]): Blend =>
  Object.fromEntries(cats.map((c) => [c.categoryName, c.score]));

export function PainPage() {
  const { patient, readings, refresh, mode } = useApp();
  const [phase, setPhase] = useState<Phase>('idle');
  const [live, setLive] = useState(0);
  const [au, setAu] = useState<ActionUnits | null>(null);
  const [left, setLeft] = useState(0);
  const [msg, setMsg] = useState('');
  const [result, setResult] = useState<Reading | null>(null);
  const session = useRef<PainSession | null>(null);
  const restFrames = useRef<Blend[]>([]);
  const phaseStart = useRef(0);
  const seen = useRef({ frames: 0, faces: 0 });
  const mic = useRef<Recorder | null>(null);
  const fileAudio = useRef<File | null>(null);
  const faceRef = useRef<Awaited<ReturnType<typeof getFaceLandmarker>> | null>(null);
  const phaseRef = useRef<Phase>('idle');
  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const cam = useCameraLoop((video, t) => {
    const lm = faceRef.current;
    const p = phaseRef.current;
    if (!lm || (p !== 'rest' && p !== 'watch')) return;
    const res = lm.detectForVideo(video, t);
    seen.current.frames++;
    const cats = res.faceBlendshapes?.[0]?.categories;
    const elapsed = t - phaseStart.current;
    if (cats) {
      seen.current.faces++;
      const b = toBlend(cats);
      if (p === 'rest') restFrames.current.push(b);
      else {
        setLive(session.current!.add(b, t));
        setAu(actionUnits(b, session.current!.rest));
      }
    }
    if (p === 'rest') {
      setLeft(Math.ceil((REST_MS - elapsed) / 1000));
      if (elapsed >= REST_MS) void beginWatch(averageBlend(restFrames.current), true);
    } else {
      setLeft(Math.ceil((WATCH_MS - elapsed) / 1000));
      if (elapsed >= WATCH_MS) void finish();
    }
  });

  async function begin(source: 'camera' | File, relearn = false) {
    setMsg('');
    setResult(null);
    go('loading');
    try {
      faceRef.current = await getFaceLandmarker();
    } catch {
      setMsg('The face model could not be loaded. Open the app once with internet so it can be saved for offline use.');
      go('idle');
      return;
    }
    seen.current = { frames: 0, faces: 0 };
    if (source === 'camera') {
      await cam.startCamera('user');
      try {
        mic.current = await startRecording(() => {});
      } catch {
        mic.current = null; // the face still works without the microphone
      }
      fileAudio.current = null;
    } else {
      fileAudio.current = source;
      await cam.startFile(source);
    }
    const rest = relearn ? undefined : await getValue<Blend>('painRest');
    if (rest) await beginWatch(rest, false);
    else {
      restFrames.current = [];
      phaseStart.current = performance.now();
      speak('Please look at the screen and stay calm for a few seconds.', patient?.voiceLang);
      go('rest');
    }
  }

  async function beginWatch(rest: Blend, learned: boolean) {
    if (learned) await setValue('painRest', rest);
    session.current = new PainSession(rest);
    phaseStart.current = performance.now();
    go('watch');
  }

  async function finish() {
    if (phaseRef.current !== 'watch') return;
    go('done');
    cam.stop();
    let vocal = 0;
    try {
      if (mic.current) {
        const r = mic.current.stop();
        vocal = vocalDistress(r.samples, r.sampleRate).index;
      } else if (fileAudio.current) {
        const a = await decodeFile(fileAudio.current).catch(() => null);
        if (a) vocal = vocalDistress(a.samples, a.sampleRate).index;
      }
    } finally {
      mic.current = null;
    }
    const s = session.current!;
    if (seen.current.faces < Math.max(10, seen.current.frames * 0.4)) {
      setMsg('The face was not visible enough. Try again with the face well lit and facing the phone.');
      go('idle');
      return;
    }
    const reading = await addReading({ track: 'pain', at: Date.now(), metrics: { pspi: s.score(), vocalDistress: vocal } });
    await refresh();
    setResult(reading);
  }

  const cancel = () => {
    cam.stop();
    mic.current?.cancel();
    mic.current = null;
    go('idle');
  };

  const running = phase === 'rest' || phase === 'watch';
  const colour = live >= 6 ? 'var(--flag)' : live >= 3 ? 'var(--watch)' : 'var(--ok)';
  return (
    <main className="page">
      <PageHead icon={<HeartPulse size={30} />} title="Pain watch" colour="var(--pain)"
        say="Pain check. Please look at the phone for twenty seconds."
        sub="For someone who cannot say they are in pain. The camera reads facial signs of pain and the microphone listens for moaning." />
      <div className="grid2">
        <div className="stack">
          <div className="video-box">
            <video ref={cam.videoRef} playsInline muted />
            {!running && (
              <div className="overlay-msg">
                {phase === 'loading' ? 'Loading the face model…' : <ScanFace size={72} opacity={0.5} />}
              </div>
            )}
          </div>
          {running && (
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <Chip level={phase === 'rest' ? 'learning' : 'normal'}>
                {phase === 'rest' ? `Learning the resting face · ${Math.max(0, left)}` : `Watching · ${Math.max(0, left)} s`}
              </Chip>
              <button className="btn ghost" onClick={cancel}><Square size={20} /> Stop</button>
            </div>
          )}
          {!running && phase !== 'loading' && (
            <div className="row">
              <button className="btn big" style={{ background: 'var(--pain)', flex: 1 }} onClick={() => void begin('camera')}>
                <Play size={30} /> Start
              </button>
              {mode === 'caregiver' && (
                <>
                  <label className="btn ghost" style={{ cursor: 'pointer' }}>
                    <Video size={22} /> Use a video
                    <input type="file" accept="video/*" hidden onChange={(e) => e.target.files?.[0] && void begin(e.target.files[0])} />
                  </label>
                  <button className="btn ghost" onClick={() => void begin('camera', true)}><RotateCcw size={20} /> Re-learn resting face</button>
                </>
              )}
            </div>
          )}
          {msg && <p className="note" role="alert">{msg}</p>}
        </div>

        {result && mode === 'caregiver' ? (
          <ResultCard reading={result} history={readings} colour="var(--pain)" />
        ) : (
          <div className="card stack" style={{ '--c': colour } as CSSProperties}>
            <h2>Facial pain score</h2>
            <div className="row" style={{ alignItems: 'baseline' }}>
              <span className="big-number" style={{ color: colour }}>
                {result ? result.metrics.pspi.toFixed(1) : phase === 'watch' ? live.toFixed(1) : '–'}
              </span>
              <span className="muted">of 16</span>
            </div>
            <div className="meter"><i style={{ '--w': `${(Math.min(16, result ? result.metrics.pspi : live) / 16) * 100}%` } as CSSProperties} /></div>
            {au && phase === 'watch' && (
              <div className="metrics small">
                {([
                  ['Brow lowered', au.au4],
                  ['Eyes tightened', Math.max(au.au6, au.au7)],
                  ['Nose or lip raised', Math.max(au.au9, au.au10)],
                ] as const).map(([k, v]) => (
                  <div className="metric" key={k}>
                    <span>{k}</span>
                    <span className="metric-value">{v.toFixed(1)} / 5</span>
                  </div>
                ))}
              </div>
            )}
            <p className="muted small" style={{ margin: 0 }}>
              PSPI (Prkachin and Solomon Pain Intensity) adds up brow lowering, eye tightening, nose wrinkling or
              upper-lip raising, and eyes held shut. Each is measured from this person's own resting face.
            </p>
            {result && mode !== 'caregiver' && <p style={{ fontWeight: 700 }}>Saved for the caregiver.</p>}
          </div>
        )}
      </div>
    </main>
  );
}
