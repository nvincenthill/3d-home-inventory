import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createServer } from 'node:http';
import { runnerImport } from 'vite';
import { sql } from 'drizzle-orm';

const server = './apps/room-viewer/server/';
const { module: { openDatabase } } = await runnerImport(server + 'db.ts');
const { module: { fileBlobStore, memoryBlobStore } } = await runnerImport(server + 'blob-store.ts');

const { module: { importLegacyRoom, readRoom, saveRoom, RevisionConflict } } = await runnerImport(server + 'store.ts');
const { module: { inventoryApi } } = await runnerImport(server + 'api.ts');
const { module: { itemFields } } = await runnerImport('./apps/room-viewer/src/inventory/records.ts');

const sha256 = async bytes => Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex');
const bytesOf = text => new TextEncoder().encode(text);

test('a new database has every inventory table and reapplying migrations is harmless', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'inventory-db-'));
  try {
    const first = await openDatabase({ dataDir: join(dataDir, 'inventory', 'db') });
    await first.db.execute(sql`insert into rooms (id) values ('study')`);
    await first.close();
    const { db: reopened, close } = await openDatabase({ dataDir: join(dataDir, 'inventory', 'db') });
    const { rows } = await reopened.execute(sql`select table_name from information_schema.tables where table_schema = 'public' order by table_name`);
    assert.deepEqual(rows.map(row => row.table_name), ['dismissed_sources', 'evidence', 'items', 'room_imports', 'rooms']);
    assert.equal((await reopened.execute(sql`select id from rooms`)).rows.length, 1);
    await close();
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
});

for (const [kind, create] of [['memory', async () => memoryBlobStore()], ['file', async () => fileBlobStore(await mkdtemp(join(tmpdir(), 'evidence-')))]]) {
  test(`${kind} attachment store round trips bytes and keeps the first copy of a hash`, async () => {
    const store = await create();
    const receipt = bytesOf('receipt');
    const hash = await sha256(receipt);
    assert.equal(await store.has(hash), false);
    assert.equal(await store.get(hash), null);
    await store.put(hash, receipt);
    await store.put(hash, bytesOf('different bytes'));
    assert.equal(await store.has(hash), true);
    assert.deepEqual(await store.get(hash), receipt);
    await assert.rejects(store.get('../../etc/passwd'), /Invalid attachment hash/);
    await assert.rejects(store.put('ABC', receipt), /Invalid attachment hash/);
    const photo = bytesOf('photo');
    const photoHash = await sha256(photo);
    await Promise.all(Array.from({ length: 5 }, () => store.put(photoHash, photo)));
    assert.deepEqual(await store.get(photoHash), photo, 'concurrent uploads of one attachment');
  });
}

async function storedSample(blobs) {
  const receipt = bytesOf('receipt');
  const photo = bytesOf('photo');
  const [receiptHash, photoHash] = await Promise.all([sha256(receipt), sha256(photo)]);
  await blobs.put(receiptHash, receipt);
  await blobs.put(photoHash, photo);
  const blank = Object.fromEntries(Object.keys(itemFields).map(key => [key, '']));
  const lamp = {
    ...blank, id: 'lamp', name: 'Lamp', source: 'lamp#1', serial: '=TEST()', quantity: 3, stolen: 2,
    paid: 99999999999, replacement: null, created: '2026-01-01', updated: '2026-01-02',
    invoice: 'ORDER-1', orderDate: '2024-06-21', orderLink: 'https://example.org/private-record',
    evidence: [
      { name: 'receipt.pdf', kind: 'Receipt', sha256: receiptHash, type: 'application/pdf', size: receipt.length },
      { name: 'photo.jpg', kind: 'Photo', sha256: photoHash, type: 'image/jpeg', size: photo.length },
    ],
  };
  const book = {
    ...blank, id: 'book', name: 'Book', source: '', quantity: 1, stolen: 0, paid: 0, replacement: 1250,
    estimate: { date: '2026-12-17', basis: 'Comparable item', links: ['https://example.org/price'] },
    created: '2026-01-03', updated: '2026-01-03', evidence: [],
  };
  return {
    room: 'study', revision: 0, incident: { policy: 'TEST-POLICY' }, dismissed: ['rug#2'], imports: ['set-1'],
    items: [lamp, book],
  };
}

