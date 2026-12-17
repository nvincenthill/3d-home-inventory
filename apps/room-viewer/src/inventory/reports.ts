import { type Inventory, type Incident, incidentFields, extended, money, units, summarize } from './records';
import { archive, csv, download, esc, printReport, reportItems } from './export';
import { action, area, button, dialog, field, icons } from './ui';

export function reports(host:HTMLElement, room:string, data:Inventory, commit:(next:Inventory)=>Promise<Inventory>) {
  const incident=data.incident;
  const {el,form,run,clean}=dialog(host,'Reports',`
    <div class="inv-kicker">${esc(room)}</div>
    <label>Include
      <select name="scope">
        <option value="claim">Theft claim · stolen units only</option>
        <option value="inventory">Full inventory · all recorded units</option>
      </select>
    </label>
    <div class="report-preview"></div>
    <div class="incident">
      <h3>Incident details <small>Optional</small></h3>
      <div class="form-grid">${(Object.keys(incidentFields) as (keyof Incident)[]).map(k=>
        k==='narrative'?area(k,incidentFields[k],incident[k]):
        field(k,incidentFields[k],incident[k],k==='date'?'type="date"':'',k==='address')).join('')}</div>
    </div>
    <p>ZIP includes a printable HTML report, itemized CSV and attached files. Extract the folder before opening the report. Review the files before sharing.</p>
    <p class="export-status" role="status"></p>`,
    button('save','Save details','quiet')+'<span class="spacer"></span>'+button('csv','CSV')+
    button('print','Print / PDF')+button('zip','Download ZIP','primary',icons.save));
  const scope=form.querySelector<HTMLSelectElement>('[name=scope]')!;
  const status=el.querySelector<HTMLElement>('.export-status')!;
  const isClaim=()=>scope.value==='claim';
  if(!data.items.some(i=>i.stolen)) scope.value='inventory';
  function refresh() {
    const loss=isClaim();
    const list=reportItems(data,loss);
    const total=summarize(list,loss);
    el.querySelector<HTMLElement>('.incident')!.hidden=!loss;
    action(el,'save').hidden=!loss;
    for (const key of ['csv','print','zip']) action(el,key).disabled=!list.length;
    el.querySelector<HTMLElement>('.report-preview')!.innerHTML=list.length?
      `<div class="report-lines">${list.map(item=>`<div><span>${units(item,loss)} × ${esc(item.name)}</span>
      <strong>${money(extended(item.replacement,units(item,loss)))}</strong></div>`).join('')}</div>
      <div><strong>Estimated replacement · USD</strong><strong>${money(total.replacement)}</strong></div>
      <p>${total.quantity} units · ${total.unpriced} unpriced · ${total.missingEvidence} without attachments</p>`:
      '<p>'+(loss?'No items marked stolen. Edit a saved item and mark the quantity stolen.':'Save an item to create your first report.')+'</p>';
    status.textContent='';
  }
  scope.onchange=refresh;
  refresh();
  async function saveDetails() {
    if (!isClaim()) return;
    const fd = new FormData(form);
    const incident=Object.fromEntries(Object.keys(incidentFields).map(k=>[k,String(fd.get(k)??'').trim()]));
    data=await commit({...data,incident});
    clean();
    status.textContent='Incident details saved on this device.';
  }
  action(el,'save').onclick=()=>run(saveDetails);
  for (const key of ['csv','print','zip']) {
    action(el,key).onclick=()=>run(async()=>{
      if(!form.reportValidity())return;
      const loss=isClaim();
      await saveDetails();
      const tag=loss?'claim':'inventory';
      const name=data.room+'-'+tag+'-'+new Date().toISOString().slice(0,10);
      if(key==='print') return printReport(data,room,loss);
      const file=key==='csv'?new Blob([csv(data,room,loss)],{type:'text/csv;charset=utf-8'}):await archive(data,room,tag);
      download(file,name+'.'+key);
      status.textContent='Download requested. Keep the file in a secure place.';
    });
  }
}
