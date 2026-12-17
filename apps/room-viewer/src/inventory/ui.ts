import { esc } from './export';

export interface Suggestion { key: string; name: string; category: string; photo?: number }
export type Photo = { url: string };
export const svg = (path:string) => `<svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
export const icons = {
  plus:svg('<path d="M5 12h14M12 5v14"/>'),
  next:svg('<path d="m9 6 6 6-6 6"/>'),
  close:svg('<path d="m6 6 12 12M18 6 6 18"/>'),
  search:svg('<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>'),
  file:svg('<path d="M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4"/>'),
  save:svg('<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>'),
  lock:svg('<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>'),
  photo:svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4 17 5-4 3 3 4-5 5 6"/>'),
  box:svg('<path d="M3 7 12 2l9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5"/>'),
  pencil:svg('<path d="m16 4 4 4-12 12H4v-4ZM13 7l4 4"/>'),
};
export const button = (id:string, text:string, style='', icon='') =>
  `<button type="button" class="${style}" data-do="${id}">${icon}${text}</button>`;
export const action = (parent:ParentNode,key:string) =>
  parent.querySelector<HTMLButtonElement>('[data-do="'+key+'"]')!;

export function field(key:string, label:string, value='', extra='', full=false) {
  return `<label class="${full?'span':''}">${label}<input name="${key}" value="${esc(value)}" maxlength="500" ${extra}></label>`;
}
export const area = (key:string,label:string,value='') =>
  `<label class="span">${label}<textarea name="${key}" rows="2" maxlength="10000">${esc(value)}</textarea></label>`;

export function dialog(host:HTMLElement, title:string, body:string, footer:string) {
  const el=document.createElement('dialog');
  el.className='inv-dialog';
  el.setAttribute('aria-label',title);
  el.innerHTML=`<form>
    <header><h2>${esc(title)}</h2><button type="button" class="icon" data-do="close" aria-label="Close">${icons.close}</button></header>
    <div class="inv-content">${body}</div>
    <p class="inv-error" role="alert" hidden></p><footer>${footer}</footer></form>`;
  host.append(el);
  const form=el.querySelector('form')!;
  const error=el.querySelector<HTMLElement>('[role=alert]')!;
  let busy=false, changed=false;
  function cancel() {
    if(!busy && (!changed || confirm('Discard unsaved changes?'))) el.close();
  }
  el.oncancel=event=>{event.preventDefault(); cancel();};
  el.onclose=()=>el.remove();
  action(el,'close').onclick=cancel;
  const back=el.querySelector<HTMLButtonElement>('[data-do=cancel]');
  if (back) back.onclick=cancel;
  form.onsubmit=event=>event.preventDefault();
  form.oninput=event=>{if ((event.target as HTMLInputElement).name!=='scope') changed=true;};
  async function run(task:()=>Promise<void>) {
    if(busy) return;
    busy=true;
    error.hidden=true;
    form.inert=true;
    el.setAttribute('aria-busy','true');
    try { await task(); }
    catch(e) { error.textContent=e instanceof Error ? e.message : String(e); error.hidden=false; }
    finally { busy=false; form.inert=false; el.removeAttribute('aria-busy'); }
  }
  el.showModal();
  return {el,form,run,dirty:()=>{changed=true;},clean:()=>{changed=false;}};
}
