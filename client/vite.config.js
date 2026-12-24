import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // The browser only talks to Vite. Vite passes /api calls on to the Express server,
    // so the sign-in cookie works without any cross-origin setup.
    proxy: { '/api': 'http://localhost:5001' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
});
