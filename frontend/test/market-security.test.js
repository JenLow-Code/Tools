import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker/index.js";
let queries=0;
const DB={prepare(){queries++;throw Error("must not query")}};
const valid={fetch:async()=>Response.json({user:{id:"u",profile_id:"p",product:"tools",account_status:"active"}})};
const request=(path,token,method="GET")=>new Request("https://tools.example"+path,{method,headers:token?{Authorization:"Bearer "+token}:{}});
test("all functional API reads and writes deny anonymous access without querying D1",async()=>{
 queries=0;
 for(const p of ["/api/catalogue","/api/categories","/api/products","/api/products/x","/api/news","/api/tools","/api/market","/api/market/offers","/api/market/requests"]){
  const r=await worker.fetch(request(p,null,p.endsWith("offers")||p.endsWith("requests")?"POST":"GET"),{DB,SECURITY:valid});
  assert.equal(r.status,401);assert.equal(r.headers.get("cache-control"),"no-store");
 }
 assert.equal(queries,0);
});
test("invalid, cross-branch, inactive and unavailable security fail closed",async()=>{
 for(const [SECURITY,status] of [[{fetch:async()=>Response.json({}, {status:401})},401],[{fetch:async()=>Response.json({user:{id:"u",profile_id:"p",product:"network",account_status:"active"}})},403],[{fetch:async()=>Response.json({user:{id:"u",profile_id:"p",product:"tools",account_status:"inactive"}})},403],[undefined,503]]){
  assert.equal((await worker.fetch(request("/api/catalogue","token"),{DB,SECURITY})).status,status);
 }
 assert.equal(queries,0);
});
test("verified Tools bearer reaches D1; market writes remain disabled",async()=>{
 const seen=[];const SECURITY={fetch:async r=>{seen.push(r.headers.get("Authorization"));return valid.fetch();}};
 const readable={prepare:()=>({bind:()=>({all:async()=>({results:[]})})})};
 assert.equal((await worker.fetch(request("/api/catalogue","tools-token"),{DB:readable,SECURITY})).status,200);
 for(const kind of ["offers","requests"]){const r=await worker.fetch(request("/api/market/"+kind,"tools-token","POST"),{DB,SECURITY});assert.equal(r.status,503);assert.equal((await r.json()).error,"market_publication_not_available");}
 assert.deepEqual(seen,["Bearer tools-token","Bearer tools-token","Bearer tools-token"]);
});
