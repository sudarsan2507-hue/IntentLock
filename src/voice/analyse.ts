import type { FeatureResult } from './features';

export function analyseInWorker(samples: Float32Array, sampleRate: number): Promise<FeatureResult> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<FeatureResult>) => {
      resolve(e.data);
      w.terminate();
    };
    w.onerror = (e) => {
      reject(new Error(e.message || 'Analysis failed'));
      w.terminate();
    };
    w.postMessage({ samples, sampleRate }, [samples.buffer]);
  });
}

/** Decodes an audio file (WAV, MP3, M4A, WebM…) to mono samples. */
export async function decodeFile(file: Blob): Promise<{ samples: Float32Array; sampleRate: number }> {
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
    const mono = new Float32Array(buf.length);
    for (const c of chans) for (let i = 0; i < mono.length; i++) mono[i] += c[i] / chans.length;
    return { samples: mono, sampleRate: buf.sampleRate };
  } finally {
    void ctx.close();
  }
}
