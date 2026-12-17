import { type Inventory, type StoredInventory, errorFrom, inventoryUrl, jsonRequest, toStored } from './records';

const LEGACY_DATABASE = 'room-inventory';
const LEGACY_STORE = 'rooms';

export interface LegacyImport {
  imported: string[];
  skipped: string[];
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// indexedDB.open would create an empty database, so check that the old one exists first.
async function readLegacyRooms(): Promise<Inventory[]> {
  const databases = await indexedDB.databases();
  if (!databases.some(database => database.name === LEGACY_DATABASE)) return [];
  const db = await requestResult(indexedDB.open(LEGACY_DATABASE));
  try {
    if (!db.objectStoreNames.contains(LEGACY_STORE)) return [];
    return await requestResult<Inventory[]>(db.transaction(LEGACY_STORE, 'readonly').objectStore(LEGACY_STORE).getAll());
  } finally {
    db.close();
  }
}

const hasRecords = (data: Inventory) =>
  data.items.length > 0 || data.dismissed.length > 0 || Object.keys(data.incident).length > 0;

async function storedRevision(room: string): Promise<number> {
  const response = await fetch(inventoryUrl(room), { cache: 'no-store' });
  if (!response.ok) throw await errorFrom(response);
  const stored: StoredInventory = await response.json();
  return stored.revision;
}

async function importRoom(data: Inventory): Promise<'imported' | 'skipped'> {
  if (await storedRevision(data.room) > 0) return 'skipped';
  const stored: StoredInventory = await toStored(data);
  const response = await fetch(inventoryUrl(data.room) + '/legacy', jsonRequest('POST', stored));
  if (!response.ok) throw await errorFrom(response);
  const body: { result: 'imported' | 'skipped' } = await response.json();
  return body.result;
}

// Checking the database on every page load, rather than remembering a finished
// import in the browser, means a lost or replaced database is refilled from this
// browser's copy instead of silently staying empty.
async function importAll(): Promise<LegacyImport> {
  const rooms = (await readLegacyRooms()).filter(hasRecords);
  const results = await Promise.all(rooms.map(async data => ({ room: data.room, result: await importRoom(data) })));
  const imported = results.filter(entry => entry.result === 'imported').map(entry => entry.room);
  if (imported.length) console.info('Copied inventory from browser storage into the local database:', imported);
  return { imported, skipped: results.filter(entry => entry.result === 'skipped').map(entry => entry.room) };
}

const runs = new Map<'legacy', Promise<LegacyImport>>();

/**
 * Copies rooms saved in this browser's IndexedDB into the local database when the database does not have them.
 * Rooms the database already has are never overwritten. The IndexedDB copy is left in place. Runs once per page load;
 * a failed run is retried on the next call.
 */
export function importLegacyInventories(): Promise<LegacyImport> {
  const existing = runs.get('legacy');
  if (existing) return existing;
  const run = importAll().catch(error => {
    runs.delete('legacy');
    throw error;
  });
  runs.set('legacy', run);
  return run;
}
