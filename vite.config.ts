import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => ({
      base: '/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [
        tailwindcss(),
        react(),
        VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['favicon.ico', 'robots.txt', 'icons/*.png'],
          manifest: {
            name: 'Добро',
            short_name: 'Добро',
            description: 'Платформа волонтёрской деятельности',
            theme_color: '#292524',
            background_color: '#fafaf9',
            display: 'standalone',
            start_url: '/',
            icons: [
              { src: '/icons/pwa-192.png', sizes: '192x192', type: 'image/png' },
              { src: '/icons/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
            ],
          },
          workbox: {
            navigateFallback: '/offline.html',
            navigateFallbackDenylist: [/^\/api/, /^\/certificates/],
            runtimeCaching: [
              {
                urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                handler: 'CacheFirst',
                options: { cacheName: 'google-fonts', expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 } },
              },
              {
                urlPattern: /^https:\/\/(tiles\.openfreemap\.org|api\.maptiler\.com|tiles\.stadiamaps\.com|basemaps\.cartocdn\.com)\/.*/i,
                handler: 'StaleWhileRevalidate',
                options: {
                  cacheName: 'map-assets-cache',
                  cacheableResponse: { statuses: [0, 200] },
                  expiration: { maxEntries: 700, maxAgeSeconds: 60 * 60 * 24 * 7 },
                },
              },
              {
                urlPattern: /\/api\/opportunities\//,
                handler: 'NetworkFirst',
                options: {
                  cacheName: 'opportunities-cache',
                  networkTimeoutSeconds: 3,
                  expiration: { maxEntries: 100, maxAgeSeconds: 86400 },
                },
              },
              {
                urlPattern: /\/api\/users\/me/,
                handler: 'StaleWhileRevalidate',
                options: {
                  cacheName: 'profile-cache',
                  expiration: { maxAgeSeconds: 3600 },
                },
              },
              {
                urlPattern: /\/uploads\//,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'images-cache',
                  expiration: { maxEntries: 200, maxAgeSeconds: 604800 },
                },
              },
              {
                urlPattern: /\/api\/recommendations/,
                handler: 'NetworkFirst',
                options: {
                  cacheName: 'recommendations-cache',
                  networkTimeoutSeconds: 5,
                  expiration: { maxAgeSeconds: 1800 },
                },
              },
            ],
          },
        }),
      ],
      optimizeDeps: {
        include: ['maplibre-gl', 'react-map-gl/maplibre', 'supercluster'],
      },
      test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: './tests/setup.ts',
        exclude: ['**/node_modules/**', '**/dist/**', '**/backend/**', '**/e2e/**'],
      },
      build: {
        chunkSizeWarningLimit: 1100,
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (!id.includes('node_modules')) return undefined;
              const normalizedId = id.replace(/\\/g, '/');

              if (normalizedId.includes('/node_modules/maplibre-gl/')) return 'vendor-maplibre';
              if (normalizedId.includes('/node_modules/react-map-gl/')) return 'vendor-react-map-gl';
              if (normalizedId.includes('/node_modules/supercluster/')) return 'vendor-supercluster';
              if (normalizedId.includes('/node_modules/html2canvas/')) return 'vendor-html2canvas';
              if (
                normalizedId.includes('/node_modules/recharts/') ||
                normalizedId.includes('/node_modules/victory-vendor/') ||
                normalizedId.includes('/node_modules/d3-') ||
                normalizedId.includes('/node_modules/decimal.js-light/')
              ) {
                return 'vendor-charts';
              }
              if (normalizedId.includes('/node_modules/framer-motion/')) return 'vendor-motion';
              if (normalizedId.includes('/node_modules/lucide-react/')) return 'vendor-icons';
              if (
                normalizedId.includes('/node_modules/i18next/') ||
                normalizedId.includes('/node_modules/react-i18next/') ||
                normalizedId.includes('/node_modules/i18next-browser-languagedetector/')
              ) {
                return 'vendor-i18n';
              }
              if (normalizedId.includes('/node_modules/zustand/')) return 'vendor-zustand';
              if (
                normalizedId.includes('/node_modules/react/') ||
                normalizedId.includes('/node_modules/react-dom/') ||
                normalizedId.includes('/node_modules/react-router-dom/') ||
                normalizedId.includes('/node_modules/scheduler/')
              ) {
                return 'vendor-react';
              }
              return undefined;
            },
          },
        },
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
}));
