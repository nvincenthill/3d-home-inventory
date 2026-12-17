import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  driver: 'pglite',
  schema: './apps/room-viewer/server/schema.ts',
  out: './apps/room-viewer/server/migrations',
  dbCredentials: { url: './data/inventory/db' },
});
