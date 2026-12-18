import './style.css';
import type { BuiltRoom } from '../../../../packages/room-runtime/types';
import { editItem } from './editor';
import { esc, estimateDetails } from './export';
import { loadInventory } from './load';
import { type Entry, extended, itemFields, money, save } from './records';
import { type Suggestion, action, button, dialog, icons } from './ui';

function facts(item:Entry) {
  const field=(label:string,value?:string,link=false)=>{
    if(!value) return '';
    const content=link && /^https:\/\//i.test(value)
      ? `<a href="${esc(value)}" aria-label="Open ${label}" target="_blank" rel="noopener noreferrer">Open link ↗</a>` : esc(value);
    return `<div><dt>${label}</dt><dd>${content}</dd></div>`;
  };
  const price=(value:number|null)=>money(extended(value,item.quantity))+
    (value!==null && item.quantity>1?' · '+money(value)+' each':'');
  return `<dl class="inv-facts">
    ${field('Quantity owned',String(item.quantity))}
    ${field('Replacement value',price(item.replacement))}
    ${field(itemFields.brand,item.brand)}${field(itemFields.model,item.model)}
    ${field(itemFields.serial,item.serial)}${field(itemFields.condition,item.condition)}
    ${field(itemFields.seller,item.seller)}${field('Price paid',item.paid===null?'':price(item.paid))}
    ${field(itemFields.bought,item.bought)}${field('Order date',item.orderDate)}
    ${field('Invoice or order number',item.invoice)}${field('Private order link',item.orderLink,true)}
    ${field('Replacement source',item.quote,true)}
    ${item.notes?`<div class="span"><dt>Notes</dt><dd>${esc(item.notes)}</dd></div>`:''}
  </dl>`;
}

export async function showItem(host:HTMLElement, id:string, room:string,
    {photos=[],purchases}:BuiltRoom, suggestion:Suggestion) {
  const {el}=dialog(host,suggestion.name,'<p role="status">Loading inventory…</p>',
    '<span class="spacer"></span>'+button('cancel','Close'));
  el.classList.add('inv-details');
  el.onclick=event=>{ if(event.target===el) el.close(); };
  const content=el.querySelector<HTMLElement>('.inv-content')!;
  const result=await loadInventory(id,purchases,el).catch(()=>undefined);
  if(!el.open) return;
  const data=result?.data;
  const item=data?.items.find(entry=>entry.source===suggestion.key);
  const name=item?.name ?? suggestion.name;
  el.setAttribute('aria-label',name);
  el.querySelector('h2')!.textContent=name;

  const files=(item?.evidence ?? []).map(file=>({...file,url:URL.createObjectURL(file.blob)}));
  el.addEventListener('close',()=>files.forEach(file=>URL.revokeObjectURL(file.url)),{once:true});
  const photo=files.find(file=>file.blob.type.startsWith('image/'));
  const src=photo?.url ?? (suggestion.photo!==undefined ? photos[suggestion.photo]?.url : undefined);
  const status=item ? item.stolen ? item.stolen+' stolen' : 'Recorded' :
    !data ? 'From room model' : data.dismissed.includes(suggestion.key) ? 'Skipped' : 'To review';
  const category=item?.category ?? suggestion.category;
  const notice=!data?'Could not reach the inventory database. Make sure npm run dev is running, then reload.':
    result.warning || (!item?'This model suggestion hasn’t been saved to your inventory.':'');
  content.innerHTML=`
    <div class="inv-summary">
      ${src?`<a href="${esc(src)}" target="_blank" rel="noopener">
        <img src="${esc(src)}" alt="${esc(photo?.kind ?? 'Scan photo')} of ${esc(name)}"></a>`:''}
      <div>
        <div class="inv-kicker">${esc([room,category].filter(Boolean).join(' · '))}</div>
        <span class="pill ${!item?'review':item.stolen?'stolen':'recorded'}">${status}</span>
        ${item?.location?'<strong>'+esc(item.location)+'</strong>':''}
        ${item?.description?'<p>'+esc(item.description)+'</p>':''}
        ${notice?'<p>'+esc(notice)+'</p>':''}
      </div>
    </div>
    ${item?facts(item):''}
    ${item?.estimate?'<div class="inv-estimate">'+estimateDetails(item.estimate)+'</div>':''}
    ${files.length?`<div class="inv-evidence">${files.map(file=>`
      <a href="${file.url}" target="_blank" rel="noopener">${icons.file}${esc(file.kind)} · ${esc(file.name)}</a>`).join('')}</div>`:''}`;
  if(data) {
    el.querySelector('footer')!.insertAdjacentHTML('beforeend',
      button('edit',item?'Edit item':'Review item','primary',item?icons.pencil:icons.next));
    action(el,'edit').onclick=()=>{
      el.close();
      editItem(host,room,photos,{data,entry:item,suggestion},save);
    };
  }
}
