import { defineConfig, searchForWorkspaceRoot } from "vite";
import { realpathSync } from 'node:fs';
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  server: { host: "::", port: 8080, fs: { allow: [searchForWorkspaceRoot(process.cwd()), realpathSync('node_modules')] } },
  plugins: [react(), mode === "development" && componentTagger(), VitePWA({
    strategies: 'generateSW', injectRegister: null, registerType: 'prompt',
    devOptions: { enabled: false },
    manifest: false,
    workbox: {
      // A new worker takes over as soon as it is installed; pages themselves come from the network (below), so a
      // publish is visible on the next open instead of after a background download and a second open.
      skipWaiting: true,
      clientsClaim: true,
      cleanupOutdatedCaches: true,
      globPatterns: [
        'manifest.webmanifest',
        'favicon.png',
        'imp-footer-logo.png',
        'assets/*.{js,css,woff2}',
        'assets/the-analyst-lockup-*.{png,webp}',
        'assets/the-analyst-mark-*.{png,webp}',
        'assets/arcade-arena-*.{png,webp}',
      ],
      globIgnores: ['**/exceljs*', '**/BarChart*'],
      // vite-plugin-pwa otherwise adds a cache-first index.html route by default, which would serve the old version.
      navigateFallback: null,
      runtimeCaching: [
        {
          // Pages (the app shell and the iframe games) are network-first: always the published version when online,
          // the last copy only when offline. No timeout, so a slow connection never falls back to an old version.
          urlPattern: ({ request }) => request.mode === 'navigate',
          handler: 'NetworkFirst',
          options: {
            cacheName: 'analyst-pages',
            expiration: { maxEntries: 40, maxAgeSeconds: 2592000 },
            cacheableResponse: { statuses: [200] },
          },
        },
        {
          urlPattern: ({ url }) => /^\/assets\/[^/]+-[A-Za-z0-9_-]{6,}\.(js|css|woff2?|png|webp|jpeg|jpg|svg)$/.test(url.pathname),
          handler: 'CacheFirst',
          options: {
            cacheName: 'analyst-versioned-assets',
            // Room for every game's hashed scene art plus the JS chunks, so a reload never re-downloads images.
            expiration: { maxEntries: 260, maxAgeSeconds: 604800 },
          },
        },
        {
          urlPattern: ({ url }) => /^\/(?:__l5e|assets\/behind-dots|crack-the-code\/assets|decision-matrix\/assets|investigation-file\/assets|profit-paradox|training-evaluation)\/.*\.(png|webp|jpg|jpeg|svg)$/.test(url.pathname),
          handler: 'CacheFirst',
          options: {
            cacheName: 'analyst-static-media',
            expiration: { maxEntries: 150, maxAgeSeconds: 604800 },
          },
        },
        {
          // Problem Decomposition images are versioned with ?v=, so a cached copy is always the current one.
          urlPattern: ({ url }) => url.pathname.startsWith('/problem-decomposition/') && /\.(png|webp|jpg|jpeg|svg)$/.test(url.pathname) && url.searchParams.has('v'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'analyst-pd-media',
            expiration: { maxEntries: 80, maxAgeSeconds: 604800 },
            cacheableResponse: { statuses: [200] },
          },
        },
        {
          // Training Evaluation audio is downloaded whole before play (assetLoader); cache it so repeat visits start instantly.
          urlPattern: ({ url }) => /^\/(?:game-audio\/[^/]+|sounds\/interaction_phone_ringtone|__l5e\/.*)\.(mp3|ogg)$/.test(url.pathname),
          handler: 'CacheFirst',
          options: {
            cacheName: 'analyst-game-audio',
            expiration: { maxEntries: 60, maxAgeSeconds: 604800 },
            cacheableResponse: { statuses: [200] },
          },
        },
      ],
    },
  })].filter(Boolean),
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('/node_modules/')) return undefined;
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(normalized)) {
            return 'vendor-react';
          }
          if (normalized.includes('/node_modules/@supabase/')) {
            return 'vendor-supabase';
          }
          if (normalized.includes('/node_modules/@tanstack/')) {
            return 'vendor-query';
          }
          if (/\/node_modules\/(framer-motion|motion-dom|motion-utils)\//.test(normalized)) {
            return 'vendor-motion';
          }
          if (normalized.includes('/node_modules/@radix-ui/')) {
            return 'vendor-radix';
          }
          if (normalized.includes('/node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
          return undefined;
        },
      },
    },
  },
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
}));
