import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [preact()],
  // Art must stay in its own files: it is streamed in story order, never bundled into the first load.
  build: { assetsInlineLimit: 0, target: 'es2022' },
});
