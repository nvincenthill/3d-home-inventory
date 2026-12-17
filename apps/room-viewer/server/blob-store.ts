import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { isSha256 } from '../src/inventory/records';

/** Content-addressed attachment bytes. Callers verify that `sha256` matches the bytes before `put`. */
export interface BlobStore {
  has(sha256: string): Promise<boolean>
  put(sha256: string, bytes: Uint8Array): Promise<void>
  get(sha256: string): Promise<Uint8Array | null>
}

function requireSha256(value: string): string {
  if (!isSha256(value)) throw Error('Invalid attachment hash.');
  return value;
}

const isMissing = (error: Error) => 'code' in error && error.code === 'ENOENT';

export function fileBlobStore(directory: string): BlobStore {
  const pathFor = (sha256: string) => join(directory, requireSha256(sha256));
  const has = (sha256: string) => stat(pathFor(sha256)).then(() => true, (error: Error) => {
    if (isMissing(error)) return false;
    throw error;
  });
  return {
    has,
    async put(sha256, bytes) {
      if (await has(sha256)) return;
      const path = pathFor(sha256);
      await mkdir(directory, { recursive: true });
      // Write then rename so a crash never leaves a truncated file under a valid hash.
      // A unique temporary name lets concurrent uploads of the same attachment both succeed.
      const partial = `${path}.${randomUUID()}.partial`;
      await writeFile(partial, bytes);
      await rename(partial, path);
    },
    async get(sha256) {
      return readFile(pathFor(sha256)).then(buffer => new Uint8Array(buffer), (error: Error) => {
        if (isMissing(error)) return null;
        throw error;
      });
    },
  };
}

export function memoryBlobStore(): BlobStore {
  const blobs = new Map<string, Uint8Array>();
  return {
    async has(sha256) { return blobs.has(requireSha256(sha256)); },
    async put(sha256, bytes) { if (!blobs.has(requireSha256(sha256))) blobs.set(sha256, bytes); },
    async get(sha256) { return blobs.get(requireSha256(sha256)) ?? null; },
  };
}
