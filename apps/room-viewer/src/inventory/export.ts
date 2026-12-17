import { strFromU8, strToU8, unzipSync, zipSync } from 'three/addons/libs/fflate.module.js';
import { type Entry, type Evidence, type Inventory, extended, incidentFields, itemFields,
  money, summarize, types, units, validate } from './records';

const entities: Record<string,string> = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
export const esc = (s: string) => s.replace(/[&<>"']/g, ch=>entities[ch]);
const decimal = (n: number|null) => n === null ? '' : (n/100).toFixed(2);
const cell = (value: string|number) => {
  // Formula-looking values must stay text when opened by a spreadsheet app.
  const s = String(value);
  const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" + s : s;
  return '"' + safe.replaceAll('"','""') + '"';
};
const number = (i: number) => String(i+1).padStart(3,'0');
function path(proof: Evidence, i: number, j: number) {
  return 'evidence/' + number(i) + '-' + number(j) + '.' + types.get(proof.blob.type);
}

export function reportItems(data: Inventory, loss: boolean) {
  return data.items.filter(item=>units(item,loss)>0);
}

export function estimateDetails(estimate:NonNullable<Entry['estimate']>) {
  const links=estimate.links.map((url,i)=>
    '<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">Price source '+(i+1)+' ↗</a>');
  return '<strong>Replacement estimate · '+esc(estimate.date)+'</strong><p>'+
    esc(estimate.basis)+'</p>'+links.join(' ');
}

export function csv(data: Inventory, room: string, loss: boolean) {
  const rows = reportItems(data,loss).map((item,i) => {
    const n = units(item,loss);
    return [number(i),room,item.name,item.category,item.location,item.brand,item.model,item.serial,
      item.description,item.condition,item.bought,item.seller,n,decimal(item.paid),decimal(extended(item.paid,n)),
      decimal(item.replacement),decimal(extended(item.replacement,n)),item.quote,item.notes,
      item.evidence.map((proof,j)=>path(proof,i,j)+' ('+proof.kind+' · '+proof.name+')').join(' | '),
      item.created,item.updated,item.id,item.orderDate??'',item.invoice??'',
      item.estimate?.date??'',item.estimate?.basis??'',item.estimate?.links.join(' | ')??''];
  });
  const columns = ['Line','Room','Item','Category','Location','Brand','Model','Serial number','Description',
    'Condition','Date purchased','Retailer',loss?'Quantity stolen':'Quantity owned',
    'Purchase USD each','Purchase USD total','Replacement USD each','Replacement USD total',
    'Replacement source','Notes','Attachments','Recorded','Updated','Record ID','Order date','Invoice or order number',
    'Estimate date','Estimate basis','Price sources'];
  return '\uFEFF'+[columns,...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}

export function report(data: Inventory, room: string, loss: boolean, url = path) {
  const list = reportItems(data,loss);
  const totals = summarize(list,loss);
  const title = loss ? 'Theft loss report' : 'Room inventory';
  const detail = (key:string,value:string) => value ?
    `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>` : '';
  const values = (value:number|null, missing:number) =>
    (value === null ? 'Unknown' : money(value)) + (missing ? ' · '+ missing +' unpriced' : '');
  const fields = Object.keys(itemFields).filter(k=>k!=='name') as (keyof typeof itemFields)[];
  const incident = loss ? Object.keys(incidentFields).map(k=>{
    const field = k as keyof typeof incidentFields;
    return detail(incidentFields[field],data.incident[field]??'');
  }).join('') : '';
  return `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title} · ${esc(room)}</title>
    <style>
      body{font:14px/1.5 system-ui;color:#22342e;max-width:850px;margin:32px auto;padding:0 18px;overflow-wrap:anywhere}
      h1{font:38px Georgia;margin:0}h2{font-size:18px;margin:0 0 10px}
      small,dt{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#52695c}
      article{border-top:1px solid #aab6ae;padding:18px 0;break-inside:avoid}
      dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 24px}
      dd{margin:0;white-space:pre-wrap}figure{display:inline-block;max-width:230px;vertical-align:top;margin:8px 12px 0 0}
      img{max-width:100%;max-height:180px}a{color:inherit}figcaption{font-size:12px}p{color:#44564c}
      @page{margin:16mm}@media print{body{margin:0;padding:0;font-size:11px}a{text-decoration:none}}
    </style>
    <header><small>${esc(room)} · Prepared ${new Date().toISOString().slice(0,10)} UTC</small>
    <h1>${title}</h1><dl>${incident}</dl></header>
    <p>${totals.quantity} units ${loss?'reported stolen':'recorded'} · ${totals.missingEvidence} without attachments</p>
    <dl>${detail('Purchase total · USD',values(totals.paid,totals.missingPaid))}
    ${detail('Estimated replacement · USD',values(totals.replacement,totals.unpriced))}</dl>
    <p>Totals include only the prices entered. Estimates do not determine insurance coverage or payment.
    Scan photos are resized copies. Original uploads and separate PDF files are included in the ZIP.</p>
    ${list.map((item,i)=>{
      const n = units(item,loss);
      return `<article><small>Line ${number(i)} · ${n} ${loss?'stolen':'owned'}</small>
        <h2>${esc(item.name)}</h2><dl>
        ${fields.map(k=>detail(itemFields[k],item[k])).join('')}
        ${detail('Order date',item.orderDate??'')}${detail('Invoice or order number',item.invoice??'')}
        ${detail('Purchase · each / total',money(item.paid)+' / '+money(extended(item.paid,n)))}
        ${detail('Replacement · each / total',money(item.replacement)+' / '+money(extended(item.replacement,n)))}
        ${detail('Recorded',item.created)}${detail('Last updated',item.updated)}</dl>
        ${item.estimate?'<div>'+estimateDetails(item.estimate)+'</div>':''}
        ${item.evidence.map((proof,j)=>{
          const href=esc(url(proof,i,j));
          return `<figure><a href="${href}">${proof.blob.type.startsWith('image/')?
            '<img alt="Attached evidence" src="'+href+'">':'PDF attachment'}
            <figcaption>${esc(proof.kind)} · ${esc(proof.name)}<br>${path(proof,i,j)}</figcaption></a></figure>`;
        }).join('') || '<small>No attachments</small>'}</article>`;
    }).join('')}
    </html>`;
}

export type Scope = 'claim' | 'inventory' | 'backup';
const format = 'room-inventory/1';
type Stored = Omit<Entry,'evidence'> & { evidence:(Omit<Evidence,'blob'> & {type:string; size:number})[] };
const maxArchive = 512 * 1024 * 1024;

export async function archive(data: Inventory, room: string, scope: Scope) {
  const loss = scope === 'claim';
  const list = reportItems(data,loss);
  if (!list.length && scope !== 'backup') throw Error('No items in this report.');
  const files: Record<string,Uint8Array> = {};
  if (scope === 'backup') {
    const items = list.map(item=>({...item,evidence:item.evidence.map(({name,kind,blob})=>
      ({name,kind,type:blob.type,size:blob.size}))}));
    files['backup.json'] = strToU8(JSON.stringify({format,room:data.room,items,
      dismissed:data.dismissed,incident:data.incident,imports:data.imports}));
  }
  files['items.csv'] = strToU8(csv(data,room,loss));
  files['report.html'] = strToU8(report(data,room,loss));
  const size = list.reduce((sum,item)=>item.evidence.reduce((n,p)=>n+p.blob.size,sum),0)
    + Object.values(files).reduce((n,file)=>n+file.byteLength,0);
  const tooLarge = 'This ZIP exceeds 512 MB. Reduce the size of attachments before exporting.';
  if (size > maxArchive) throw Error(tooLarge);
  for (const [i,item] of list.entries()) {
    for (const [j,proof] of item.evidence.entries()) {
      files[path(proof,i,j)] = new Uint8Array(await proof.blob.arrayBuffer());
    }
  }
  const zip = zipSync(files,{level:0});
  if (zip.length > maxArchive) throw Error(tooLarge);
  return new Blob([zip],{type:'application/zip'});
}

export async function restore(blob:Blob,current:Inventory):Promise<Inventory> {
  if (blob.size > maxArchive) throw Error('Choose a backup under 512 MB.');
  let size=0;
  const files=unzipSync(new Uint8Array(await blob.arrayBuffer()),{ filter:entry=>{
    if (entry.name!=='backup.json' && !/^evidence\/\d+-\d+\.(jpg|png|webp|pdf)$/.test(entry.name)) return false;
    size+=entry.originalSize;
    if (size>maxArchive || entry.compression!==0 || entry.originalSize!==entry.size) throw Error('Invalid backup files.');
    return true;
  }});
  if (!files['backup.json']) throw Error('Use a room backup ZIP. A claim export contains only the reported items.');
  const parsed = JSON.parse(strFromU8(files['backup.json']));
  if (parsed.format!==format || parsed.room!==current.room) throw Error('Choose a backup made for this room.');
  const items = parsed.items.map((item:Stored,i:number) => ({...item,
    evidence:item.evidence.map(({name,kind,type,size},j)=>{
      const bytes=files[path({name,kind,blob:new Blob([],{type})},i,j)];
      if (!bytes || bytes.length!==size) throw Error('Missing or incomplete attachment in backup.');
      return {name,kind,blob:new Blob([new Uint8Array(bytes)],{type})};
    })
  }));
  const data = {...current,items,dismissed:parsed.dismissed,incident:parsed.incident,imports:parsed.imports};
  validate(data);
  // Restoring an older backup must not trigger an automatic re-import over that snapshot.
  if (current.imports?.length) data.imports=[...new Set([...current.imports,...(data.imports??[])])];
  return data;
}

export function download(blob:Blob,name:string) {
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url; a.download=name; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}

export async function printReport(data: Inventory, room: string, loss: boolean) {
  const urls:string[]=[];
  const frame=document.createElement('iframe');
  frame.style.cssText='position:fixed;width:1px;height:1px;opacity:0;pointer-events:none';
  frame.title='Print preview';
  const loaded=new Promise<void>(resolve=>frame.onload=()=>resolve());
  frame.srcdoc=report(data,room,loss,proof=>{
    const url = URL.createObjectURL(proof.blob);
    urls.push(url); return url;
  });
  document.body.append(frame);
  await loaded;
  const release=()=>{frame.remove(); urls.forEach(URL.revokeObjectURL);};
  frame.contentWindow!.addEventListener('afterprint',release,{once:true});
  setTimeout(release,120000);
  frame.contentWindow!.print();
}
