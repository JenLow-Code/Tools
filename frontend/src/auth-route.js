import {MATERIAL_CATEGORY_ORDER} from "./material-images.js";
import {ALL_MATERIAL_PRODUCTS} from "./material-search.js";
// Keep the existing approved Tools root return URL. Never follow another branch's OAuth URL.
export function isToolsAuthEntry(href){
 const u=new URL(href), hash=new URLSearchParams(u.hash.slice(1));
 return ['/login','/login/','/auth/callback','/auth/callback/'].includes(u.pathname)||u.searchParams.get('login')==='1'||u.searchParams.has('code')||u.searchParams.has('error')||u.searchParams.has('error_code')||hash.has('error');
}
export function validToolsOAuthDestination(href,providerOrigin,callback){
 try{const u=new URL(href);return u.protocol==='https:'&&u.origin===new URL(providerOrigin).origin&&u.pathname==='/auth/v1/authorize'&&u.searchParams.get('provider')==='google'&&u.searchParams.get('redirect_to')===callback;}catch{return false;}
}

// Allow only internal Tools routes when restoring the page after authentication.
export function protectedDestination(path){
 if([...MATERIAL_CATEGORY_ORDER,ALL_MATERIAL_PRODUCTS].some(id=>path==="/equipment/"+id))return path;
 return /^\/(studio(?:\/[^/]+)?|equipment(?:\/compare)?|news|market|tools)$/.test(path)?path:"/studio";
}
