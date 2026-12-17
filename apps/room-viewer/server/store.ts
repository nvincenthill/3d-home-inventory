import { asc, eq } from 'drizzle-orm';

import { type EvidenceRef, type StoredEntry, type StoredInventory, validateStored } from '../src/inventory/records';
import type { BlobStore } from './blob-store';
import type { Database } from './db';
import { dismissedSources, evidence, items, roomImports, rooms } from './schema';

export class RevisionConflict extends Error {
  constructor() {
    super('This inventory changed in another tab. Reload before editing.');
  }
}

/** The request's inventory is malformed or references attachments that were never uploaded. */
export class InvalidInventory extends Error {}

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
type Reader = Database | Transaction;
type ItemRow = typeof items.$inferSelect;
type EvidenceRow = typeof evidence.$inferSelect;

function toEvidenceRef(row: EvidenceRow): EvidenceRef {
  return { name: row.name, kind: row.kind, sha256: row.sha256, type: row.contentType, size: row.size };
}

function toEntry(row: ItemRow, proofs: EvidenceRef[]): StoredEntry {
  const { roomId: _roomId, position: _position, orderDate, invoice, orderLink, estimate, ...fields } = row;
  return {
    ...fields,
    ...(orderDate === null ? {} : { orderDate }),
    ...(invoice === null ? {} : { invoice }),
    ...(orderLink === null ? {} : { orderLink }),
    ...(estimate === null ? {} : { estimate }),
    evidence: proofs,
  };
}

function toItemRow(room: string, entry: StoredEntry, position: number): ItemRow {
  const { evidence: _evidence, orderDate, invoice, orderLink, estimate, ...fields } = entry;
  return {
    ...fields, roomId: room, position,
    orderDate: orderDate ?? null, invoice: invoice ?? null, orderLink: orderLink ?? null, estimate: estimate ?? null,
  };
}

function toEvidenceRows(room: string, entry: StoredEntry): EvidenceRow[] {
  return entry.evidence.map((proof, position) => ({
    roomId: room, itemId: entry.id, position,
    name: proof.name, kind: proof.kind, sha256: proof.sha256, contentType: proof.type, size: proof.size,
  }));
}

function groupByItem(rows: EvidenceRow[]): Map<string, EvidenceRef[]> {
  return rows.reduce((groups, row) =>
    groups.set(row.itemId, [...(groups.get(row.itemId) ?? []), toEvidenceRef(row)]), new Map<string, EvidenceRef[]>());
}

export async function readRoom(db: Reader, room: string): Promise<StoredInventory> {
  const [found] = await db.select().from(rooms).where(eq(rooms.id, room));
  if (!found) return { room, revision: 0, items: [], dismissed: [], incident: {} };
  const [itemRows, evidenceRows, importRows, dismissedRows] = await Promise.all([
    db.select().from(items).where(eq(items.roomId, room)).orderBy(asc(items.position)),
    db.select().from(evidence).where(eq(evidence.roomId, room)).orderBy(asc(evidence.itemId), asc(evidence.position)),
    db.select().from(roomImports).where(eq(roomImports.roomId, room)),
    db.select().from(dismissedSources).where(eq(dismissedSources.roomId, room)),
  ]);
  const proofsByItem = groupByItem(evidenceRows);
  return {
    room, revision: found.revision, incident: found.incident,
    items: itemRows.map(row => toEntry(row, proofsByItem.get(row.id) ?? [])),
    dismissed: dismissedRows.map(row => row.source),
    ...(importRows.length ? { imports: importRows.map(row => row.key) } : {}),
  };
}

async function checkInventory(blobs: BlobStore, data: StoredInventory) {
  try {
    validateStored(data);
  } catch (error) {
    throw new InvalidInventory(error instanceof Error ? error.message : 'Invalid inventory.');
  }
  const hashes = new Set(data.items.flatMap(entry => entry.evidence.map(proof => proof.sha256)));
  const present = await Promise.all([...hashes].map(hash => blobs.has(hash)));
  if (present.includes(false)) throw new InvalidInventory('An attachment was not uploaded. Try saving again.');
}

async function replaceContents(tx: Transaction, data: StoredInventory) {
  const room = data.room;
  await tx.delete(items).where(eq(items.roomId, room));
  await tx.delete(roomImports).where(eq(roomImports.roomId, room));
  await tx.delete(dismissedSources).where(eq(dismissedSources.roomId, room));
  const itemRows = data.items.map((entry, position) => toItemRow(room, entry, position));
  const evidenceRows = data.items.flatMap(entry => toEvidenceRows(room, entry));
  if (itemRows.length) await tx.insert(items).values(itemRows);
  if (evidenceRows.length) await tx.insert(evidence).values(evidenceRows);
  if (data.imports?.length) await tx.insert(roomImports).values(data.imports.map(key => ({ roomId: room, key })));
  if (data.dismissed.length) {
    await tx.insert(dismissedSources).values(data.dismissed.map(source => ({ roomId: room, source })));
  }
}

async function writeRoom(tx: Transaction, data: StoredInventory, revision: number): Promise<StoredInventory> {
  await replaceContents(tx, data);
  await tx.update(rooms).set({ revision, incident: data.incident, updatedAt: new Date() }).where(eq(rooms.id, data.room));
  return readRoom(tx, data.room);
}

/** Replaces a room's inventory. Throws `RevisionConflict` when `data.revision` is not the stored revision. */
export async function saveRoom(db: Database, blobs: BlobStore, data: StoredInventory): Promise<StoredInventory> {
  await checkInventory(blobs, data);
  return db.transaction(async tx => {
    await tx.insert(rooms).values({ id: data.room }).onConflictDoNothing();
    // Lock the room row so two concurrent saves of the same revision cannot both succeed.
    const [current] = await tx.select({ revision: rooms.revision }).from(rooms).where(eq(rooms.id, data.room)).for('update');
    if (current.revision !== data.revision) throw new RevisionConflict();
    return writeRoom(tx, data, current.revision + 1);
  });
}

/** Copies a browser-only inventory into a room the database has never stored. Existing rooms are never overwritten. */
export async function importLegacyRoom(db: Database, blobs: BlobStore, data: StoredInventory): Promise<'imported' | 'skipped'> {
  await checkInventory(blobs, data);
  return db.transaction(async tx => {
    const created = await tx.insert(rooms).values({ id: data.room }).onConflictDoNothing().returning({ id: rooms.id });
    if (!created.length) return 'skipped';
    await writeRoom(tx, data, 1);
    return 'imported';
  });
}
