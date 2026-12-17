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
export const units = (entry: Entry, loss: boolean) => loss ? entry.stolen : entry.quantity;
export const extended = (price: number | null, qty: number) => price === null ? null : price * qty;

export function summarize(items: Entry[], loss = false) {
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
export function validate(data: Inventory) {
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
      if (!text(proof.name) || !['Photo','Receipt','Scan photo','Document'].includes(proof.kind) ||
          !(proof.blob instanceof Blob)) throw Error('Invalid attachment.');
      validateFile(proof.blob);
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

// A single transaction commits metadata and attachment blobs together. Reject a
// stale tab's write instead of silently overwriting newer edits to this room.
async function transaction(room: string, change?: Inventory): Promise<Inventory> {
  const db = await new Promise<IDBDatabase>((resolve,reject) => {
    const request = indexedDB.open('room-inventory', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('rooms', {keyPath:'room'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<Inventory>((resolve,reject) => {
      const tx = db.transaction('rooms', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('rooms');
      const request = store.get(room);
      let result: Inventory;
      tx.onabort = () => reject(tx.error ?? Error('Could not save changes.'));
      tx.oncomplete = () => resolve(result);
      request.onsuccess = () => {
        result = request.result ?? empty(room);
        if (!change) return;
        if (result.revision !== change.revision) {
          reject(Error('This inventory changed in another tab. Reload before editing.'));
          tx.abort();
          return;
        }
        result = {...change, revision: result.revision+1};
        store.put(result);
      };
    });
  } finally { db.close(); }
}
export const read = (room: string) => transaction(room);
export function save(data: Inventory) {
  validate(data);
  return transaction(data.room, data);
}
