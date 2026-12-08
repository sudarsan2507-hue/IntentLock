/// <reference lib="webworker" />
import { extractFeatures } from './features';

/** Runs the analysis off the main thread so the screen stays responsive. */
self.onmessage = (e: MessageEvent<{ samples: Float32Array; sampleRate: number }>) => {
  const { samples, sampleRate } = e.data;
  self.postMessage(extractFeatures(samples, sampleRate));
};
