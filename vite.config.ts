import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readGlobalHeaders } from './build/headers.ts';
import pkg from './package.json' with { type: 'json' };

// Base path chosen at build time (SPEC §13.1): BASE=/ for the test Worker,
// for example BASE=/laboratorio/lavagna/ for the site. Always with leading and trailing slash.
function basePath(): string {
  const raw = process.env.BASE ?? '/';
  return `/${raw.replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');
}

const base = basePath();
const buildDate = new Date().toISOString().slice(0, 10);

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(buildDate),
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
      },
    },
  },
  preview: {
    headers: readGlobalHeaders(resolve(import.meta.dirname, 'public/_headers')),
  },
  plugins: [
    react(),
    VitePWA({
      // Never reload by itself: the app shows a banner and saves before updating (SPEC §2.3, §13.1)
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icone/*.png', 'icone/*.svg', 'compat.js'],
      manifest: {
        id: base,
        name: 'Lavagna di Fisica',
        short_name: 'Lavagna',
        description: 'Lavagna infinita per costruire e studiare situazioni fisiche.',
        lang: 'it',
        dir: 'ltr',
        display: 'standalone',
        start_url: base,
        scope: base,
        theme_color: '#1b2a3a',
        background_color: '#eef1f5',
        icons: [
          { src: 'icone/icona-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone/icona-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone/icona-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Double click on a .lavagna file opens it in the installed app (Chrome desktop, SPEC §12.3)
        file_handlers: [
          {
            action: base,
            accept: { 'application/vnd.lavagna-fisica+json': ['.lavagna'] },
          },
        ],
      },
      workbox: {
        // The whole bundle is precached: after the first visit the app works fully offline
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest,lavagna}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        // No runtime caching: there are no other domains (SPEC §2.2)
        runtimeCaching: [],
      },
      devOptions: { enabled: false },
    }),
  ],
});
