import { FaceLandmarker, FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';

type WasmFileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;

/**
 * Google's MediaPipe vision models, run on the device. The runtime and the model
 * files are served from this app's own folder (not a CDN), so after the first
 * visit they are cached and work with no internet.
 */
const BASE = import.meta.env.BASE_URL;
let fileset: Promise<WasmFileset> | undefined;
const getFileset = () => (fileset ??= FilesetResolver.forVisionTasks(`${BASE}mediapipe/wasm`));

/** Tries the GPU first and falls back to the CPU, which every device has. */
async function withFallback<T>(create: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
  try {
    return await create('GPU');
  } catch {
    return create('CPU');
  }
}

let face: Promise<FaceLandmarker> | undefined;
export function getFaceLandmarker(): Promise<FaceLandmarker> {
  face ??= getFileset().then((fs) =>
    withFallback((delegate) =>
      FaceLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetPath: `${BASE}models/face_landmarker.task`, delegate },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: true,
      }),
    ),
  );
  face.catch(() => (face = undefined));
  return face;
}

let pose: Promise<PoseLandmarker> | undefined;
export function getPoseLandmarker(): Promise<PoseLandmarker> {
  pose ??= getFileset().then((fs) =>
    withFallback((delegate) =>
      PoseLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetPath: `${BASE}models/pose_landmarker_lite.task`, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
      }),
    ),
  );
  pose.catch(() => (pose = undefined));
  return pose;
}
