import test from "node:test";
import assert from "node:assert/strict";
import { readNavigation, saveNavigation, toggleCompared, MAX_COMPARE, routeFromPath, pathForNavigation } from "../src/ui-state.js";
test("restore the current page and studio/comparison state after refresh",()=>{
  const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const state={page:"equipment",studioId:"s1",studioOpen:true,exploreTab:"compare",compareIds:["a","b"],trayCollapsed:true};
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

test("explicit deep links take priority over persisted navigation",()=>{
  const saved={page:"studio",studioOpen:false,compareIds:["a","b"],trayCollapsed:true};
  const r=routeFromPath("/equipment/compare",saved);
  assert.equal(r.page,"equipment");
  assert.equal(r.exploreTab,"compare");
  assert.deepEqual(r.compareIds,["a","b"]);
  assert.equal(r.trayCollapsed,true);
  assert.equal(pathForNavigation(r),"/equipment/compare");
  assert.equal(pathForNavigation(routeFromPath("/news",r)),"/news");
  assert.equal(pathForNavigation(routeFromPath("/market",r)),"/market");
  assert.equal(pathForNavigation(routeFromPath("/studio/my%20studio",r)),"/studio/my%20studio");
  assert.equal(pathForNavigation(routeFromPath("/",r)),"/equipment/compare");
});

test("material category links round-trip and root clears category",()=>{
 const r=routeFromPath("/equipment/interfaces",{});
 assert.equal(r.materialCategory,"interfaces");
 assert.equal(pathForNavigation(r),"/equipment/interfaces");
 assert.equal(routeFromPath("/equipment",r).materialCategory,undefined);
 assert.equal(pathForNavigation(routeFromPath("/equipment/invalid",r)),"/equipment");
});

test("all-products route is distinct from category landing and survives refresh",()=>{
 const route=routeFromPath("/equipment/all-products",{});
 assert.equal(route.materialCategory,"all-products");
 assert.equal(pathForNavigation(route),"/equipment/all-products");
 assert.equal(routeFromPath("/equipment",route).materialCategory,undefined);
});
