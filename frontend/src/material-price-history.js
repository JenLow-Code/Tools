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
export {priceSeries,consecutiveSegments} from "./material-price-history-utils.js";
