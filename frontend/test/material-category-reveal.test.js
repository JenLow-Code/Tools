import {test} from 'node:test';
import assert from 'node:assert/strict';
import {categoryRevealScale} from '../src/material-category-reveal.js';

const base={sectionTop:640,viewportHeight:900,maxScroll:800};
test('category directory smoothly grows and returns to normal dimensions',()=>{
  const at=y=>categoryRevealScale({...base,scrollY:y});
  assert.equal(at(0),.68);
  assert.ok(at(100)>.68);
  assert.ok(at(100)<at(250));
  assert.equal(at(352),1);
  assert.equal(at(800),1);
  assert.equal(at(0),.68);
});
test('short pages reach full scale at bottom and reduced motion is static',()=>{
  assert.equal(categoryRevealScale({...base,scrollY:100,maxScroll:100}),1);
  assert.equal(categoryRevealScale({...base,scrollY:0,maxScroll:0}),1);
  assert.equal(categoryRevealScale({...base,scrollY:0,reducedMotion:true}),1);
  assert.equal(categoryRevealScale({...base,scrollY:0,compactScale:.9}),.9);
});
