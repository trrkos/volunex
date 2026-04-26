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
        rollupOptions: {
          output: {
            manualChunks: {
              'vendor-react': ['react', 'react-dom', 'react-router-dom'],
              'vendor-ui': ['framer-motion', 'lucide-react'],
              'vendor-map': ['maplibre-gl', 'supercluster'],
              'vendor-i18n': ['i18next', 'react-i18next'],
              'vendor-zustand': ['zustand'],
              charts: ['recharts'],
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
