# Persistent Inventory Storage

## Overview
Room inventories (items, prices, incident details, receipt and photo attachments) live only in the browser's IndexedDB today, so clearing site data deletes them. This plan moves them into a Postgres database run locally through PGlite (embedded, no daemon), with Drizzle for schema, typed queries and migrations, and attachments stored as files on disk. A small API serves the data to the viewer from inside `npm run dev`. The same schema, migrations and server can later run against Cloud SQL (GCP) or RDS (AWS), with attachments in GCS or S3.

## Goals
- Clearing browser data no longer loses inventory records or attachments
- `npm run dev` starts the database and API with no extra setup, Docker or daemon
- Schema changes go through Drizzle-generated, committed SQL migrations that apply automatically at startup
- Existing IndexedDB inventories are copied into the database automatically, once per room
- The "changed in another tab" revision check keeps working
- Storage logic is covered by `node --test` against an in-memory database
- Moving to a cloud database and object storage needs only a new driver and a new attachment store, not schema or API changes

## Non-Goals
- Deploying to GCP or AWS (this plan only keeps that path open)
- Authentication, multiple users, HTTPS or encryption at rest
- Saving inventory in `npm run preview` or the public build
- Automatic or scheduled backups (backing up means copying `data/inventory/`)
- Moving the hull cache (`packages/room-physics/hull-cache.ts`) or the mute flag (`audio.ts`) out of the browser; both can be rebuilt
- Deleting the old IndexedDB copy
- Changing the backup/restore ZIP, reports or purchase-import flows

## Depends On
- None (first plan in `plans/`)

## Codebase Findings
- `apps/room-viewer/src/inventory/records.ts` owns persistence. `transaction()` opens IndexedDB `room-inventory` v1, store `rooms` (keyPath `room`), and saves the whole `Inventory` document. Attachments are stored inline as `Blob`s in `Entry.evidence[].blob`.
- `read(room)` and `save(data)` are the only persistence entry points. They are used by `load.ts`, `view.ts` and `details.ts`. `save` runs `validate()`, then rejects a stale `revision` with "This inventory changed in another tab. Reload before editing."
- `validate()` checks `proof.blob instanceof Blob` and `validateFile(blob)` (JPEG/PNG/WebP/PDF, nonempty). The server only has attachment references, so the attachment checks must be split out of the structure checks.
- Prices are integer cents up to `1e11`, which overflows Postgres `integer` (about 2.1e9). They need `bigint` with `mode: 'number'`.
- `mergePurchases`, `restore`/`archive` (ZIP) and the purchase-import flow in `load.ts` run on full `Inventory` objects in the client. They stay client-side and unchanged.
- Private rooms are only discovered under `import.meta.env.DEV` (`demos/index.ts`). The Vite dev server binds `127.0.0.1:5188` with `strictPort`, so there is one browser origin to migrate from. Data saved under `localhost` is in a separate origin and cannot be read; the README already warns about this.
- `vite.config.ts` already has a custom plugin, so a `configureServer` plugin fits there.
- Tests use `node:test` plus Vite's `runnerImport` to load TypeScript (`tools/inventory.test.mjs`). The new tests should use the same pattern.
- The repo has no server, no database, no lint config and no `engines` or `.nvmrc`. The README asks for Node 22.12+. Node 24.22.2 is installed locally.
- `tsconfig.json` includes only `apps/room-viewer/src`, `apps/room-viewer/tools`, `demos` and `packages`. A new server folder must be added to it.
- `.gitignore` already ignores the private `data/` subfolders. `data/inventory/` must be added, because it will hold insurance and personal data.

## Architecture

```
browser (records.ts)  --fetch-->  /api/inventory/*  (Vite dev middleware)
                                       |
                              inventory store (Drizzle)
                               |                    |
                        PGlite (data/inventory/db)  BlobStore (data/inventory/evidence/<sha256>)
```

