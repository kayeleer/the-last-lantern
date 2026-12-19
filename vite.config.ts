import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function offlineServiceWorkerPlugin(): Plugin {
  return {
    name: 'offline-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const staticFiles = [
        'manifest.webmanifest',
        'icon.svg',
        'icon-180.png',
        'icon-192.png',
        'icon-512.png',
      ];
      const staticUrls = ['./', './index.html', ...staticFiles.map((f) => './' + f)];
      const assetKeys = Object.keys(bundle)
        .filter((file) => file.startsWith('assets/'))
        .sort();
      const assetUrls = assetKeys.map((file) => './' + file);
      const precache = [...new Set([...staticUrls, ...assetUrls])];
      const hasher = crypto.createHash('sha256');
      for (const file of staticFiles) {
        const full = path.resolve(__dirname, 'public', file);
        if (fs.existsSync(full)) hasher.update(file).update(fs.readFileSync(full));
      }
      for (const key of Object.keys(bundle).sort()) {
        const chunk = bundle[key];
        hasher.update(key);
        if (chunk.type === 'asset') {
          hasher.update(typeof chunk.source === 'string' ? chunk.source : Buffer.from(chunk.source));
        } else {
          hasher.update(chunk.code);
        }
      }
      const cacheName = `last-lantern-v3-${hasher.digest('hex').slice(0, 10)}`;
      const source = `const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE = ${JSON.stringify(precache)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('last-lantern-') && k !== CACHE_NAME).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const scopePath = new URL(self.registration.scope).pathname;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scopePath)) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)).catch(() => {}));
          }
          return res;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }).then((r) => r || Response.error())),
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {}));
          }
          return res;
        }),
    ),
  );
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), offlineServiceWorkerPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: false,
  },
  server: {
    port: 5173,
    strictPort: true,
    allowedHosts: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
    allowedHosts: true,
  },
});
