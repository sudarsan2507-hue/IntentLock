import { Activity, PersonStanding, Play, Square, Video } from 'lucide-react';
import { useRef, useState } from 'react';
import { addReading } from '../core/storage';
import type { Reading } from '../core/types';
import { Chip, PageHead } from '../ui/components';
import { ResultCard } from '../ui/ResultCard';
import { speak } from '../ui/speak';
import { useApp } from '../ui/state';
import { useCameraLoop } from '../vision/camera';
import { getPoseLandmarker } from '../vision/mediapipe';
import { analyseSitToStand, analyseStance, standHeight, STS_WARNING_SECONDS, type Point, type Sample } from './analysis';

type Phase = 'idle' | 'loading' | 'find' | 'sts' | 'stance' | 'done';
const STS_LIMIT_S = 40;
const STANCE_S = 10;
const WORDS = ['one', 'two', 'three', 'four', 'five'];

const BONES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
];

function drawSkeleton(canvas: HTMLCanvasElement | null, video: HTMLVideoElement, lm?: Point[]) {
  if (!canvas) return;
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  const g = canvas.getContext('2d')!;
  g.clearRect(0, 0, canvas.width, canvas.height);
  if (!lm) return;
  g.lineWidth = Math.max(3, canvas.width / 160);
  g.strokeStyle = '#f4b860';
  g.lineCap = 'round';
  for (const [a, b] of BONES) {
    if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
    g.beginPath();
    g.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height);
    g.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height);
    g.stroke();
  }
  g.fillStyle = '#ffffff';
  for (const i of [11, 12, 23, 24, 25, 26, 27, 28]) {
    if ((lm[i].visibility ?? 1) < 0.5) continue;
    g.beginPath();
    g.arc(lm[i].x * canvas.width, lm[i].y * canvas.height, g.lineWidth * 1.4, 0, Math.PI * 2);
    g.fill();
  }
}

