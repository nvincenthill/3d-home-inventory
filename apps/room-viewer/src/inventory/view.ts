import './style.css';
import { type Entry, type Inventory, empty, save, money, extended, summarize } from './records';
import { loadInventory, type Purchases } from './load';
import { archive, download, esc, restore } from './export';
import { type Photo, type Suggestion, icons, button, action } from './ui';
import { editItem } from './editor';
import { reports } from './reports';

type Tab = 'all' | 'recorded' | 'review' | 'stolen';
export function mount(host: HTMLElement, id: string, room: string, suggestions: Suggestion[], photos: Photo[],
    purchases?: Purchases) {
  host.innerHTML=`<div class="inv-page">
    <div class="inv-heading">
      <div><div class="inv-kicker">${esc(room)}</div><h1>Room inventory</h1></div>
      <div class="inv-tools">${button('report','Reports','',icons.file)}${button('new','Add item','primary',icons.plus)}</div>
    </div>
    <div class="inv-totals"></div>
    <div class="inv-toolbar">
      <div class="inv-tabs" aria-label="Filter items"></div>
      <label class="inv-search">${icons.search}<input type="search" placeholder="Search items or serials" aria-label="Search inventory"></label>
    </div>
    <p class="inv-message" role="status"></p>
    <div class="inv-list"></div>
    <div class="inv-foot">
      ${icons.lock}<div><strong>Saved on this computer</strong>
      <p>Records and receipts are kept in data/inventory by the local server. Keep a backup on another device.</p></div>
      <div class="inv-tools">${button('backup','Back up room','',icons.save)}${button('restore','Restore')}</div>
      <input type="file" accept=".zip" hidden>
    </div>
  </div>`;
  host.scrollTop=0;
  const page=host.querySelector<HTMLElement>('.inv-page')!;
  const list=page.querySelector<HTMLElement>('.inv-list')!;
  const totals=page.querySelector<HTMLElement>('.inv-totals')!;
  const tabs=page.querySelector<HTMLElement>('.inv-tabs')!;
  const message=page.querySelector<HTMLElement>('.inv-message')!;
  const search=page.querySelector<HTMLInputElement>('input[type=search]')!;
  let data=empty(id), tab:Tab='all';
  const urls:string[]=[];
  function release(){ urls.splice(0).forEach(URL.revokeObjectURL); }
  function thumb(entry?:Entry, suggestion?:Suggestion) {
    const photo=entry?.evidence.find(p=>p.blob.type.startsWith('image/'));
    let src=suggestion?.photo!==undefined?photos[suggestion.photo]?.url:undefined;
    if (photo) { src=URL.createObjectURL(photo.blob); urls.push(src); }
    return src?'<img loading="lazy" alt="" src="'+esc(src)+'">':icons.box;
  }
  async function update(next: Inventory) {
    data=await save(next);
    if(page.isConnected) render();
    return data;
  }
  function open(entry?:Entry, suggestion?:Suggestion) {
    if (entry?.source) suggestion=suggestions.find(s=>s.key===entry.source);
    editItem(host,room,photos,{data,suggestion,entry},async (next,item)=>{
      await update(next);
      if(item) {
        tab=item.stolen?'stolen':tab==='stolen'||tab==='review'?'recorded':tab;
        search.value='';
        render();
        host.scrollTop=0;
      }
      message.textContent=item?'Saved “'+item.name+'” in this browser.':entry?'Item deleted.':'Suggestion skipped.';
      if (item) {
        message.insertAdjacentHTML('beforeend',button('backup-now','Back up room','quiet'));
        action(message,'backup-now').onclick=()=>action(page,'backup').click();
      }
    });
  }
  function render() {
    release();
    const skipped=new Set([...data.dismissed,...data.items.map(i=>i.source)]);
    const pending=suggestions.filter(s=>!skipped.has(s.key));
    const saved=summarize(data.items);
    const lost=summarize(data.items,true);
    const stolen=data.items.filter(i=>i.stolen);
    const withProof=data.items.filter(i=>i.evidence.length).length;
    const lossEstimate=lost.replacement===null ? 'No prices entered' :
      money(lost.replacement)+(lost.unpriced?' · '+lost.unpriced+' unpriced':' estimated');
    totals.innerHTML=`
      <div><small>Items recorded</small><strong>${saved.quantity}</strong><span>${pending.length} to review</span></div>
      <div><small>Replacement value</small><strong>${money(saved.replacement)}</strong>
       <span>${saved.unpriced?saved.unpriced+' unpriced · ':''}USD estimate</span></div>
      <div><small>With evidence</small><strong>${withProof}<em> / ${data.items.length}</em></strong><span>Saved records</span></div>
      <div><small>Stolen</small><strong>${lost.quantity}</strong><span>${lost.quantity?lossEstimate:'No losses marked'}</span></div>`;
    const filters: [Tab,string,number][]=[['all','All',pending.length+data.items.length],['recorded','Recorded',data.items.length],
      ['review','To review',pending.length],['stolen','Stolen',stolen.length]];
    tabs.innerHTML=filters.map(([key,label,n])=>`<button type="button" data-tab="${key}" aria-pressed="${tab===key}">${label}<span>${n}</span></button>`).join('');
    tabs.querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab as Tab; render();});
    const query=search.value.trim().toLowerCase();
    message.textContent=tab==='stolen'?'Only stolen quantities appear in a theft claim. Use Reports to add incident details.':
      tab==='recorded'||!pending.length?'Edit a saved item to mark it stolen or update its evidence.':
      'Review suggestions from the model. Only saved items count toward your totals.';
    const records=(tab==='review'?[]:tab==='stolen'?stolen:data.items).filter(i=>
      [i.name,i.category,i.location,i.brand,i.model,i.serial,i.description,i.seller,i.invoice,i.orderDate,i.notes].join(' ').toLowerCase().includes(query));
    const toReview=(tab==='review'||tab==='all'?pending:[]).filter(i=>
      (i.name+' '+i.category).toLowerCase().includes(query)).sort((a,b)=>a.category.localeCompare(b.category)||a.name.localeCompare(b.name));
    const rows=[...records.map(item=>({entry:item,suggestion:undefined})),...toReview.map(s=>({entry:undefined,suggestion:s}))];
    list.innerHTML=rows.length?`<div class="inv-row inv-labels"><span>Item</span><span>Qty</span><span>Replacement</span><span>Evidence</span><span>Status</span><span></span></div>`+
      rows.map(({entry:e,suggestion:s},i)=>{
        const qty=e && (tab==='stolen'?e.stolen:e.quantity);
        const sub=e?[e.brand||e.seller,e.model,e.category].filter(Boolean).join(' · ')||e.location||'Recorded item':s!.category||'From room model';
        const n=e?.evidence.length;
        const status=!e?'Review':e.stolen?e.stolen+' stolen':'Recorded';
        return `<button type="button" class="inv-row item" data-row="${i}">
          <span class="inv-name"><span class="inv-thumb">${thumb(e,s)}</span><span><strong>${esc(e?.name??s!.name)}</strong><small>${esc(sub)}</small></span></span>
          <span class="inv-qty">${qty??'—'}</span>
          <span class="inv-value">${e?money(extended(e.replacement,qty!)):'—'}</span>
          <span class="inv-proof">${!e?'—':n?icons.file+' '+n:'None'}</span>
          <span class="pill ${!e?'review':e.stolen?'stolen':'recorded'}">${status}</span>
          ${e?icons.pencil:icons.next}</button>`;
      }).join(''):`<div class="inv-empty">${icons.box}<h3>${query?'No matching items':tab==='stolen'?'No items marked stolen':tab==='review'?'No suggestions left':'No recorded items yet'}</h3>
      <p>${query?'Try another item, brand or serial number.':tab==='stolen'?'Open a saved item and choose “Mark as stolen”.':'Add an item to document it with photos and purchase details.'}</p></div>`;
    list.querySelectorAll<HTMLButtonElement>('[data-row]').forEach(b=>b.onclick=()=>{
      const row=rows[Number(b.dataset.row)];
      open(row.entry,row.suggestion);
    });
    if(data.dismissed.length && (tab==='all'||tab==='review')){
      list.insertAdjacentHTML('beforeend',button('unskip','Show skipped suggestions ('+data.dismissed.length+')','quiet'));
      action(list,'unskip').onclick=()=>task(()=>update({...data,dismissed:[]}));
    }
  }
  async function task(fn:()=>Promise<unknown>) {
    page.inert=true;
    try { await fn(); }
    catch(e) { message.textContent=e instanceof Error?e.message:'Could not complete this action.';message.scrollIntoView({block:'nearest'}); }
    finally { page.inert=false; }
  }
  search.oninput=render;
  action(page,'new').onclick=()=>open();
  action(page,'report').onclick=()=>reports(host,room,data,update);
  action(page,'backup').onclick=()=>task(async()=>{
    download(await archive(data,room,'backup'),id+'-backup-'+new Date().toISOString().slice(0,10)+'.zip');
    message.textContent='Backup download requested. Store this unencrypted ZIP securely on another device.';
    message.scrollIntoView({block:'nearest'});
  });
  const input=page.querySelector<HTMLInputElement>('input[type=file]')!;
  action(page,'restore').onclick=()=>input.click();
  input.onchange=()=>task(async()=>{
    const file=input.files?.[0];
    input.value='';
    if(!file) return;
    const next=await restore(file,data);
    if(!page.isConnected || !confirm('Replace all '+data.items.length+' records and incident details in '+room+' with '+next.items.length+' records and details from this backup?')) return;
    tab='all'; search.value='';
    await update(next);
    message.textContent='Room backup restored.';
    host.scrollTop=0;
  });
  page.inert=true;
  loadInventory(id,purchases,page,()=>{ message.textContent='Loading purchase records…'; }).then(result=>{
    if(!page.isConnected) return;
    data=result.data;
    render(); page.inert=false;
    if(result.warning || result.notice) message.textContent=result.warning || result.notice;
  }).catch(()=>{
    message.textContent='Could not reach the inventory database. Make sure npm run dev is running, then reload.';
  });
  return ()=>{release();host.querySelectorAll('dialog').forEach(d=>d.close());page.remove();};
}
