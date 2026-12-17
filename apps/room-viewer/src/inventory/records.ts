// All amounts are integer USD cents. Missing prices must survive a round trip as null.
export interface Evidence {
  name: string;
  kind: 'Photo' | 'Receipt' | 'Scan photo' | 'Document';
  blob: Blob;
}

export const itemFields = {
  name: 'Item name', category: 'Category', location: 'Location in room',
  brand: 'Brand', model: 'Model', serial: 'Serial number', description: 'Description and identifying marks',
  condition: 'Condition before loss', bought: 'Purchase date', seller: 'Retailer',
  quote: 'Replacement source or URL', notes: 'Notes',
};
export const incidentFields = {
  holder: 'Policyholder', contact: 'Contact information', address: 'Property address',
  insurer: 'Insurer', policy: 'Policy number', claim: 'Claim number',
  date: 'Date of loss', police: 'Police report number', narrative: 'What happened',
};
export type Incident = Partial<Record<keyof typeof incidentFields,string>>;
export type Entry = Record<keyof typeof itemFields,string> & {
  id: string;
  source: string;
  orderDate?: string;
  invoice?: string;
  // Receipts can include details of other rooms. Keep links out of shared reports.
  orderLink?: string;
  quantity: number;
  stolen: number;
  paid: number | null;
  replacement: number | null;
  /** Public price references, kept separate from personal order and receipt links. */
  estimate?: { date: string; basis: string; links: string[] };
  evidence: Evidence[];
  created: string;
  updated: string;
};
export interface Inventory {
  room: string;
  revision: number;
  items: Entry[];
  dismissed: string[];
  incident: Incident;
  imports?: string[];
}
/** Server-side attachment: the bytes live in a content-addressed store under `sha256`. */
export interface EvidenceRef {
  name: string;
  kind: Evidence['kind'];
  sha256: string;
  type: string;
  size: number;
}
export type StoredEntry = Omit<Entry,'evidence'> & { evidence: EvidenceRef[] };
export type StoredInventory = Omit<Inventory,'items'> & { items: StoredEntry[] };
type Proof = Pick<Evidence,'name'|'kind'>;
type Counted = Omit<Entry,'evidence'> & { evidence: readonly Proof[] };

export function empty(room: string): Inventory {
  return { room, revision: 0, items: [], dismissed: [], incident: {} };
}

export function cents(input: string) {
  input = input.trim().replace(/^\.(?=\d)/,'0.');
  if (!input) return null;
  if (!/^\d{1,9}(?:\.\d{0,2})?$/.test(input)) throw Error('Enter prices in dollars with up to two decimal places.');
  return Math.round(Number(input) * 100);
}
const currency = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'});
export const money = (value: number | null) => value === null ? '—' : currency.format(value/100);
export const units = (entry: Counted, loss: boolean) => loss ? entry.stolen : entry.quantity;
export const extended = (price: number | null, qty: number) => price === null ? null : price * qty;

export function summarize(items: readonly Counted[], loss = false) {
  let quantity = 0, unpriced = 0, missingEvidence = 0, replacement = 0, paid = 0, missingPaid = 0;
  for (const item of items) {
    const count = units(item, loss);
    quantity += count;
    if (item.replacement === null) unpriced += count;
    else replacement += item.replacement * count;
    if (item.paid === null) missingPaid += count;
    else paid += item.paid * count;
    if (!item.evidence.length) missingEvidence += count;
  }
  return { quantity, unpriced, missingEvidence,
    replacement: unpriced === quantity ? null : replacement,
    paid: missingPaid === quantity ? null : paid, missingPaid };
}

export const types = new Map([
  ['image/jpeg','jpg'],['image/png','png'],['image/webp','webp'],['application/pdf','pdf'],
]);
export function validateFile(file: Blob) {
  if (!types.has(file.type) || !file.size) throw Error('Choose a nonempty JPEG, PNG, WebP or PDF.');
}
export const isSha256 = (value: string) => /^[0-9a-f]{64}$/.test(value);
const evidenceKinds: readonly string[] = ['Photo','Receipt','Scan photo','Document'];

