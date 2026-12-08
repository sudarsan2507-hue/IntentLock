/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the app under /IntentLock/; locally it runs at the root.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Baseline · offline care companion',
        short_name: 'Baseline',
        description: 'Voice check-ins, a medicine plan that needs no reading, pain watch and movement tests, each compared with the person’s own normal.',
        theme_color: '#0f3d3e',
        background_color: '#f6f3ec',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The app itself is precached. The ML runtime and models (about 25 MB) are cached
        // the first time they are used, or all at once from "Save for offline use".
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['**/mediapipe/**', '**/models/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/(models|mediapipe)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'baseline-models',
              expiration: { maxEntries: 10 },
              // The runtime script is requested with an Origin header and servers answer
              // with "Vary: Origin"; these files never vary, so match them regardless.
              matchOptions: { ignoreVary: true },
            },
          },
        ],
      },
    }),
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