test('an unknown room reads as an empty inventory at revision 0', async () => {
  const { db } = await openDatabase();
  assert.deepEqual(await readRoom(db, 'hall'), { room: 'hall', revision: 0, items: [], dismissed: [], incident: {} });
});

test('a saved room reads back unchanged, in order, at the next revision', async () => {
  const { db } = await openDatabase();
  const blobs = memoryBlobStore();
  const data = await storedSample(blobs);
  const saved = await saveRoom(db, blobs, data);
  assert.deepEqual(saved, { ...data, revision: 1 });
  assert.deepEqual(await readRoom(db, 'study'), saved);
  const reordered = await saveRoom(db, blobs, { ...saved, items: [saved.items[1], { ...saved.items[0], evidence: [...saved.items[0].evidence].reverse() }] });
  assert.deepEqual(reordered.items.map(item => item.id), ['book', 'lamp']);
  assert.deepEqual(reordered.items[1].evidence.map(proof => proof.name), ['photo.jpg', 'receipt.pdf']);
  const cleared = await saveRoom(db, blobs, { ...reordered, items: [], dismissed: [], imports: [], incident: {} });
  assert.deepEqual(cleared, { room: 'study', revision: 3, items: [], dismissed: [], incident: {} });
});

test('a save from a stale revision is rejected and leaves the room unchanged', async () => {
  const { db } = await openDatabase();
  const blobs = memoryBlobStore();
  const data = await storedSample(blobs);
  const saved = await saveRoom(db, blobs, data);
  await assert.rejects(saveRoom(db, blobs, { ...data, items: [] }), RevisionConflict);
  await assert.rejects(saveRoom(db, blobs, { ...saved, revision: 5 }), /changed in another tab/);
  assert.deepEqual(await readRoom(db, 'study'), saved);
});

test('a save is rejected when it references a missing attachment or fails validation', async () => {
  const { db } = await openDatabase();
  const data = await storedSample(memoryBlobStore());
  await assert.rejects(saveRoom(db, memoryBlobStore(), data), /attachment was not uploaded/);
  const blobs = memoryBlobStore();
  const valid = await storedSample(blobs);
  const badProof = { ...valid.items[0].evidence[0], type: 'text/html' };
  await assert.rejects(saveRoom(db, blobs, { ...valid, items: [{ ...valid.items[0], evidence: [badProof] }] }), /Invalid attachment/);
  await assert.rejects(saveRoom(db, blobs, { ...valid, items: [{ ...valid.items[0], stolen: 4 }] }), /Stolen quantity/);
  await assert.rejects(saveRoom(db, blobs, { ...valid, items: [{ ...valid.items[0], paid: 1e11 }] }));
  assert.deepEqual((await readRoom(db, 'study')).revision, 0);
});

test('a legacy browser inventory is imported once and never overwrites a stored room', async () => {
  const { db } = await openDatabase();
  const blobs = memoryBlobStore();
  const legacy = { ...(await storedSample(blobs)), revision: 12 };
  assert.equal(await importLegacyRoom(db, blobs, legacy), 'imported');
  const imported = await readRoom(db, 'study');
  assert.deepEqual(imported, { ...legacy, revision: 1 });
  assert.equal(await importLegacyRoom(db, blobs, { ...legacy, items: [] }), 'skipped');
  assert.deepEqual(await readRoom(db, 'study'), imported);
  const edited = await saveRoom(db, blobs, { ...imported, items: [] });
  assert.equal(await importLegacyRoom(db, blobs, legacy), 'skipped');
  assert.deepEqual(await readRoom(db, 'study'), edited);
  await assert.rejects(importLegacyRoom(db, memoryBlobStore(), { ...legacy, room: 'hall' }), /not uploaded/);
  assert.equal((await readRoom(db, 'hall')).revision, 0);
});

