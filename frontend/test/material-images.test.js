import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {approvedMaterialCatalogue,materialPath} from '../src/material-images.js';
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
