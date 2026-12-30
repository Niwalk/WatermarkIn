import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Generate a minimal service worker that precaches only the built application
 * shell (HTML, JS, CSS, manifest and app icons). User-selected identity images
 * are File objects decoded locally and are never added to Cache Storage.
 */
function localOnlyPwaPlugin(): Plugin {
  return {
    name: 'watermarkin-local-only-pwa',
    apply: 'build',
    generateBundle(_options, bundle) {
      const builtAssets = Object.keys(bundle)
        .filter((fileName) => /\.(?:js|css)$/.test(fileName))
        .map((fileName) => `./${fileName}`)

      const precacheUrls = [
        './',
        './index.html',
        './manifest.webmanifest',
        './icons/icon-192.png',
        './icons/icon-512.png',
        ...builtAssets,
      ]

      const serviceWorker = `/* WatermarkIn PWA: static app shell only. Never cache user documents. */
const CACHE_NAME = 'watermarkin-app-shell-v3';
const PRECACHE_URLS = ${JSON.stringify(precacheUrls)};
const PRECACHE_ABSOLUTE = new Set(PRECACHE_URLS.map((path) => new URL(path, self.registration.scope).href));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => (key.startsWith('watermarkin-app-shell-') || key.startsWith('ktp-safe-app-shell-')) && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !PRECACHE_ABSOLUTE.has(url.href)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    return fetch(request);
  })());
});
`

      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: serviceWorker,
      })
    },
  }
}

export default defineConfig({
  // Relative asset paths support static hosting in a subdirectory and Electron.
  base: './',
  plugins: [react(), localOnlyPwaPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
})