- **Database: Postgres through PGlite.** PGlite is Postgres compiled to WASM: a file directory locally, or in memory for tests. It uses the same SQL dialect as Cloud SQL and RDS, so one Drizzle schema (`pgTable`) and one set of migrations serve both. A SQLite schema would have to be rewritten for a cloud Postgres. This replaces the SQLite option from the review.
- **Driver choice in one place.** `db.ts` picks the driver: `drizzle-orm/pglite` when `DATABASE_URL` is unset, `drizzle-orm/node-postgres` when it is set. Everything above it uses the Drizzle `db` object, so the cloud switch is configuration.
- **Migrations.** `drizzle-kit generate` writes SQL from `schema.ts` into `apps/room-viewer/server/migrations/`, which is committed. The server runs Drizzle's `migrate()` on startup. The workflow is: edit `schema.ts`, run `npm run db:generate`, commit the SQL, restart dev.
- **Attachments.** A `BlobStore` interface (`put`, `get`, `has`) with a filesystem implementation. Files are content-addressed by SHA-256, so the same receipt attached twice is stored once and uploads are idempotent. A GCS or S3 implementation can be added later behind the same interface. Unreferenced files are kept for now (no garbage collection).
- **API inside Vite.** `api.ts` exports a Connect-style handler `(req, res, next)` that does no Vite-specific work. A plugin in `vite.config.ts` mounts it with `configureServer`, so only `npm run dev` serves it. A later standalone entry, for Cloud Run or App Runner, can wrap the same handler with `node:http`.
- **Concurrency.** `PUT /api/inventory/:room` carries the `revision` the client read. In one transaction the server locks the room row (`SELECT … FOR UPDATE`), compares revisions, replaces that room's items, attachments, imports and dismissed rows, and increments the revision. A mismatch returns 409, which the client turns into the existing "changed in another tab" error.
- **Client.** `records.ts` keeps the `read(room): Promise<Inventory>` and `save(data): Promise<Inventory>` signatures, so `load.ts`, `view.ts`, `details.ts`, `editor.ts` and `reports.ts` do not change.
  - `save` hashes each attachment (`crypto.subtle.digest`), uploads any the server doesn't have, then PUTs the document with references.
  - `read` GETs the document and fetches attachment bytes back into `Blob`s.
- **One-time migration.** Before the viewer's first `read`, `legacy.ts` opens IndexedDB `room-inventory` and reads every room.
  - For each room with records, it uploads the attachments and POSTs to `/api/inventory/:room/legacy`.
  - The server applies the import only if the room has no row yet. It returns `imported` or `skipped`.
  - ~~A `localStorage` flag `inventory-legacy-imported` stops repeat scans.~~ Changed after release: each page load checks the database instead, and copies any browser room it lacks. A flag would leave the database empty for good if it were ever lost after the import ran. IndexedDB is left as it is.
  - A skipped room, one already in the database, is logged with `console.warn`, and the room's notice tells the user an older browser copy was not imported.

## API / Interface

