import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {MATERIAL_FINISH_FAMILIES,groupMaterialFinishes,selectedFinish} from '../src/material-finishes.js';
const seed=JSON.parse(fs.readFileSync(new URL('../src/seed.json',import.meta.url),'utf8'));
test('only explicitly registered furniture finishes are grouped; every reference is preserved',()=>{
 const groups=groupMaterialFinishes(seed.products);
 const groupedVariants=MATERIAL_FINISH_FAMILIES.reduce((sum,family)=>sum+family.variants.length-1,0);
 assert.equal(groups.length,seed.products.length-groupedVariants);
 assert.equal(groups.filter(g=>g.family).length,8);
 assert.equal(groups.filter(g=>g.products[0].category==='mobilier').length,24);
 assert.deepEqual(groups.flatMap(g=>g.products.map(p=>p.id)).sort(),seed.products.map(p=>p.id).sort());
 for(const family of MATERIAL_FINISH_FAMILIES){
  const g=groups.find(x=>x.id===family.id);
  assert.equal(g.products.length,family.variants.length);
  assert.deepEqual(g.products.map(p=>p.id).sort(),family.variants.map(v=>v.id).sort());
  assert.equal(new Set(g.products.map(p=>p.brand)).size,1);
  assert.equal(new Set(g.products.map(p=>p.sub)).size,1);
  for(const p of g.products)assert.equal(selectedFinish(g,{[g.id]:p.id}),p);
 }
});
test('filters cannot display an excluded variant even if previously selected',()=>{
 const family=MATERIAL_FINISH_FAMILIES[0], rows=seed.products.filter(p=>p.id===family.variants[1].id);
 const [group]=groupMaterialFinishes(rows);
 assert.equal(selectedFinish(group,{[group.id]:family.variants[0].id}).id,rows[0].id);
});

test('Zaor ONDA MKII Angled offers exactly four independently selectable finishes',()=>{
 const group=groupMaterialFinishes(seed.products).find(g=>g.id==='zaor-onda-mkii-angled');
 assert.deepEqual(group.products.map(p=>p.id).sort(),['black','cherry','grey','oak'].map(c=>'zaor-onda-mkii-angled-'+c));
 for(const p of group.products)assert.equal(selectedFinish(group,{[group.id]:p.id}).id,p.id);
});

test('all five new Focal monitoring products remain independently selectable',()=>{
 const ids=['focal-alpha-50-evo','focal-alpha-65-evo','focal-alpha-80-evo','focal-alpha-twin-evo','focal-sub-one'];
 const groups=groupMaterialFinishes(seed.products);
 for(const id of ids){
  const g=groups.find(g=>g.products.some(p=>p.id===id));
  assert.ok(g,id);
  assert.equal(g.products.length,1,id);
  assert.equal(g.products[0].category,'monitoring',id);
  assert.equal(g.products[0].brand,'Focal',id);
 }
});
