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

  const stop = useCallback(() => {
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
    setState('off');
  }, []);

  const startCamera = useCallback(async (facing: 'user' | 'environment' = 'user') => {
    setError('');
    setState('starting');
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      const v = videoRef.current!;
      v.srcObject = stream.current;
      await v.play();
      setState('on');
      loop();
    } catch {
      setState('error');
      setError('The camera could not be opened. Allow camera access, or use a video file instead.');
    }
  }, [loop]);

  const startFile = useCallback(async (file: File) => {
    setError('');
    setState('starting');
    const v = videoRef.current!;
    v.srcObject = null;
    v.src = URL.createObjectURL(file);
    v.loop = false;
    try {
      await v.play();
      setState('on');
      loop();
    } catch {
      setState('error');
      setError('That video could not be played.');
    }
  }, [loop]);

  useEffect(() => stop, [stop]);
  return { videoRef, state, error, startCamera, startFile, stop };
}
