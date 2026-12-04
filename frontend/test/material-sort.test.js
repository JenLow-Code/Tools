import test from "node:test";
import assert from "node:assert/strict";
import {groupMaterialFinishes} from "../src/material-finishes.js";
import {sortMaterialGroups} from "../src/material-sort.js";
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
 assert.deepEqual(sort("popular"),groups.map(g=>g.id));
 assert.deepEqual(sort("catalogue"),groups.map(g=>g.id));
});
