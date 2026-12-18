import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { buffer } from 'node:stream/consumers';

import { isSha256, type StoredInventory, types } from '../src/inventory/records';
import type { BlobStore } from './blob-store';
import type { Database } from './db';
import { InvalidInventory, RevisionConflict, importLegacyRoom, readRoom, saveRoom } from './store';

const MAX_JSON_BYTES = 20 * 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 100 * 1024 * 1024;

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

type Route =
  | { kind: 'inventory'; room: string }
  | { kind: 'legacy'; room: string }
  | { kind: 'evidence'; sha256: string };

function parseRoute(pathname: string): Route | null {
  const inventory = /^\/api\/inventory\/([^/]+)(\/legacy)?$/.exec(pathname);
  if (inventory) {
    const room = decodeURIComponent(inventory[1]);
    return inventory[2] ? { kind: 'legacy', room } : { kind: 'inventory', room };
  }
  const attachment = /^\/api\/evidence\/([^/]+)$/.exec(pathname);
  return attachment ? { kind: 'evidence', sha256: attachment[1] } : null;
}

// The dev server listens on 127.0.0.1, but any page open in the browser can still
// send it requests. Refuse writes and reads initiated by another site.
function requireSameOrigin(request: IncomingMessage) {
  const origin = request.headers.origin;
  if (origin && new URL(origin).host !== request.headers.host) throw new HttpError(403, 'Cross-origin request refused.');
}

async function readBody(request: IncomingMessage, limit: number): Promise<Uint8Array> {
  const declared = Number(request.headers['content-length'] ?? 0);
  if (declared > limit) throw new HttpError(413, 'Request is too large.');
  const body = await buffer(request);
  if (body.length > limit) throw new HttpError(413, 'Request is too large.');
  return new Uint8Array(body);
}

async function readInventory(request: IncomingMessage, room: string): Promise<StoredInventory> {
  if (!request.headers['content-type']?.startsWith('application/json')) {
    throw new HttpError(415, 'Send the inventory as application/json.');
  }
  const body = await readBody(request, MAX_JSON_BYTES);
  const data: StoredInventory = JSON.parse(new TextDecoder().decode(body));
  if (data?.room !== room) throw new HttpError(400, 'The inventory belongs to another room.');
  return data;
}

function sendJson(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

const sha256Hex = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

async function handleEvidence(request: IncomingMessage, response: ServerResponse, blobs: BlobStore, sha256: string) {
  if (!isSha256(sha256)) throw new HttpError(400, 'Invalid attachment hash.');
  if (request.method === 'HEAD') {
    response.writeHead(await blobs.has(sha256) ? 200 : 404).end();
    return;
  }
  if (request.method === 'GET') {
    const bytes = await blobs.get(sha256);
    if (!bytes) throw new HttpError(404, 'Attachment not found.');
    // The client already knows each attachment's type. Serving opaque bytes means
    // an uploaded file can never be rendered as a page from this origin.
    response.writeHead(200, {
      'Content-Type': 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=31536000, immutable',
    });
    response.end(bytes);
    return;
  }
  if (request.method !== 'PUT') throw new HttpError(405, 'Method not allowed.');
  if (!types.has(request.headers['content-type'] ?? '')) throw new HttpError(415, 'Choose a nonempty JPEG, PNG, WebP or PDF.');
  const bytes = await readBody(request, MAX_ATTACHMENT_BYTES);
  if (!bytes.length) throw new HttpError(400, 'Choose a nonempty JPEG, PNG, WebP or PDF.');
  if (sha256Hex(bytes) !== sha256) throw new HttpError(400, 'Attachment does not match its hash.');
  await blobs.put(sha256, bytes);
  response.writeHead(204).end();
}

async function handleInventory(request: IncomingMessage, response: ServerResponse, deps: InventoryApiDeps, room: string) {
  if (request.method === 'GET') return sendJson(response, 200, await readRoom(deps.db, room));
  if (request.method !== 'PUT') throw new HttpError(405, 'Method not allowed.');
  sendJson(response, 200, await saveRoom(deps.db, deps.blobs, await readInventory(request, room)));
}

async function handleLegacy(request: IncomingMessage, response: ServerResponse, deps: InventoryApiDeps, room: string) {
  if (request.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
  sendJson(response, 200, { result: await importLegacyRoom(deps.db, deps.blobs, await readInventory(request, room)) });
}

function statusFor(error: Error): number {
  if (error instanceof HttpError) return error.status;
  if (error instanceof RevisionConflict) return 409;
  if (error instanceof InvalidInventory || error instanceof SyntaxError || error instanceof URIError) return 400;
  return 500;
}

export interface InventoryApiDeps {
  db: Database;
  blobs: BlobStore;
}

/** Connect-style handler for `/api/inventory/*` and `/api/evidence/*`. Other paths go to `next`. */
export function inventoryApi(deps: InventoryApiDeps) {
  return async (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    try {
      const route = parseRoute(pathname);
      if (!route) return next();
      requireSameOrigin(request);
      if (route.kind === 'evidence') return await handleEvidence(request, response, deps.blobs, route.sha256);
      if (route.kind === 'legacy') return await handleLegacy(request, response, deps, route.room);
      return await handleInventory(request, response, deps, route.room);
    } catch (caught) {
      const error = caught instanceof Error ? caught : Error(String(caught));
      const status = statusFor(error);
      if (status === 500) console.error('[inventory-api]', error);
      sendJson(response, status, { error: status === 500 ? 'Could not save changes.' : error.message });
    }
  };
}
