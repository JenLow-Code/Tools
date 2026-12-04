import history from "./material-price-history.json";
import additional from "./material-additional-offers.json";
import {materialPrice} from "./material-prices.js";

export const priceObservations = id => (history[id]||[]).filter(p=>p.currency==="EUR"&&p.market==="FR"&&Number.isFinite(p.amount)&&p.amount>0&&p.reviewMethod==="direct_page_audit").sort((a,b)=>a.checkedAt.localeCompare(b.checkedAt));

export function merchantOffers(id){
 const primary=materialPrice(id);
 const seen=new Set(primary?[primary.seller.toLowerCase()]:[]);
 const alternatives=(additional[id]||[]).filter(p=>{
  const seller=String(p.seller||"").toLowerCase();
  if(!primary||!seller||seen.has(seller)||p.currency!=="EUR"||p.market!=="FR"||p.unit!==primary.unit||p.brand!==primary.brand||p.model!==primary.model||!Number.isFinite(p.amount)||p.amount<=0||p.reviewMethod!=="direct_page_audit")return false;
  seen.add(seller);return true;
 });
 return primary?[primary,...alternatives]:[];
}
// Separate series by merchant, exact configuration and URL. Never bridge missing days.
export function priceSeries(rows){
 const groups=new Map();
 for(const p of rows){
  const key=JSON.stringify([p.seller,p.url,p.unit,p.brand,p.model]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(p);
 }
 return [...groups.values()].map(g=>g.sort((a,b)=>a.checkedAt.localeCompare(b.checkedAt)));
}
export function consecutiveSegments(rows){
 const segments=[];
 for(const p of rows){
  const last=segments.at(-1)?.at(-1);
  if(!last||Date.parse(p.checkedAt)-Date.parse(last.checkedAt)!==86400000)segments.push([p]);
  else segments.at(-1).push(p);
 }
 return segments;
}
