import test from "node:test";
import assert from "node:assert/strict";
import {groupMaterialFinishes} from "../src/material-finishes.js";
import {MATERIAL_SORT_OPTIONS,sortMaterialGroups} from "../src/material-sort.js";
const catalogue=[{id:"a",brand:"Alpha",model:"2"},{id:"wavebone-headquarter-wood",brand:"Wavebone",model:"Wood"},{id:"b",brand:"Beta",model:"10"},{id:"c",brand:"Gamma",model:"1"},{id:"wavebone-headquarter-black",brand:"Wavebone",model:"Black"},{id:"d",brand:"Delta",model:"1"}];
const groups=groupMaterialFinishes(catalogue);
const prices={a:0,b:20,c:null,d:600,"wavebone-headquarter-wood":619,"wavebone-headquarter-black":589};
const sort=(mode,selection={})=>sortMaterialGroups(groups,{sort:mode,selection,catalogue,priceFor:id=>({currency:"EUR",status:prices[id]===null?"unverified":"listed",amount:prices[id]})}).map(g=>g.id);
test("price sort includes free products, unknown prices last, and uses the selected finish",()=>{
 assert.deepEqual(sort("price-asc"),["a","b","d","wavebone-headquarter","c"]);
 assert.deepEqual(sort("price-desc"),["wavebone-headquarter","d","b","a","c"]);
 assert.deepEqual(sort("price-asc",{"wavebone-headquarter":"wavebone-headquarter-black"}),["a","b","wavebone-headquarter","d","c"]);
});
test("alphabetical and latest additions preserve groups without treating a new finish as a new model",()=>{
 assert.deepEqual(sort("name-asc"),["a","b","d","c","wavebone-headquarter"]);
 assert.deepEqual(sort("name-desc"),["wavebone-headquarter","c","d","b","a"]);
 assert.deepEqual(sort("newest"),["d","c","b","wavebone-headquarter","a"]);
 assert.deepEqual(sort("popular"),sort("name-asc"));
 assert.deepEqual(sort("catalogue"),groups.map(g=>g.id));
});

test("reviews are sorted by count or weighted score; unknown reviews go last and variants stay distinct",()=>{
 const row=(rating,count)=>({rating,count,seller:"Example",url:"https://example.com/product",checkedAt:"2026-12-04",method:"direct"});
 const reviews={a:row(4.8,500),b:row(5,1),d:row(4.4,800),"wavebone-headquarter-wood":row(4.7,30),"wavebone-headquarter-black":row(4.9,1000)};
 const ranked=(mode,selection={})=>sortMaterialGroups(groups,{sort:mode,selection,reviewFor:id=>reviews[id],catalogue}).map(g=>g.id);
 assert.deepEqual(ranked("rating"),["a","wavebone-headquarter","d","b","c"]);
 assert.deepEqual(ranked("reviews"),["d","a","wavebone-headquarter","b","c"]);
 assert.deepEqual(ranked("popular",{"wavebone-headquarter":"wavebone-headquarter-black"}),["wavebone-headquarter","d","a","b","c"]);
});

test("only one count sort is visible; old popularity mode remains an alias",()=>{
 assert.equal(MATERIAL_SORT_OPTIONS.filter(x=>["popular","reviews"].includes(x.id)).length,1);
 assert.deepEqual(sort("popular"),sort("reviews"));
});
