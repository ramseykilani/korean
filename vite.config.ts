import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  // Addresses are relative, so one build works at any path, such as example.com/korean/.
  base: './',
  plugins: [preact()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5173, proxy: { '/api': { target: `http://localhost:${process.env.PORT ?? 5180}` } } },
  test: { include: ['tests/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0]);
