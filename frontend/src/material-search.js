import {finishFamily} from "./material-finishes.js";
export const ALL_MATERIAL_PRODUCTS="all-products";
const normalize=value=>String(value??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function matchesMaterialSearch(product,query,categoryName){
  const family=finishFamily(product.id);
  const variant=family?.variants.find(v=>v.id===product.id);
  const haystack=normalize([product.brand,product.model,product.id,categoryName,product.sub,product.description,family?.model,...Object.values(variant?.labels||{})].join(" "));
  return normalize(query).split(/\s+/).filter(Boolean).every(term=>haystack.includes(term));
}
