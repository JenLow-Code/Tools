import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {matchesMaterialSearch} from "../src/material-search.js";
const seed=JSON.parse(fs.readFileSync(new URL("../src/seed.json",import.meta.url),"utf8"));
const category=p=>seed.categories.find(c=>c.id===p.category).name;
const find=q=>seed.products.filter(p=>matchesMaterialSearch(p,q,category(p)));
test("search matches all query terms independently of case, accents, punctuation and word order",()=>{
 assert.equal(find("").length,seed.products.length);
 assert.deepEqual(find("ZAOR chene").map(p=>p.id),["zaor-onda-mkii-angled-oak"]);
 assert.ok(find("studiodesk sd 120 millenium").length>=3);
 assert.ok(find("microphones").some(p=>p.category==="microphones"));
 assert.equal(find("nonexistent-xyz-991").length,0);
});
