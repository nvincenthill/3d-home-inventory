import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const app = import.meta.dirname;
const repository = resolve(app, '../..');
const publicDir = resolve(repository, 'data/web-assets');

export default defineConfig({
  root: app,
  base: process.env.VIEWER_BASE || '/',
  optimizeDeps: { include: ['three/addons/objects/Reflector.js'] },
  publicDir,
  // Keep shared assets available locally. The public site needs only the
  // support pages, not a copy of the retired demo's models and textures.
  plugins: [{
    name: 'public-support-pages',
    apply: 'build',
    generateBundle() {
      for (const fileName of ['privacy.html', 'support.html']) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(resolve(publicDir, fileName)) });
      }
    },
  }],
  server: {
    host: '127.0.0.1', port: 5188, strictPort: true, fs: { allow: [repository] },
    // Render evidence is output, not application source. Publishing a preview
    // image must not reload every viewer/capture in the middle of a build.
    watch: { ignored: ['**/data/captures/**', '**/data/recordings/**', '**/data/web-assets/*/live/**'] },
  },
  build: {
    copyPublicDir: false,
    outDir: resolve(app, 'dist'),
    rolldownOptions: {
      input: {
        main: resolve(app, 'index.html'),
        play: resolve(app, 'play.html'),
        capture: resolve(app, 'tools/capture.html'),
      },
    },
  },
});
