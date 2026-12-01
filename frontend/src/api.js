// Only an already verified Tools account can request data. The Worker independently validates the bearer.
async function get(path,token){
 if(!token)return null;
 try{const r=await fetch(path,{headers:{Accept:"application/json",Authorization:"Bearer "+token},cache:"no-store"});return r.ok?await r.json():null;}catch{return null;}
}
export const fetchCatalogue=token=>get("/api/catalogue",token);
export const fetchNews=token=>get("/api/news",token);
export const fetchTools=token=>get("/api/tools",token);
export const fetchMarket=token=>get("/api/market",token);
export async function postListing(kind,body,token){
 if(!token)return null;
 try{const r=await fetch("/api/market/"+kind,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body),cache:"no-store"});return r.ok?await r.json():null;}catch{return null;}
}