async function startApi() {
  const { db } = await openDatabase();
  const blobs = memoryBlobStore();
  const handler = inventoryApi({ db, blobs });
  const http = createServer((request, response) => handler(request, response, () => response.writeHead(418).end()));
  await new Promise(resolve => http.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${http.address().port}`;
  return { blobs, base, close: () => new Promise(resolve => http.close(resolve)) };
}
const json = body => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('API saves and reads rooms, rejecting stale, invalid and cross-site writes', async () => {
  const api = await startApi();
  try {
    const data = await storedSample(memoryBlobStore());
    assert.equal((await fetch(`${api.base}/api/inventory/study`, { method: 'PUT', ...json(data) })).status, 400, 'attachments not uploaded');
    for (const item of data.items) for (const proof of item.evidence) {
      const bytes = bytesOf(proof.name.startsWith('receipt') ? 'receipt' : 'photo');
      const upload = await fetch(`${api.base}/api/evidence/${proof.sha256}`, { method: 'PUT', headers: { 'Content-Type': proof.type }, body: bytes });
      assert.equal(upload.status, 204);
    }
    const empty = await fetch(`${api.base}/api/inventory/study`);
    assert.equal(empty.status, 200);
    assert.equal((await empty.json()).revision, 0);
    const saved = await fetch(`${api.base}/api/inventory/study`, { method: 'PUT', ...json(data) });
    assert.equal(saved.status, 200);
    assert.deepEqual(await saved.json(), { ...data, revision: 1 });
    assert.deepEqual(await (await fetch(`${api.base}/api/inventory/study`)).json(), { ...data, revision: 1 });

    const stale = await fetch(`${api.base}/api/inventory/study`, { method: 'PUT', ...json(data) });
    assert.equal(stale.status, 409);
    assert.match((await stale.json()).error, /changed in another tab/);
    assert.equal((await fetch(`${api.base}/api/inventory/hall`, { method: 'PUT', ...json(data) })).status, 400, 'room mismatch');
    assert.equal((await fetch(`${api.base}/api/inventory/study`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{' })).status, 400);
    assert.equal((await fetch(`${api.base}/api/inventory/study`, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(data) })).status, 415);
    assert.equal((await fetch(`${api.base}/api/inventory/study`, { method: 'DELETE' })).status, 405);
    const crossSite = await fetch(`${api.base}/api/inventory/study`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Origin: 'https://example.org' }, body: JSON.stringify({ ...data, revision: 1 }) });
    assert.equal(crossSite.status, 403);
    assert.equal((await (await fetch(`${api.base}/api/inventory/study`)).json()).revision, 1);
    assert.equal((await fetch(`${api.base}/play.html`)).status, 418, 'other paths fall through');
  } finally {
    await api.close();
  }
});

test('API stores attachments by verified hash and serves them as opaque bytes', async () => {
  const api = await startApi();
  try {
    const bytes = bytesOf('%PDF receipt');
    const hash = await sha256(bytes);
    const url = `${api.base}/api/evidence/${hash}`;
    assert.equal((await fetch(url, { method: 'HEAD' })).status, 404);
    assert.equal((await fetch(url)).status, 404);
    assert.equal((await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'text/html' }, body: bytes })).status, 415);
    assert.equal((await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: bytesOf('other') })).status, 400);
    assert.equal((await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: new Uint8Array() })).status, 400);
    assert.equal((await fetch(`${api.base}/api/evidence/not-a-hash`)).status, 400);
    assert.equal(await api.blobs.has(hash), false);
    assert.equal((await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: bytes })).status, 204);
    assert.equal((await fetch(url, { method: 'HEAD' })).status, 200);
    const download = await fetch(url);
    assert.equal(download.headers.get('content-type'), 'application/octet-stream');
    assert.equal(download.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(new Uint8Array(await download.arrayBuffer()), bytes);
  } finally {
    await api.close();
  }
});

test('API imports a legacy room once', async () => {
  const api = await startApi();
  try {
    const data = await storedSample(api.blobs);
    const post = () => fetch(`${api.base}/api/inventory/study/legacy`, { method: 'POST', ...json(data) });
    assert.deepEqual(await (await post()).json(), { result: 'imported' });
    assert.deepEqual(await (await post()).json(), { result: 'skipped' });
    assert.equal((await fetch(`${api.base}/api/inventory/study/legacy`)).status, 405);
  } finally {
    await api.close();
  }
});
