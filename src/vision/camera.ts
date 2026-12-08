import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraState = 'off' | 'starting' | 'on' | 'error';

/**
 * Opens the camera into a <video> element and runs `onFrame` on every new frame
 * until stopped. A video file can be used instead of the camera, so the tests can
 * also be run on a recording.
 */
export function useCameraLoop(onFrame: (video: HTMLVideoElement, t: number) => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>('off');
  const [error, setError] = useState('');
  const raf = useRef(0);
  const stream = useRef<MediaStream | null>(null);
  // Bumped on every start/stop so a camera that opens after the user already left is closed again.
  const session = useRef(0);
  const frameCb = useRef(onFrame);
  frameCb.current = onFrame;

  const loop = useCallback(() => {
    const v = videoRef.current;
    let last = -1;
    const tick = () => {
      if (v && v.readyState >= 2 && v.currentTime !== last) {
        last = v.currentTime;
        frameCb.current(v, performance.now());
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, []);

  const release = useCallback(() => {
    session.current++;
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    const v = videoRef.current;
    if (v) {
      v.pause();
      v.srcObject = null;
      if (v.src) {
        URL.revokeObjectURL(v.src);
        v.removeAttribute('src');
      }
    }
  }, []);

  const stop = useCallback(() => {
    release();
    setState('off');
  }, [release]);

  const startCamera = useCallback(async (facing: 'user' | 'environment' = 'user') => {
    release();
    const id = session.current;
    setError('');
    setState('starting');
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      const v = videoRef.current;
      if (id !== session.current || !v) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      v.srcObject = s;
      await v.play();
      setState('on');
      loop();
    } catch {
      if (id !== session.current) return;
      setState('error');
      setError('The camera could not be opened. Allow camera access, or use a video file instead.');
    }
  }, [loop, release]);

  const startFile = useCallback(async (file: File) => {
    release();
    const id = session.current;
    setError('');
    setState('starting');
    const v = videoRef.current!;
    v.src = URL.createObjectURL(file);
    v.loop = false;
    try {
      await v.play();
      if (id !== session.current) return;
      setState('on');
      loop();
    } catch {
      if (id !== session.current) return;
      setState('error');
      setError('That video could not be played.');
    }
  }, [loop, release]);

  useEffect(() => release, [release]);
  return { videoRef, state, error, startCamera, startFile, stop };
}
