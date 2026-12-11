import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  // no GitHub Pages o site fica em /site-oakberry/
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  build: {
    target: 'es2022', // top-level await na prévia do copo
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        copo: resolve(import.meta.dirname, 'copo.html'),
      },
    },
  },
});
