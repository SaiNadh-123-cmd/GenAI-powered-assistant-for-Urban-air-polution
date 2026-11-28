import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8888',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    testTimeout: 15000,
    setupFiles: ['./src/__tests__/setup.ts'],
    css: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      allowExternal: true,
      include: ['**/frontend/src/**/*.{ts,tsx}', '**/shared/**/*.ts', '**/netlify/**/*.ts'],
      exclude: [
        '**/__tests__/**',
        '**/frontend/src/main.tsx',
        '**/frontend/src/vite-env.d.ts',
        '**/frontend/src/types/**',
        '**/shared/types.ts',
        '**/*.d.ts',
      ],
    },
  },
});
