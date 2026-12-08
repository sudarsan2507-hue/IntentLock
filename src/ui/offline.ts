/** Files the camera tracks need. Fetching them once puts them in the offline cache. */
const BASE = import.meta.env.BASE_URL;
export const MODEL_FILES = [
  `${BASE}mediapipe/wasm/vision_wasm_internal.js`,
  `${BASE}mediapipe/wasm/vision_wasm_internal.wasm`,
  `${BASE}models/face_landmarker.task`,
  `${BASE}models/pose_landmarker_lite.task`,
];

export async function modelsCached(): Promise<boolean> {
  if (!('caches' in globalThis)) return false;
  const cache = await caches.open('baseline-models');
  const hits = await Promise.all(MODEL_FILES.map((f) => cache.match(new URL(f, location.href).href)));
  return hits.every(Boolean);
}

/** Downloads every model file through the service worker, which caches them. */
export async function saveForOffline(onProgress: (done: number, total: number) => void): Promise<void> {
  let done = 0;
  onProgress(0, MODEL_FILES.length);
  for (const f of MODEL_FILES) {
    const res = await fetch(f);
    if (!res.ok) throw new Error(`Could not download ${f}`);
    await res.arrayBuffer();
    onProgress(++done, MODEL_FILES.length);
  }
}
