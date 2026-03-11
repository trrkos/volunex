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
              react: ['react', 'react-dom', 'react-router-dom'],
              motion: ['framer-motion'],
              charts: ['recharts'],
              state: ['zustand'],
              icons: ['lucide-react'],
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
