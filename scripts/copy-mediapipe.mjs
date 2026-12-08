// Copies the MediaPipe vision runtime out of node_modules into public/, so the app
// serves it from its own origin and keeps working with no network after the first visit.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const to = join(root, 'public/mediapipe/wasm');

if (!existsSync(from)) {
  console.log('copy-mediapipe: @mediapipe/tasks-vision is not installed yet, skipping');
  process.exit(0);
}
mkdirSync(to, { recursive: true });
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  cpSync(join(from, file), join(to, file));
}
console.log('copy-mediapipe: runtime copied to public/mediapipe/wasm');
