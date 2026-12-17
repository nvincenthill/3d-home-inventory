import assert from 'node:assert/strict';
import test from 'node:test';
import { runnerImport } from 'vite';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { strFromU8, unzipSync, zipSync } from 'three/addons/libs/fflate.module.js';

const base = './apps/room-viewer/src/inventory/';
const { module: { cents, empty, itemFields, mergePurchases, summarize, validate } } = await runnerImport(base + 'records.ts');
const { module: { archive, restore } } = await runnerImport(base + 'export.ts');
const unzip = async file => unzipSync(new Uint8Array(await file.arrayBuffer()));

test('knolling picks the nearest visible part and retains inventory keys after batching', async () => {
  const {module:{createKnollingLayout,createKnollingPicker,suggestedItems}} =
    await runnerImport('./apps/room-viewer/src/knolling.ts');
  const {module:{batchStatic}} = await runnerImport('./packages/room-runtime/batch.ts');
  const room={group:new Group(),walls:[],ceiling:[]};
  const material=new MeshBasicMaterial();
  for(let i=0;i<2;i++) {
    const frame=new Group();
    frame.name='frame';
    frame.userData.physics={type:'static'};
    for(const x of [-0.4,0,0.4]) {
      const part=new Mesh(new BoxGeometry(0.2,0.2,1),material);
      part.position.x=x;
      part.visible=x!==0;
      frame.add(part);
    }
    room.group.add(frame);
  }
  const layout=createKnollingLayout(room);
  const suggestions=suggestedItems(room);
  const pick=createKnollingPicker(layout);
  const points=layout.laidOut.map(({object})=>object.children[0].getWorldPosition(new Vector3()));
  const {meshesAfter}=batchStatic(layout.objects,[],{mergeDynamic:true});
  assert.equal(meshesAfter,1);
  const overhead=point=>pick(new Raycaster(point.clone().add(new Vector3(0,5,0)),new Vector3(0,-1,0)));
  assert.equal(suggestions[overhead(points[0])].key,'frame#1');
  assert.equal(suggestions[overhead(points[1])].key,'frame#2');
  assert.equal(overhead(layout.laidOut[0].orient.position),undefined,'gap with a hidden mesh');
  assert.equal(overhead(new Vector3(50,0,50)),undefined,'empty background');
  const direction=points[0].clone().sub(points[1]).normalize();
  assert.equal(pick(new Raycaster(points[1].clone().addScaledVector(direction,-2),direction)),1);
});

function sample() {
  const item = {
    ...Object.fromEntries(Object.keys(itemFields).map(k => [k,''])),
    id: 'lamp', name: 'Lamp', source: 'lamp#1', created: '2026-01-01', updated: '2026-01-02',
    serial: '=TEST()', notes: '<script>bad()</script>', quantity: 3, stolen: 2, paid: cents('20.11'),
    replacement: cents('49.57'),
    evidence: [{ kind: 'Receipt', name: 'lamp.pdf', blob: new Blob(['proof'],{ type:'application/pdf' }) }],
  };
  return {
    ...empty('study'), incident: { policy: 'TEST-POLICY' }, dismissed: ['rug#2'],
    items: [item, { ...item, id:'book', source:'', name:'Book', quantity:1, stolen:0,
      paid:0, replacement:null, evidence:[] }],
  };
}

test('USD amounts distinguish unknown, zero and fractional dollars', () => {
  assert.equal(cents(''), null);
  assert.equal(cents('0'), 0);
  assert.equal(cents('.50'), 50);
  for (const value of ['.', '-1', '1.001', '1e3']) assert.throws(() => cents(value));
  const {items} = sample();
  assert.deepEqual(summarize(items), {
    quantity:4, unpriced:1, missingEvidence:1, replacement:14871, paid:6033, missingPaid:0,
  });
  assert.equal(summarize(items.slice(1)).replacement, null);
  assert.equal(summarize(items.slice(1)).paid, 0);
});

test('reject invalid quantities, duplicate records and unsafe totals', () => {
  const data = sample();
  validate(data);
  for (const n of [-1, 1.5, 4]) {
    assert.throws(() => validate({...data,items:[{...data.items[0],stolen:n}]}));
  }
  assert.throws(() => validate({...data,items:[...data.items,data.items[0]]}));
  assert.throws(() => validate({...data,items:Array.from({length:10}, (_,i)=>({
    ...data.items[0],id:String(i),quantity:9999,replacement:99999999999,
  }))}));
});

