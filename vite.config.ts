import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Only this site and the two map providers. Mantine needs inline styles; scripts are never inline. */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tiles.openfreemap.org https://tile.openstreetmap.org",
  "font-src 'self'",
  "connect-src 'self' https://tiles.openfreemap.org https://tile.openstreetmap.org",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** In the build only, because the development server uses inline scripts. */
const securityPolicy = (): Plugin => ({
  name: 'security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY },
      injectTo: 'head-prepend',
    },
  ],
});

export default defineConfig({
  // Relative, so that the build works in a subfolder (GitHub Pages) and on an own domain.
  base: './',
  plugins: [react(), securityPolicy()],
  // Data files always stay separate files. Sizes are checked by scripts/check-size.ts.
  build: {
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // The files of all boroughs have the same names.
        assetFileNames: ({ originalFileNames }) => {
          const borough = /data\/(brooklyn|queens)\//.exec(originalFileNames.join())?.[1];
          return `assets/${borough ? `${borough}-` : ''}[name]-[hash][extname]`;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    // The machines of GitHub are several times slower than a laptop.
    testTimeout: 15_000,
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts', 'tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'scripts/**/*.ts'],
      exclude: ['**/*.test.{ts,tsx}', 'src/main.tsx', 'src/data/types.ts', '**/*.d.ts'],
      reporter: ['text', 'html', 'lcov'],
      thresholds: { statements: 85, branches: 85, functions: 85, lines: 85 },
    },
  },
});
