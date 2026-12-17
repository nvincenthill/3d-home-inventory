import { resolve } from 'node:path';

import { type Plugin, defineConfig } from 'vite';

import { inventoryApi } from './server/api';
import { fileBlobStore } from './server/blob-store';
import { openDatabase } from './server/db';

const app = import.meta.dirname;
const repository = resolve(app, '../..');
const publicDir = resolve(repository, 'data/web-assets');
// Tests and second dev servers set INVENTORY_DATA_DIR so they never open the main database.
const inventoryData = process.env.INVENTORY_DATA_DIR ?? resolve(repository, 'data/inventory');

// Inventory is saved only by the local dev server; preview and the public build have no API.
function inventoryApiPlugin(): Plugin {
  return {
    name: 'inventory-api',
    apply: 'serve',
    async configureServer(server) {
      const { db, close } = await openDatabase({ dataDir: resolve(inventoryData, 'db') });
      // Vite restarts the server when this config changes. PGlite's data directory
      // must be closed before the next server opens it again.
      server.httpServer?.once('close', () => void close());
      server.middlewares.use(inventoryApi({ db, blobs: fileBlobStore(resolve(inventoryData, 'evidence')) }));
    },
  };
}

export default defineConfig({
  root: app,
  base: process.env.VIEWER_BASE || '/',
  optimizeDeps: { include: ['three/addons/objects/Reflector.js'] },
  publicDir,
  plugins: [inventoryApiPlugin()],
  server: {
    host: '127.0.0.1', port: 5188, strictPort: true, fs: { allow: [repository] },
    // Render evidence is output, not application source. Publishing a preview
    // image must not reload every viewer/capture in the middle of a build.
    watch: { ignored: ['**/data/inventory/**', '**/data/captures/**', '**/data/recordings/**', '**/data/web-assets/*/live/**'] },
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
