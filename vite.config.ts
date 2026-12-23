import preact from '@preact/preset-vite';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** A build to publish needs the sealed trip. Without it she would only ever see the locked page. */
const needsSeal: Plugin = {
  name: 'needs-seal',
  apply: 'build',
  configResolved({ mode, root }) {
    if (mode === 'production' && !existsSync(join(root, 'trip.sealed'))) {
      throw new Error('There is no trip.sealed yet, so there is no trip to publish. Seal it first:\n  npm run seal -- https://the-address-it-will-live-at/');
    }
  },
};

export default defineConfig({
  base: './',
  plugins: [preact(), needsSeal],
  // Art must stay in its own files: it is streamed in story order, never bundled into the first load.
  build: { assetsInlineLimit: 0, target: 'es2022' },
});