export function MovePage() {
  const { patient, readings, refresh, mode } = useApp();
  const [phase, setPhase] = useState<Phase>('idle');
  const [reps, setReps] = useState(0);
  const [clock, setClock] = useState(0);
  const [msg, setMsg] = useState('');
  const [result, setResult] = useState<Reading | null>(null);
  const [stsNote, setStsNote] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const poseRef = useRef<Awaited<ReturnType<typeof getPoseLandmarker>> | null>(null);
  const phaseRef = useRef<Phase>('idle');
  const t0 = useRef(0);
  const visibleSince = useRef(-1);
  const series = useRef<Sample[]>([]);
  const stance = useRef<Point[][]>([]);
  const spokenReps = useRef(0);
  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const say = (s: string) => speak(s, patient?.voiceLang);

  const cam = useCameraLoop((video, t) => {
    const pose = poseRef.current;
    const p = phaseRef.current;
    if (!pose || p === 'idle' || p === 'done' || p === 'loading') return;
    const res = pose.detectForVideo(video, t);
    const lm = res.landmarks?.[0] as Point[] | undefined;
    drawSkeleton(canvasRef.current, video, lm);
    const sec = (t - t0.current) / 1000;
    const h = lm ? standHeight(lm) : undefined;

    if (p === 'find') {
      if (h === undefined) visibleSince.current = -1;
      else if (visibleSince.current < 0) visibleSince.current = t;
      else if (t - visibleSince.current > 1200) {
        say('Arms across your chest. Stand up and sit down five times, as quickly as is safe. Go!');
        series.current = [];
        spokenReps.current = 0;
        t0.current = t;
        go('sts');
      }
      return;
    }
    if (p === 'sts') {
      setClock(sec);
      if (h !== undefined) series.current.push({ t: sec, v: h });
      const r = analyseSitToStand(series.current);
      if (r.reps > spokenReps.current) {
        spokenReps.current = r.reps;
        setReps(r.reps);
        say(WORDS[Math.min(4, r.reps - 1)]);
      }
      if (r.reps >= 5 || sec > STS_LIMIT_S) {
        setStsNote(r.seconds !== undefined ? '' : `Only ${r.reps} of 5 stands in ${STS_LIMIT_S} seconds.`);
        say('Well done. Now stand still, feet together, for ten seconds.');
        stance.current = [];
        t0.current = t + 2500; // a moment to settle before measuring
        go('stance');
      }
      return;
    }
    if (p === 'stance') {
      setClock(Math.max(0, sec));
      if (sec >= 0 && lm) stance.current.push(lm);
      if (sec >= STANCE_S) void finish();
    }
  });

  async function begin(source: 'camera' | File) {
    setMsg('');
    setResult(null);
    setReps(0);
    setStsNote('');
    go('loading');
    try {
      poseRef.current = await getPoseLandmarker();
    } catch {
      setMsg('The body model could not be loaded. Open the app once with internet so it can be saved for offline use.');
      go('idle');
      return;
    }
    visibleSince.current = -1;
    if (source === 'camera') await cam.startCamera('user');
    else await cam.startFile(source);
    say('Sit on a chair, so the phone can see you from head to feet.');
    go('find');
  }

  async function finish() {
    if (phaseRef.current !== 'stance') return;
    go('done');
    cam.stop();
    const sts = analyseSitToStand(series.current);
    const st = analyseStance(stance.current);
    const metrics: Record<string, number> = {};
    if (sts.seconds !== undefined) metrics.sts5 = sts.seconds;
    if (st) {
      metrics.sway = st.sway;
      metrics.trunkLean = st.trunkLean;
    }
    if (!Object.keys(metrics).length) {
      setMsg('The body was not visible enough to measure. Make sure the whole body is in view.');
      go('idle');
      return;
    }
    const reading = await addReading({ track: 'move', at: Date.now(), metrics });
    await refresh();
    setResult(reading);
    say('All done. Thank you.');
  }

  const cancel = () => {
    cam.stop();
    go('idle');
  };

  const running = phase === 'find' || phase === 'sts' || phase === 'stance';
  return (
    <main className="page">
      <PageHead icon={<Activity size={30} />} title="Movement test" colour="var(--move)"
        say="Stand up test. Sit on a chair, so the phone can see your whole body."
        sub="Five quick stand-ups from a chair, then ten seconds standing still. Slower stand-ups and more sway can come before a fall." />
      <div className="grid2">
        <div className="stack">
          <div className="video-box">
            <video ref={cam.videoRef} playsInline muted />
            <canvas ref={canvasRef} />
            {!running && (
              <div className="overlay-msg">
                {phase === 'loading' ? 'Loading the body model…' : <PersonStanding size={84} opacity={0.5} />}
              </div>
            )}
            {phase === 'find' && <div className="overlay-msg" style={{ alignItems: 'end', paddingBottom: 18 }}>Step back until your whole body shows</div>}
          </div>
          {running ? (
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <Chip level={phase === 'find' ? 'learning' : 'normal'}>
                {phase === 'find' ? 'Finding the body…' : phase === 'sts' ? `Stand-ups ${reps} of 5 · ${clock.toFixed(1)} s` : `Standing still · ${Math.max(0, STANCE_S - clock).toFixed(0)} s`}
              </Chip>
              <button className="btn ghost" onClick={cancel}><Square size={20} /> Stop</button>
            </div>
          ) : phase !== 'loading' && (
            <div className="row">
              <button className="btn big" style={{ background: 'var(--move)', flex: 1 }} onClick={() => void begin('camera')}>
                <Play size={30} /> Start
              </button>
              {mode === 'caregiver' && (
                <label className="btn ghost" style={{ cursor: 'pointer' }}>
                  <Video size={22} /> Use a video
                  <input type="file" accept="video/*" hidden onChange={(e) => e.target.files?.[0] && void begin(e.target.files[0])} />
                </label>
              )}
            </div>
          )}
          {msg && <p className="note" role="alert">{msg}</p>}
          {stsNote && <p className="note">{stsNote}</p>}
        </div>
        {result && mode === 'caregiver' ? (
          <ResultCard reading={result} history={readings} colour="var(--move)" />
        ) : (
          <div className="card stack">
            <h2>{phase === 'sts' ? 'Stand-ups' : 'Five stand-ups'}</h2>
            <div className="row" style={{ gap: 10 }} aria-label={`${reps} of 5 stand-ups`}>
              {[1, 2, 3, 4, 5].map((i) => (
                <span key={i} style={{
                  width: 52, height: 52, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 22,
                  background: i <= reps ? 'var(--move)' : '#fff', color: i <= reps ? '#fff' : 'var(--muted)', border: '3px solid var(--move)',
                }}>{i}</span>
              ))}
            </div>
            {result?.metrics.sts5 !== undefined && (
              <p style={{ margin: 0 }}>
                <span className="big-number" style={{ color: 'var(--move)' }}>{result.metrics.sts5.toFixed(1)}</span> seconds
                {result.metrics.sts5 >= STS_WARNING_SECONDS && <span className="muted small"> · {STS_WARNING_SECONDS} s or more is a common warning sign in older adults</span>}
              </p>
            )}
            <ol className="small muted" style={{ paddingLeft: 20, margin: 0, lineHeight: 1.7 }}>
              <li>Put the phone on a table so it sees the whole body, about 2–3 metres away.</li>
              <li>Sit on a firm chair without arms, arms crossed. Someone should stand nearby.</li>
              <li>When you hear “Go”, stand up fully and sit down five times.</li>
              <li>Then stand still for ten seconds.</li>
            </ol>
          </div>
        )}
      </div>
    </main>
  );
}
