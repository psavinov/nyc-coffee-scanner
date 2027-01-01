import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative, so that the build works in a subfolder (GitHub Pages) and on an own domain.
  base: './',
  plugins: [react()],
});
