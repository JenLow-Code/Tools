// Only an already verified Tools account can request data. The Worker independently validates the bearer.
async function get(path,token,onDenied){
 if(!token)return null;
 try{const r=await fetch(path,{headers:{Accept:"application/json",Authorization:"Bearer "+token},cache:"no-store"});if(r.status===401||r.status===403)onDenied?.(token);return r.ok?await r.json():null;}catch{return null;}
}
export const fetchCatalogue=(token,onDenied)=>get("/api/catalogue",token,onDenied);
export const fetchNews=(token,onDenied)=>get("/api/news",token,onDenied);
export const fetchTools=(token,onDenied)=>get("/api/tools",token,onDenied);
export const fetchMarket=(token,onDenied)=>get("/api/market",token,onDenied);
export async function postListing(kind,body,token,onDenied){
 if(!token)return null;
 try{const r=await fetch("/api/market/"+kind,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body),cache:"no-store"});if(r.status===401||r.status===403)onDenied?.(token);return r.ok?await r.json():null;}catch{return null;}
}
