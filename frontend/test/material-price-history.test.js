import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {priceSeries,consecutiveSegments} from "../src/material-price-history-utils.js";
const read=path=>JSON.parse(fs.readFileSync(new URL(path,import.meta.url),"utf8"));
const seed=read("../src/seed.json"), prices=read("../src/material-prices.json"),history=read("../src/material-price-history.json"), candidates=read("../material-price-candidates.json");
test("all active IDs have a history and collection registry, no retired entries",()=>{
 assert.deepEqual(Object.keys(history).sort(),seed.products.map(p=>p.id).sort());
 assert.deepEqual(Object.keys(candidates).sort(),seed.products.map(p=>p.id).sort());
 for(const [id,rows] of Object.entries(history)){
  for(const p of rows){
   assert.equal(p.currency,"EUR");assert.equal(p.market,"FR");assert.equal(p.reviewMethod,"direct_page_audit");
   assert.ok(p.amount>0);assert.equal(p.unit,prices[id].unit);assert.ok(p.url&&p.checkedAt&&p.evidence);
  }
  if(prices[id].reviewMethod==="direct_page_audit"&&prices[id].amount>0)assert.ok(rows.some(p=>p.url===prices[id].url&&p.checkedAt===prices[id].checkedAt&&p.amount===prices[id].amount));
 }
});
test("different merchants and configurations never share a trend; missing dates split lines",()=>{
 const a={seller:"A",url:"https://example.com/a",unit:"single",brand:"X",model:"Y",checkedAt:"2026-12-01",amount:100};
 const b={...a,checkedAt:"2026-12-02",amount:99},c={...a,checkedAt:"2026-12-04",amount:98};
 assert.deepEqual(consecutiveSegments([a,b,c]),[[a,b],[c]]);
 assert.equal(priceSeries([a,b,c,{...a,seller:"B"},{...a,unit:"pair"}]).length,3);
});