export function validate(data: Inventory) {
  validateWith(data, proof => {
    if (!(proof.blob instanceof Blob)) throw Error('Invalid attachment.');
    validateFile(proof.blob);
  });
}
export function validateStored(data: StoredInventory) {
  validateWith(data, proof => {
    if (!isSha256(proof.sha256) || !types.has(proof.type) ||
        !Number.isSafeInteger(proof.size) || proof.size <= 0) throw Error('Invalid attachment.');
  });
}

function validateWith<P extends Proof>(data: Omit<Inventory,'items'> & { items: (Counted & { evidence: P[] })[] },
    validateProof: (proof: P) => void) {
  const text = (v: unknown) => typeof v === 'string' && v.length <= 10000;
  const price = (v: number | null) => v === null || (Number.isSafeInteger(v) && v >= 0 && v < 1e11);
  if (!text(data.room) || !Array.isArray(data.items) || !Array.isArray(data.dismissed) ||
      !data.dismissed.every(text) || (data.imports !== undefined && (!Array.isArray(data.imports) || !data.imports.every(text))) ||
      !data.incident || typeof data.incident !== 'object' ||
      !Object.entries(data.incident).every(([k,v]) => Object.hasOwn(incidentFields,k) && text(v))) {
    throw Error('Invalid inventory or incident details.');
  }
  const ids = new Set<string>();
  for (const entry of data.items) {
    if (!text(entry.id) || !entry.id || ids.has(entry.id) || !text(entry.source) ||
        !text(entry.created) || !text(entry.updated) ||
        ![entry.invoice,entry.orderDate,entry.orderLink].every(v=>v===undefined || text(v)) ||
        (entry.orderLink && !/^https:\/\//i.test(entry.orderLink)) ||
        !Object.keys(itemFields).every(k => text(entry[k as keyof typeof itemFields])) || !entry.name.trim() ||
        !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > 9999 ||
        !Number.isInteger(entry.stolen) || entry.stolen < 0 || entry.stolen > entry.quantity ||
        !price(entry.paid) || !price(entry.replacement) || !Array.isArray(entry.evidence)) {
      throw Error('Check item details, quantities and prices. Stolen quantity cannot exceed quantity owned.');
    }
    ids.add(entry.id);
    const estimate=entry.estimate;
    if (estimate!==undefined && (!estimate || entry.replacement===null ||
        !text(estimate.date) || !text(estimate.basis) || !Array.isArray(estimate.links) ||
        !estimate.links.every(url=>text(url) && /^https:\/\//i.test(url)))) {
      throw Error('Invalid replacement estimate or source.');
    }
    for (const proof of entry.evidence) {
      if (!text(proof.name) || !evidenceKinds.includes(proof.kind)) throw Error('Invalid attachment.');
      validateProof(proof);
    }
  }
  const totals = summarize(data.items);
  if (![totals.replacement,totals.paid].every(v => v === null || Number.isSafeInteger(v))) {
    throw Error('The total is too large to calculate accurately.');
  }
}

/** Apply a local room's reviewed purchases once. Preserve edits, removals, claims and other rooms. */
export function mergePurchases(current:Inventory, incoming:Inventory, key:string): Inventory {
  if(current.room!==incoming.room) throw Error('Purchase list belongs to another room.');
  if(current.imports?.includes(key)) return current;
  validate(incoming);
  const items=current.items.slice();
  // A price update to a previously imported list must not bring back deleted
  // records, attachments or intentionally cleared fields.
  const reprice=incoming.imports?.some(k=>current.imports?.includes(k));
  const normalize=(name:string)=>name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ');
  for(const purchase of incoming.items) {
    if(purchase.stolen) throw Error('A purchase list cannot mark items stolen.');
    if(purchase.source && current.dismissed.includes(purchase.source)) continue;
    let index=items.findIndex(item=>item.id===purchase.id ||
      (purchase.source && item.source===purchase.source));
    if(index<0) index=items.findIndex(item=>normalize(item.name)===normalize(purchase.name) &&
      (!item.source || !purchase.source || item.source===purchase.source));
    if(index<0) {
      if(!reprice) items.push(purchase);
      continue;
    }
    const existing=items[index];
    const merged={...existing};
    if(existing.replacement===null && purchase.replacement!==null) {
      merged.replacement=purchase.replacement;
      merged.estimate=purchase.estimate;
    } else if(reprice) continue;
    if(!reprice) {
      for(const field of ['source','brand','model','category','description','location','seller','quote',
        'orderDate','invoice','orderLink','notes'] as const) {
        if(!merged[field] && purchase[field]) merged[field]=purchase[field];
      }
      if(!existing.evidence.length) merged.evidence=purchase.evidence;
    }
    merged.updated=new Date().toISOString();
    items[index]=merged;
  }
  return {...current,items,imports:[...new Set([...(current.imports??[]),...(incoming.imports??[]),key])]};
}

const INVENTORY_API = '/api/inventory/';
const EVIDENCE_API = '/api/evidence/';

export async function errorFrom(response: Response): Promise<Error> {
  const body: { error?: string } = await response.json().catch(() => ({}));
  return Error(body.error ?? 'Could not reach the local inventory server. Is npm run dev running?');
}

async function sha256Of(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function uploadEvidence(proof: Evidence): Promise<EvidenceRef> {
  const sha256 = await sha256Of(proof.blob);
  const url = EVIDENCE_API + sha256;
  // Downloads are cached as immutable, so ask the server rather than the browser cache.
  if (!(await fetch(url, { method: 'HEAD', cache: 'no-store' })).ok) {
    const response = await fetch(url, { method: 'PUT', headers: { 'Content-Type': proof.blob.type }, body: proof.blob });
    if (!response.ok) throw await errorFrom(response);
  }
  return { name: proof.name, kind: proof.kind, sha256, type: proof.blob.type, size: proof.blob.size };
}

async function downloadEvidence(proof: EvidenceRef): Promise<Evidence> {
  const response = await fetch(EVIDENCE_API + proof.sha256);
  if (!response.ok) throw await errorFrom(response);
  return { name: proof.name, kind: proof.kind, blob: new Blob([await response.arrayBuffer()], { type: proof.type }) };
}

/** Uploads any attachments the server lacks and returns the inventory with attachment references. */
export async function toStored(data: Inventory): Promise<StoredInventory> {
  const items = await Promise.all(data.items.map(async entry =>
    ({ ...entry, evidence: await Promise.all(entry.evidence.map(uploadEvidence)) })));
  return { ...data, items };
}

async function fromStored(data: StoredInventory): Promise<Inventory> {
  const items = await Promise.all(data.items.map(async entry =>
    ({ ...entry, evidence: await Promise.all(entry.evidence.map(downloadEvidence)) })));
  return { ...data, items };
}

export const inventoryUrl = (room: string) => INVENTORY_API + encodeURIComponent(room);
export const jsonRequest = (method: string, body: StoredInventory): RequestInit =>
  ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export async function read(room: string): Promise<Inventory> {
  const response = await fetch(inventoryUrl(room), { cache: 'no-store' });
  if (!response.ok) throw await errorFrom(response);
  return fromStored(await response.json());
}

/** The server rejects a save from a stale revision, so a stale tab cannot overwrite newer edits. */
export async function save(data: Inventory): Promise<Inventory> {
  validate(data);
  const response = await fetch(inventoryUrl(data.room), jsonRequest('PUT', await toStored(data)));
  if (!response.ok) throw await errorFrom(response);
  const saved: StoredInventory = await response.json();
  return { ...data, revision: saved.revision };
}
