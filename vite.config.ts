import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Freecode previews are served on a per-workspace hostname. Vite's host check
// needs to know that hostname explicitly; an empty list keeps the safe default
// when the variable is absent (local development, tests, other hosts).
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: process.env.FREECODE_PREVIEW_HOST ? [process.env.FREECODE_PREVIEW_HOST] : [],
  },
  preview: {
    allowedHosts: process.env.FREECODE_PREVIEW_HOST ? [process.env.FREECODE_PREVIEW_HOST] : [],
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1400,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
