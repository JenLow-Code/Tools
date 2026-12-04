import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {approvedMaterialCatalogue,materialPath,orderedMaterialCategories,groupMaterialProducts,MATERIAL_CATEGORY_ORDER} from '../src/material-images.js';
const seed=JSON.parse(fs.readFileSync(new URL('../src/seed.json',import.meta.url),'utf8'));
test('all editorial products carry the canonical normalized image',()=>{
 const rows=approvedMaterialCatalogue(seed.products);
 assert.equal(rows.length,seed.products.length);
 for(const p of rows)assert.equal(p.materialImage,materialPath(p.id));
});
test('a live catalogue cannot replace an approved image or publish unapproved products',()=>{
 const first=seed.products[0];
 const live=[{...first,image:'/assets/products/old.jpg',materialImage:'/wrong.webp',description:'Enriched'},{id:'unreviewed',brand:'X',model:'Y',materialImage:'/assets/material-normalized/unreviewed.webp'}];
 const rows=approvedMaterialCatalogue(seed.products,live);
 assert.equal(rows.length,seed.products.length);
 assert.equal(rows[0].materialImage,first.materialImage);
 assert.equal(rows[0].description,'Enriched');
 assert.ok(!rows.some(p=>p.id==='unreviewed'));
});
test('a reused ID with mismatched brand or model cannot override catalogue identity',()=>{
 const first=seed.products[0],rows=approvedMaterialCatalogue(seed.products,[{...first,model:'Wrong model',description:'Bad'}]);
 assert.equal(rows[0].model,first.model);
 assert.equal(rows[0].description,first.description);
});
test('unapproved seed rows do not enter the material catalogue',()=>{
 assert.deepEqual(approvedMaterialCatalogue([{id:'new-product',brand:'X',model:'Y',image:'/old.jpg'}]),[]);
});

test('Material taxonomy contains exactly eleven sections in the requested order and covers every approved product once',()=>{
 const categories=orderedMaterialCategories([...seed.categories].reverse());
 assert.deepEqual(categories.map(c=>c.id),["interfaces","casques","monitoring","microphones","traitement","logiciels","midi","enregistreurs","consoles","conversion","mobilier"]);
 const groups=groupMaterialProducts(categories,approvedMaterialCatalogue(seed.products));
 assert.deepEqual(groups.map(g=>g.category.id),MATERIAL_CATEGORY_ORDER);
 const ids=groups.flatMap(g=>g.products.map(p=>p.id));
 assert.equal(ids.length,seed.products.length);
 assert.equal(new Set(ids).size,seed.products.length);
 for(const g of groups)assert.ok(g.products.every(p=>p.category===g.category.id));
});
test('live enrichment cannot change the approved Material category or subtype',()=>{
 const first=seed.products[0];
 const rows=approvedMaterialCatalogue(seed.products,[{...first,category:"accessoires",sub:"Racks"}]);
 assert.equal(rows[0].category,first.category);
 assert.equal(rows[0].sub,first.sub);
});
test('grouping works with filtered results and omits empty sections',()=>{
 const rows=approvedMaterialCatalogue(seed.products).filter(p=>p.category==="microphones");
 const groups=groupMaterialProducts(orderedMaterialCategories(seed.categories),rows);
 assert.equal(groups.length,1);
 assert.equal(groups[0].category.id,"microphones");
 assert.deepEqual(groups[0].products,rows);
});

test('retired monitors cannot be resurrected by a stale live catalogue; historical data is retained',()=>{
 const archived=JSON.parse(fs.readFileSync(new URL('../material-retired-products.json',import.meta.url),'utf8'));
 const ids=['jbl-305p-mkii','mackie-cr3-x'];
 assert.deepEqual(archived.map(r=>r.product.id).sort(),ids);
 const live=archived.map(r=>r.product);
 const active=approvedMaterialCatalogue(seed.products,live);
 for(const id of ids){
  assert.ok(!seed.products.some(p=>p.id===id),id);
  assert.ok(!active.some(p=>p.id===id),id);
 }
 assert.equal(active.length,seed.products.length);
 for(const r of archived){assert.ok(r.imageApproval&&r.price&&r.review);assert.ok(fs.existsSync(new URL('../public'+r.product.materialImage,import.meta.url)));}
});