test('claim ZIP includes only lost units and their evidence, with escaped text', async () => {
  const data = sample();
  data.items[1].evidence = [{...data.items[0].evidence[0], name:'private.pdf'}];
  const files = await unzip(await archive(data,'Study','claim'));
  assert.deepEqual(Object.keys(files).sort(), ['evidence/001-001.pdf','items.csv','report.html']);
  const html = strFromU8(files['report.html']);
  const csv = strFromU8(files['items.csv']);
  assert.doesNotMatch(html + csv, /Book|private\.pdf/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /TEST-POLICY/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(csv, /"'=TEST\(\)"/);
  assert.match(csv, /"2","20.11","40.22","49.57","99.14"/);
  assert.equal(strFromU8(files['evidence/001-001.pdf']), 'proof');
  const full = await unzip(await archive(data,'Study','inventory'));
  assert.match(strFromU8(full['report.html']), /Book/);
  assert.doesNotMatch(strFromU8(full['report.html']), /TEST-POLICY/);
  await assert.rejects(archive(empty('study'),'Study','claim'));
});

test('backup restores incident, skipped suggestions and evidence only to the original room', async () => {
  const data = sample();
  const backup = await archive(data,'Study','backup');
  const current = {...empty('study'),revision:4};
  const result = await restore(backup,current);
  assert.equal(result.revision,4);
  assert.deepEqual(result.incident,data.incident);
  assert.deepEqual(result.dismissed,data.dismissed);
  assert.equal(result.items[1].replacement,null);
  assert.equal(await result.items[0].evidence[0].blob.text(),'proof');
  await assert.rejects(restore(backup,empty('kitchen')),/this room/);
  await assert.rejects(restore(await archive(data,'Study','claim'),current),/backup ZIP/);
  const files = await unzip(backup);
  delete files['evidence/001-001.pdf'];
  await assert.rejects(restore(new Blob([zipSync(files,{level:0})]),current),/attachment/);
});

test('purchase import fills gaps, keeps prior edits and skips removals on subsequent loads', async () => {
  const current=sample();
  current.revision=7;
  const item=current.items[0];
  const purchase={...item, id:'source-1', name:'Updated label', quantity:1, stolen:0, paid:null, replacement:null,
    invoice:'ORDER-1', orderDate:'2024-06-21', orderLink:'https://example.org/private-record',
    seller:'Test shop', notes:'Source sheet', evidence:[]};
  const incoming={...empty('study'),items:[
    purchase,
    {...purchase,id:'source-2',source:'rug#2',name:'Rug'},
    {...purchase,id:'source-3',source:'',name:'Book'},
    {...purchase,id:'source-4',source:'chair#1',name:'Chair'},
  ]};
  const merged=mergePurchases(current,incoming,'set-1');
  validate(merged);
  assert.equal(merged.revision,7);
  assert.deepEqual(merged.incident,current.incident);
  assert.deepEqual(merged.items.map(i=>i.name),['Lamp','Book','Chair']);
  assert.equal(merged.items[1].invoice,'ORDER-1');
  assert.equal(merged.items[0].seller,'Test shop');
  for(const key of ['id','notes','quantity','paid','replacement','evidence','stolen','serial']) {
    assert.deepEqual(merged.items[0][key],item[key]);
  }
  assert.equal(current.items[0].seller,'');
  merged.items.pop();
  const saved=await restore(await archive(merged,'Study','backup'),empty('study'));
  assert.equal(saved.items[0].orderLink,purchase.orderLink);
  assert.equal(mergePurchases(saved,incoming,'set-1'),saved);
  assert.equal(saved.items.length,2);
  assert.throws(()=>mergePurchases(empty('hall'),incoming,'set-1'),/another room/);
  assert.throws(()=>mergePurchases(empty('study'),current,'set-1'),/stolen/);
  const old=await restore(await archive(current,'Study','backup'),saved);
  assert.equal(mergePurchases(old,incoming,'set-1'),old);
});

test('reports show order and invoice data but omit private links',async()=>{
  const data=sample();
  Object.assign(data.items[0],{invoice:'ORDER-1',orderDate:'2024-06-21',orderLink:'https://example.org/private-record'});
  for(const scope of ['inventory','claim']) {
    const files=await unzip(await archive(data,'Study',scope));
    for(const file of ['report.html','items.csv']) {
      const text=strFromU8(files[file]);
      assert.match(text,/ORDER-1/);
      assert.match(text,/2024-06-21/);
      assert.doesNotMatch(text,/private-record/);
    }
  }
});

test('price refresh respects manual amounts, private edits and deletions',async()=>{
  const current=sample();
  current.imports=['original'];
  const estimate={date:'2026-12-17',basis:'Comparable item',links:['https://example.org/price']};
  const original=sample().items.map(i=>({...i,stolen:0,replacement:5000,estimate}));
  const incoming={...empty(current.room),imports:['original','priced'],items:[
    ...original,{...original[0],id:'deleted',source:'other#1',name:'Other'},
  ]};
  current.items[1].notes='';
  current.items[1].paid=0;
  current.items[1].name='Renamed book';
  const updated=mergePurchases(current,incoming,'priced');
  assert.equal(updated.items.length,2);
  assert.deepEqual(updated.items[0],current.items[0]);
  assert.equal(updated.items[1].replacement,5000);
  assert.equal(updated.items[1].paid,0);
  assert.equal(updated.items[1].notes,'');
  assert.equal(updated.items[1].name,'Renamed book');
  assert.deepEqual(updated.items[1].estimate,estimate);
  assert.equal(mergePurchases(updated,incoming,'priced'),updated);
  const files=await unzip(await archive(updated,'Study','inventory'));
  for(const name of ['items.csv','report.html']){
    assert.match(strFromU8(files[name]),/Comparable item/);
    assert.match(strFromU8(files[name]),/https:\/\/example.org\/price/);
  }
  const claim=await unzip(await archive(updated,'Study','claim'));
  assert.doesNotMatch(strFromU8(claim['report.html']),/Comparable item/);
  assert.throws(()=>validate({...updated,items:[{...updated.items[1],
    estimate:{...estimate,links:['javascript:alert(1)']}}]}),/estimate/);
});
