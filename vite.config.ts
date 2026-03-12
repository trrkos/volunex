import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(() => ({
      base: '/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [tailwindcss(), react()],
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
