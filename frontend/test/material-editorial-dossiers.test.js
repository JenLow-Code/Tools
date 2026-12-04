import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),"utf8"));
const seed=read("../src/seed.json"),editorial=read("../src/material-editorial.json"),awards=read("../src/material-awards.json"),coverage=read("../material-review-coverage.json");
test("editorial summaries and distinctions have active IDs and attributable sources",()=>{
 const ids=new Set(seed.products.map(p=>p.id));
 for(const [id,articles] of Object.entries(editorial)){
  assert.ok(ids.has(id),id);
  for(const a of articles)if(a.summaryFr){assert.ok(a.publisher&&a.title&&a.url.startsWith("https://")&&a.checkedAt&&a.evidenceMethod);assert.equal(a.rating,undefined);}
 }
 for(const [id,items] of Object.entries(awards)){
  assert.ok(ids.has(id),id);
  for(const a of items){assert.ok(a.publisher&&a.subject&&a.category&&a.year&&a.url.startsWith("https://"));assert.ok(["series","model"].includes(a.scope));assert.equal(a.rating,undefined);}
 }
 assert.equal(coverage.professionalReviewed,Object.keys(editorial).length);
});
test("series awards remain scoped and not propagated to later launches",()=>{
 assert.equal(awards["focusrite-scarlett-2i2-4th"][0].scope,"series");
 assert.equal(awards["focusrite-scarlett-18i20-4th"],undefined);
});
