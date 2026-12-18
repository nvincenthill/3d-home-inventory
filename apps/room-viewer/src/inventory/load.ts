import { empty, mergePurchases, read, save } from './records';
import { restore } from './export';
import { importLegacyInventories } from './legacy';

export type Purchases = { key:string; url:string };

/** Both the inventory page and a single item can be the first visit to a room. */
export async function loadInventory(id:string, purchases:Purchases|undefined, owner:HTMLElement,
    loading?:()=>void) {
  const legacyWarning=await importLegacyInventories().then(()=>'',
    ()=>'Could not copy inventory saved in this browser to the local database. Reload to try again.');
  let data=await read(id);
  let notice='', warning=legacyWarning;
  if(owner.isConnected && purchases && !data.imports?.includes(purchases.key)) {
    loading?.();
    try {
      const response=await fetch(purchases.url,{mode:'same-origin'});
      if(!response.ok) throw Error('Could not load purchases.');
      const incoming=await restore(await response.blob(),empty(id));
      if(owner.isConnected) {
        const before=data.items.filter(i=>i.replacement!==null).length;
        data=await save(mergePurchases(data,incoming,purchases.key));
        const added=data.items.filter(i=>i.replacement!==null).length-before;
        notice=added>0 ? 'Saved replacement estimates for '+added+(added===1?' record.':' records.')+' Open an item to see its pricing sources.' :
          'Purchase records saved in this browser. Review the entries before using them in a report.';
      }
    } catch {
      data=await read(id);
      if(!data.imports?.includes(purchases.key)) warning='Could not import the local purchases. Reload to try again.';
    }
  }
  return {data,notice,warning};
}
