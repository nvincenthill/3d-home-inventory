import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { drizzle as drizzleNodePostgres } from 'drizzle-orm/node-postgres';
import { migrate as migrateNodePostgres } from 'drizzle-orm/node-postgres/migrator';

import * as schema from './schema';

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
export interface OpenDatabase {
  db: Database;
  close(): Promise<void>;
}

const migrationsFolder = fileURLToPath(new URL('./migrations', import.meta.url));

/** Opens Postgres at `url`, or PGlite in `dataDir` (in memory when both are omitted), and applies pending migrations. */
export async function openDatabase(options: { dataDir?: string; url?: string } = {}): Promise<OpenDatabase> {
  if (options.url) {
    const db = drizzleNodePostgres(options.url, { schema });
    await migrateNodePostgres(db, { migrationsFolder });
    return { db, close: () => db.$client.end() };
  }
  if (options.dataDir) await mkdir(options.dataDir, { recursive: true });
  const client = new PGlite(options.dataDir);
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder });
  return { db, close: () => client.close() };
}
