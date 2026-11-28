import test from "node:test";
import assert from "node:assert/strict";
import { readNavigation, saveNavigation, toggleCompared, MAX_COMPARE } from "../src/ui-state.js";
test("restore the current page and studio/comparison state after refresh",()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const state={page:"equipment",studioId:"s1",studioOpen:true,exploreTab:"compare",compareIds:["a","b"]};
  saveNavigation(state,storage);
  assert.deepEqual(readNavigation(storage),state);
  saveNavigation({page:"unknown",compareIds:["a","a",null]},storage);
  assert.equal(readNavigation(storage).page,"studio");
  assert.deepEqual(readNavigation(storage).compareIds,["a"]);
});
test("comparison selects and deselects products without exceeding six",()=>{
  let ids=[];
  for(let i=0;i<MAX_COMPARE;i++)ids=toggleCompared(ids,String(i));
  assert.equal(ids.length,6);
  assert.deepEqual(toggleCompared(ids,"extra"),ids);
  ids=toggleCompared(ids,"2");
  assert.equal(ids.length,5);
  assert.ok(!ids.includes("2"));
  assert.equal(toggleCompared(ids,"extra").length,6);
});
