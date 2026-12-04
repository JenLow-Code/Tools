import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogueBrands} from '../src/material-brands.js';

test('brand ticker deduplicates aliases and separates credited collaborations',()=>{
  assert.deepEqual(catalogueBrands([{brand:'Focusrite / Klevgrand'},{brand:'Focusrite'},{brand:'HEDD'},{brand:'HEDD Audio'},{brand:'akg'},{brand:'AKG'},{brand:' '},{}]),['akg','Focusrite','HEDD Audio','Klevgrand']);
});
test('brand ticker is driven by catalogue updates',()=>{
  assert.deepEqual(catalogueBrands([{brand:'Yamaha'},{brand:'Arturia'}]),['Arturia','Yamaha']);
  assert.deepEqual(catalogueBrands([]),[]);
});
