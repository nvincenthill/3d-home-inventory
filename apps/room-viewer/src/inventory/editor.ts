import { type Entry, type Inventory, type Evidence, cents, itemFields, validateFile } from './records';
import { esc, estimateDetails } from './export';
import { type Suggestion, type Photo, button, action, icons, dialog, field, area } from './ui';

function photoPicker(host:HTMLElement, photos:Photo[], add:(index:number)=>void) {
  const {el}=dialog(host,'Choose a scan photo',`<p>Check the full photo for people and private details before attaching it.</p>
    <div class="inv-gallery">${photos.map((p,i)=>`<button type="button" data-index="${i}">
      <img loading="lazy" alt="Scan photo ${i+1}" src="${esc(p.url)}"><span>${i+1}</span></button>`).join('')}</div>`,
    button('cancel','Cancel'));
  el.querySelectorAll<HTMLButtonElement>('[data-index]').forEach(b=>{
    b.onclick=()=>{el.close();add(Number(b.dataset.index));};
  });
}

export function editItem(host:HTMLElement, room:string, photos:Photo[],
    {data,suggestion,entry}:{data:Inventory; suggestion?:Suggestion; entry?:Entry},
    update:(next:Inventory, item:Entry|null)=>Promise<unknown>) {
  function commit(item:Entry|null) {
    const next={...data};
    if(entry) next.items=item?data.items.map(it=>it===entry?item:it):data.items.filter(it=>it!==entry);
    else if(item) next.items=[item,...data.items];
    if(suggestion && !entry) {
      next.dismissed=data.dismissed.filter(key=>key!==suggestion.key);
      if(!item) next.dismissed.push(suggestion.key);
    }
    return update(next,item);
  }
  const evidence = entry?.evidence.map(file=>({...file})) ?? [];
  const dollars = (price?:number|null)=> price==null ? '' : (price/100).toFixed(2);
  const number = 'type="number" step="1" min="1" max="9999"';
  const cost = 'type="number" step="0.01" min="0" max="999999999.99" inputmode="decimal" placeholder="Unknown"';
  const example = suggestion?.photo;
  const {el,form,run,dirty}=dialog(host,entry?'Edit item':suggestion?'Review item':'Add item',`
    <div class="inv-kicker">${esc(room)}</div>
    <div class="form-grid">
      ${field('name','Item name',entry?.name ?? suggestion?.name,'required autofocus placeholder="What do you own?"',true)}
      ${field('quantity','Quantity owned',String(entry?.quantity ?? 1),number+' required')}
      <div class="loss-check">
        <label><input type="checkbox" name="lost" ${entry?.stolen?'checked':''}> Mark as stolen</label>
        <label>Quantity stolen<input name="stolen" ${number} value="${entry?.stolen || 1}"></label>
      </div>
      ${field('category','Category',entry?.category ?? suggestion?.category,'placeholder="Electronics, art, furniture…"')}
      ${field('location','Location in room',entry?.location,'placeholder="Shelf, drawer, wall…"')}
      ${field('brand','Brand',entry?.brand)}
      ${field('model','Model',entry?.model)}
      ${field('serial','Serial number',entry?.serial)}
      ${field('condition','Condition before loss',entry?.condition,'placeholder="Age, wear, damage…"')}
      ${area('description','Description and identifying marks',entry?.description)}
    </div>
    <h3>Purchase and value <small>USD per unit</small></h3>
    <div class="form-grid">
      ${field('bought','Purchase date',entry?.bought,'type="date"')}
      ${field('seller','Retailer',entry?.seller)}
      ${field('orderDate','Order date',entry?.orderDate,'type="date"')}
      ${field('invoice','Invoice or order number',entry?.invoice)}
      ${field('orderLink','Private order link',entry?.orderLink,'type="url" pattern="https://.+" placeholder="https://…"',true)}
      <div class="span inv-private">
        ${entry?.orderLink && /^https:\/\//i.test(entry.orderLink)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(entry.orderLink)+'">Open saved link ↗</a> ':''}
        Order links stay in your inventory and backups. Reports omit them.
      </div>
      ${field('paid','Price paid',dollars(entry?.paid),cost)}
      ${field('replacement','Replacement cost',dollars(entry?.replacement),cost)}
      ${entry?.estimate?'<div class="span inv-estimate">'+estimateDetails(entry.estimate)+'</div>':''}
      ${field('quote','Replacement source or URL',entry?.quote,'',true)}
    </div>
    <h3>Photos and receipts</h3>
    <div class="inv-files"></div>
    <div class="inv-scan"></div>
    <div class="inv-tools">
      ${button('upload','Add files','',icons.plus)}
      ${photos.length?button('photos','Browse scan photos','',icons.photo):''}
      <input hidden type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple>
    </div>
    <p>JPEG, PNG, WebP or PDF. Attachments are copied into your browser when you save.</p>
    <div class="form-grid">${area('notes','Notes',entry?.notes)}</div>`,
    (entry?button('delete','Delete','destructive'):suggestion?button('dismiss','Skip suggestion','quiet'):'')+
    '<span class="spacer"></span>'+button('cancel','Cancel')+'<button class="primary" type="submit">Save item</button>');

  const lost = form.querySelector<HTMLInputElement>('[name=lost]')!;
  const stolen = form.querySelector<HTMLInputElement>('[name=stolen]')!;
  const quantity = form.querySelector<HTMLInputElement>('[name=quantity]')!;
  function syncLoss() {
    stolen.parentElement!.hidden=!lost.checked;
    stolen.disabled=!lost.checked;
    stolen.required=lost.checked;
    stolen.max=quantity.value || '9999';
  }
  lost.onchange=quantity.oninput=syncLoss;
  syncLoss();
  const price=form.querySelector<HTMLInputElement>('[name=replacement]')!;
  const estimate=el.querySelector<HTMLElement>('.inv-estimate');
  if(estimate && entry?.replacement!=null) {
    const original=entry.replacement/100;
    price.oninput=()=>{estimate.hidden=price.valueAsNumber!==original;};
  }

  const urls:string[]=[];
  function release() { urls.splice(0).forEach(URL.revokeObjectURL); }
  el.addEventListener('close',release);
  function showFiles() {
    release();
    const notice=el.querySelector('[data-do=showFiles]');
    if(notice) notice.parentElement!.replaceChildren();
    const files=el.querySelector<HTMLElement>('.inv-files')!;
    files.innerHTML=evidence.map(({name,kind,blob},i)=>{
      const src=URL.createObjectURL(blob);
      urls.push(src);
      const type = kind==='Scan photo' ? '<small>Scan photo</small>' :
        `<select aria-label="File type for ${esc(name)}">${['Photo','Receipt','Document'].map(k=>
          '<option '+(k===kind?'selected':'')+'>'+k+'</option>').join('')}</select>`;
      return `<div class="file-line"><a href="${src}" target="_blank" rel="noopener">
        ${blob.type.startsWith('image/')?'<img alt="" src="'+src+'">':icons.file}<span>${esc(name)}</span></a>
        ${type}<button type="button" class="icon" data-remove="${i}" aria-label="Remove ${esc(name)}">${icons.close}</button></div>`;
    }).join('');
    files.querySelectorAll<HTMLElement>('.file-line').forEach((line,i)=>{
      const select=line.querySelector('select');
      if (select) select.onchange=()=>{evidence[i].kind=select.value as Evidence['kind'];dirty();};
      line.querySelector('button')!.onclick=()=>{evidence.splice(i,1);dirty();showFiles();};
    });
  }

  function offerPhoto(i:number, suggested=false) {
    const preview=el.querySelector<HTMLElement>('.inv-scan')!;
    const src=photos[i]?.url;
    if(!src) return;
    const files=el.querySelector<HTMLElement>('.inv-files')!;
    (suggested?el.querySelector('.inv-kicker')!:files).after(preview);
    const name='scan-'+String(i+1).padStart(3,'0')+'.jpg';
    preview.innerHTML=`<a href="${esc(src)}" target="_blank" rel="noopener"><img alt="Scan photo ${i+1}" src="${esc(src)}"></a>
      <div><strong>Scan photo ${i+1}</strong><p>Open the photo to check for people or private details before attaching this resized copy.</p></div>
      ${button('attach','Attach photo')}`;
    action(preview,'attach').onclick=()=>run(async()=>{
      if(evidence.some(p=>p.name===name && p.kind==='Scan photo')) throw Error('This scan photo is already attached.');
      const response=await fetch(src);
      const blob=await response.blob();
      if(!response.ok || !blob.type.startsWith('image/')) throw Error('The scan photo is unavailable.');
      validateFile(blob);
      evidence.push({name,kind:'Scan photo',blob});
      dirty(); showFiles(); preview.replaceChildren();
      if(suggested) {
        preview.innerHTML='<span role="status">Scan photo '+(i+1)+' attached.</span>'+button('showFiles','View attachments','quiet');
        action(preview,'showFiles').onclick=()=>{preview.replaceChildren(); files.scrollIntoView({block:'center'});};
      }
    });
  }
  showFiles();
  if(example!==undefined && !evidence.length) offerPhoto(example,true);
  if(photos.length) action(el,'photos').onclick=()=>photoPicker(host,photos,offerPhoto);
  const upload=form.querySelector<HTMLInputElement>('[type=file]')!;
  action(el,'upload').onclick=()=>upload.click();
  upload.onchange=()=>run(async()=>{
    const files=Array.from(upload.files ?? []);
    upload.value='';
    files.forEach(validateFile);
    for(const file of files) {
      evidence.push({name:file.name,kind:file.type==='application/pdf'?'Receipt':'Photo',blob:file});
    }
    dirty(); showFiles();
  });

  if(entry || suggestion) action(el,entry?'delete':'dismiss').onclick=()=>{
    if(entry && !confirm('Delete this record and its attachments from the inventory?')) return;
    void run(async()=>{await commit(null);el.close();});
  };
  form.onsubmit=event=>{
    event.preventDefault();
    void run(async()=>{
      const fd = new FormData(form);
      const get = (key:string)=>String(fd.get(key)??'').trim();
      const fields = Object.fromEntries(Object.keys(itemFields).map(key=>[key,get(key)])) as Record<keyof typeof itemFields,string>;
      if(!fields.name) throw Error('Enter an item name.');
      const now=new Date().toISOString();
      const replacement=cents(get('replacement'));
      await commit({
        ...fields, id: entry?.id ?? crypto.randomUUID(), source:entry?.source ?? suggestion?.key ?? '',
        orderDate:get('orderDate'),invoice:get('invoice'),orderLink:get('orderLink'),
        quantity:Number(get('quantity')), stolen:lost.checked?Number(get('stolen')):0,
        paid:cents(get('paid')), replacement, evidence,
        estimate:entry?.replacement===replacement ? entry.estimate : undefined,
        created:entry?.created ?? now, updated:now,
      });
      el.close();
    });
  };
}