HTTP (JSON unless noted; errors return `{ error: string }`):
- `GET /api/inventory/:room` → `StoredInventory` (an empty inventory with `revision: 0` if the room doesn't exist)
- `PUT /api/inventory/:room` with body `StoredInventory` → `StoredInventory` with an incremented revision; 409 if the revision is stale; 400 if validation fails or an attachment hash is missing
- `POST /api/inventory/:room/legacy` with body `StoredInventory` → `{ result: 'imported' | 'skipped' }`
- `HEAD /api/evidence/:sha256` → 200 or 404
- `PUT /api/evidence/:sha256` with a raw body and `Content-Type` set → 204. The server checks that the hash matches the body and that the type is in `types`.
- `GET /api/evidence/:sha256` → raw bytes as `application/octet-stream` with `nosniff` (the client already knows each attachment's type)

Server modules (`apps/room-viewer/server/`):
```ts
export interface BlobStore {
  has(sha256: string): Promise<boolean>
  put(sha256: string, bytes: Uint8Array): Promise<void>
  get(sha256: string): Promise<Uint8Array | null>
}
export function fileBlobStore(directory: string): BlobStore
export function memoryBlobStore(): BlobStore

export type Database = PgliteDatabase<typeof schema> | NodePgDatabase<typeof schema>
export function openDatabase(options: { dataDir?: string; url?: string }): Promise<{ db: Database; close(): Promise<void> }>   // runs migrate()

export function readRoom(db: Database, room: string): Promise<StoredInventory>
export function saveRoom(db: Database, blobs: BlobStore, data: StoredInventory): Promise<StoredInventory>   // throws RevisionConflict
export function importLegacyRoom(db: Database, blobs: BlobStore, data: StoredInventory): Promise<'imported' | 'skipped'>

export function inventoryApi(deps: { db: Database; blobs: BlobStore }): Connect.NextHandleFunction
```

Client (`apps/room-viewer/src/inventory/`):
```ts
// records.ts: signatures unchanged
export function read(room: string): Promise<Inventory>
export function save(data: Inventory): Promise<Inventory>
export function validate(data: Inventory): void                 // structure + attachment checks, as today
export function validateStored(data: StoredInventory): void   // new: same checks as validate, with attachment references

// legacy.ts: new
export function importLegacyInventories(): Promise<{ imported: string[]; skipped: string[] }>
```

## Data Model

Shared wire type, added to `records.ts`:
```ts
export interface EvidenceRef { name: string; kind: Evidence['kind']; sha256: string; type: string; size: number }
export type StoredEntry = Omit<Entry, 'evidence'> & { evidence: EvidenceRef[] }
export type StoredInventory = Omit<Inventory, 'items'> & { items: StoredEntry[] }
```

Tables (`schema.ts`, Drizzle `pgTable`):
- `rooms`: `id text pk`, `revision integer not null default 0`, `incident jsonb not null default '{}'`, `updated_at timestamptz not null`
- `items`: `room_id text fk→rooms on delete cascade`, `id text`, `position integer` (preserves list order). Each key of `itemFields` gets its own text column: `name`, `category`, `location`, `brand`, `model`, `serial`, `description`, `condition`, `bought`, `seller`, `quote`, `notes`. Also `source text`, `order_date text null`, `invoice text null`, `order_link text null`, `quantity integer`, `stolen integer`, `paid bigint null` and `replacement bigint null` (both `mode: 'number'`), `estimate jsonb null`, `created text`, `updated text`. Primary key `(room_id, id)`.
- `evidence`: `room_id`, `item_id`, `position integer`, `name text`, `kind text`, `sha256 text`, `content_type text`, `size integer`. Primary key `(room_id, item_id, position)`, foreign key to `items` with cascade.
- `room_imports`: `room_id`, `key text`, primary key `(room_id, key)`
- `dismissed_sources`: `room_id`, `source text`, primary key `(room_id, source)`
- Drizzle's own `__drizzle_migrations` table tracks applied migrations.

Files on disk (gitignored):
- `data/inventory/db/` holds the PGlite data directory
- `data/inventory/evidence/<sha256>` holds the attachment bytes

## File Changes
- `package.json`: modified. Add dependencies `drizzle-orm`, `@electric-sql/pglite` and `pg`, and dev dependencies `drizzle-kit` and `@types/pg`. Add scripts `db:generate` (`drizzle-kit generate`) and `db:studio` (`drizzle-kit studio`, to browse data locally). Add `engines.node` for the current Node LTS (24.x).
- `package-lock.json`: modified. Updated by `npm install`.
- `.nvmrc`: created. Pins Node 24.
- `.gitignore`: modified. Add `data/inventory/`.
- `tsconfig.json`: modified. Add `apps/room-viewer/server` to `include`.
- `drizzle.config.ts`: created. Points at the `postgresql` dialect, `apps/room-viewer/server/schema.ts` and the `apps/room-viewer/server/migrations` output folder.
- `apps/room-viewer/server/schema.ts`: created. Drizzle tables above.
- `apps/room-viewer/server/migrations/*`: created. The first generated migration, committed.
- `apps/room-viewer/server/db.ts`: created. `openDatabase`; picks the driver and runs migrations.
- `apps/room-viewer/server/blob-store.ts`: created. `BlobStore`, `fileBlobStore`, `memoryBlobStore`.
- `apps/room-viewer/server/store.ts`: created. `readRoom`, `saveRoom`, `importLegacyRoom`, `RevisionConflict`.
- `apps/room-viewer/server/api.ts`: created. `inventoryApi` request handler.
- `apps/room-viewer/vite.config.ts`: modified. Add an `inventory-api` plugin (`apply: 'serve'`) that opens the database in `data/inventory/` and mounts `inventoryApi`.
- `apps/room-viewer/src/inventory/records.ts`: modified.
  - Add `EvidenceRef`, `StoredEntry`, `StoredInventory` and `validateStored`.
  - Replace the IndexedDB `transaction()` with fetch-based `read`/`save`.
  - Map 409 responses to the existing error message.
- `apps/room-viewer/src/inventory/legacy.ts`: created. One-time IndexedDB import.
- `apps/room-viewer/src/inventory/load.ts`: modified. Await `importLegacyInventories()` once before the first `read`, and show a notice for a skipped room.
- `tools/inventory-store.test.mjs`: created. Server tests against in-memory PGlite and `memoryBlobStore`.
- `tools/inventory.test.mjs`: modified only if the `validate` split changes what existing tests import.
- `README.md`: modified.
  - Replace "Records and attachments live in this browser profile…" with where the data now lives.
  - Explain how to back up (copy `data/inventory/` while dev is stopped).
  - Document the migration workflow and the Node version.
- `.github/workflows/check.yml`: modified. Use `node-version-file: .nvmrc` and run `node --test tools/*.test.mjs`.

## Implementation Plan
1. [x] Add `.nvmrc` and `engines`, install the dependencies and add the scripts. Verify `npm ci` and `npm run build` pass. Typecheck.
2. [x] Add `data/inventory/` to `.gitignore`, then run `python3 tools/audit-public.py`.
3. [x] Write `schema.ts` and `drizzle.config.ts`, then run `npm run db:generate`. The first migration SQL exists and is committed. Typecheck.
4. [x] Write `db.ts` (PGlite path only, `migrate()` at open). Test: opening an in-memory database creates every table. Typecheck.
5. [x] Write `blob-store.ts` with file and memory implementations. Test: put/get/has round trip, and that a second put of the same hash is a no-op. Typecheck.
6. [x] In `records.ts`, add `EvidenceRef`, `StoredEntry`, `StoredInventory` and `validateStored`, sharing one validator with `validate`. Existing `tools/inventory.test.mjs` still passes. Typecheck.
7. [x] Write `store.ts` with `readRoom` and `saveRoom`. Tests:
   - an unknown room returns an empty inventory at revision 0
   - a save then read returns the same data, including null prices, a `1e11 - 1` price, the estimate JSON and item and attachment order
   - a stale revision throws `RevisionConflict`
   - a save that references an unknown attachment hash is rejected
   - typecheck
8. [x] Add `importLegacyRoom` to `store.ts`. Tests: a new room is `imported`; an existing room is `skipped` and unchanged. Typecheck.
9. [x] Write `api.ts`. Tests drive the handler with `node:http` on an ephemeral port: each endpoint's happy path, 404, 400, 409, a hash mismatch on attachment upload and a rejected content type. Typecheck.
10. [x] Add the `inventory-api` plugin to `vite.config.ts`. Check that `npm run dev` creates `data/inventory/db/` and `GET /api/inventory/test` returns an empty inventory. Typecheck.
11. [x] Switch `read`/`save` in `records.ts` to the API, uploading attachments by hash. In the browser, add an item with a photo, reload, clear site data, reload again; the item and photo remain. Typecheck.
12. [x] Write `legacy.ts` and call it from `load.ts`. Seed IndexedDB using the current `main`, switch branches and load. The room appears in the database, IndexedDB is untouched, and a second load does not re-import. Typecheck.
13. [x] Check the multi-tab case: two tabs edit the same room and the second save shows "changed in another tab".
14. [x] Update `README.md` and `check.yml`, then run the full verification: `npm run build`, `node --test tools/*.test.mjs` and `python3 tools/audit-public.py`.

## Path to production (not in this plan)
- Database: set `DATABASE_URL` to Cloud SQL for PostgreSQL or RDS PostgreSQL. `db.ts` switches to `node-postgres`, and the same migrations apply.
- Attachments: add `gcsBlobStore` or `s3BlobStore` behind `BlobStore`.
- Server: a standalone `server/main.ts` that wraps `inventoryApi` and serves `dist/`, deployed to Cloud Run or App Runner.
- Needs, before any deploy: authentication, HTTPS, per-user room ownership, and encryption plus backups on the managed database and bucket.

## Assumptions
- **PGlite rather than SQLite.** Postgres everywhere lets the cloud path reuse the schema and migrations. I changed this from the review's SQLite proposal after you picked GCP/AWS for production.
- **"Latest Node" means the current LTS (24.x),** not an odd-numbered current release. 24.22.2 is installed locally.
- PGlite's data directory is used by one process at a time, so a single `npm run dev` owns it. Two dev servers against the same `data/inventory/` are not supported.
- Attachment sizes stay small enough to send in one request each, with no streaming or chunking.
- Item and attachment order matters to users, so `position` columns preserve it.
- Saving still writes the whole room document. Per-item endpoints are not needed yet.
- Only the `127.0.0.1:5188` origin's IndexedDB is migrated.

## Open Questions
- ~~Confirm PGlite (Postgres) instead of SQLite, given the GCP/AWS target.~~ Resolved: PGlite, confirmed by running `/implement` on this plan.

## Status
Done

## Summary
Room inventories now live in a local Postgres database (PGlite) in `data/inventory/db/`, with attachments stored by SHA-256 in `data/inventory/evidence/`. Clearing browser data no longer deletes them.
- **Server:** `apps/room-viewer/server/` holds the Drizzle schema, the first committed migration (`0000_inventory.sql`), the database opener, the attachment store, the room store and the HTTP handler. A Vite plugin mounts the handler only under `npm run dev`.
- **Client:** `records.ts` keeps its `read`/`save` signatures but calls the API, so no view code changed. `legacy.ts` copies existing IndexedDB rooms into the database once and never overwrites a stored room.
- **Tests:** `tools/inventory-store.test.mjs` adds 11 tests (database, both attachment stores, store, legacy import, HTTP API). Verified in a browser: storage cleared, reloaded, legacy import, skip notice, two-tab conflict.

Differences from the plan:
- **Validation:** `validateStored` replaces the planned `validateStructure`. Server-side attachment references get their own check, and `validate` and `validateStored` share one validator.
- **Closing the database:** `openDatabase` returns `{ db, close }`. Vite restarts the dev server on config changes, and the PGlite folder must be closed before the next server opens it.
- **Request checks:** the API refuses requests whose `Origin` is another site and requires JSON for inventory writes, so other web pages cannot write to the local server.
- **Attachment downloads:** these are served as opaque bytes (`application/octet-stream`, `nosniff`) instead of their stored content type.
- **Drizzle Studio:** `drizzle.config.ts` uses the `pglite` driver with `data/inventory/db`, so `npm run db:studio` works. Run it only while the dev server is stopped.
- **Import check and test folder:** the one-time import no longer uses a browser flag; it checks the database on each page load. `INVENTORY_DATA_DIR` lets a test or second dev server use its own folder.
- **Test script:** added `npm test` (`node --test tools/*.test.mjs`), used by CI.

Bugs found during browser verification and fixed, each with a regression test or a re-check:
- Concurrent uploads of the same attachment collided on one temporary file name.
- The attachment existence check was answered from the browser cache.
- PGlite did not create the missing `data/inventory/` parent folder.
