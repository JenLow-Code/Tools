import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {validMaterialReview,weightedReviewScore,currentMaterialReview} from "../src/material-review-utils.js";
const seed=JSON.parse(fs.readFileSync(new URL("../src/seed.json",import.meta.url),"utf8"));
const reviews=JSON.parse(fs.readFileSync(new URL("../src/material-reviews.json",import.meta.url),"utf8"));
test("review records are source-linked and belong to known exact IDs",()=>{
 for(const [id,r] of Object.entries(reviews)){
  assert.ok(seed.products.some(p=>p.id===id),id);
  assert.ok(validMaterialReview(r),id);
 }
});
test("small samples are moderated without altering the displayed rating",()=>{
 const row=Object.values(reviews)[0];
 assert.ok(weightedReviewScore({...row,rating:4.8,count:500})>weightedReviewScore({...row,rating:5,count:1}));
 assert.equal(weightedReviewScore({...row,count:0}),null);
 assert.equal(weightedReviewScore({...row,rating:6}),null);
});

test("only recent direct source observations are public; future and invalid dates fail closed",()=>{
 const now=new Date("2026-12-04T12:00:00Z");
 const row={rating:4.7,count:19,seller:"Test merchant",url:"https://example.com/product",checkedAt:"2026-12-04",method:"direct"};
 assert.equal(currentMaterialReview(row,now),true);
 assert.equal(currentMaterialReview({...row,method:"indexed"},now),false);
 assert.equal(currentMaterialReview({...row,checkedAt:"2026-11-26"},now),false);
 assert.equal(currentMaterialReview({...row,checkedAt:"2026-11-27"},now),true);
 assert.equal(currentMaterialReview({...row,checkedAt:"2026-12-05"},now),false);
 assert.equal(currentMaterialReview({...row,checkedAt:"2026-11-31"},now),false);
 assert.equal(currentMaterialReview({...row,count:0},now),false);
});
