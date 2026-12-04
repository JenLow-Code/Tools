// The editorial seed is the approved publication registry. Live rows may enrich
// known products, but cannot override the approved image or publish unreviewed IDs.
const key = value => String(value ?? "").trim().toLowerCase();
// Material is deliberately a curated editorial taxonomy, independent of
// the broader Studio / Market categories and of the live API's ordering.
export const MATERIAL_CATEGORY_ORDER = Object.freeze([
  "interfaces", "casques", "monitoring", "microphones", "traitement",
  "logiciels", "midi", "enregistreurs", "consoles", "conversion", "mobilier"
]);
export function orderedMaterialCategories(categories) {
  const byId = new Map(categories.map(c => [c.id,c]));
  return MATERIAL_CATEGORY_ORDER.map(id => byId.get(id)).filter(Boolean);
}
export function groupMaterialProducts(categories, products) {
  const groups = new Map(categories.map(c => [c.id,[]]));
  for (const product of products) groups.get(product.category)?.push(product);
  return categories.map(category => ({category, products:groups.get(category.id)}))
    .filter(group => group.products.length > 0);
}
export const materialPath = id => `/assets/material-normalized/${id}.webp`;
export function approvedMaterialCatalogue(approved, live = []) {
  const index = new Map((Array.isArray(live) ? live : []).map(p => [p.legacyKey || p.id,p]));
  return approved.filter(p => /^[a-z0-9-]+$/.test(p.id) && p.materialImage === materialPath(p.id)).map(p => {
    const current=index.get(p.id);
    const matches=current && key(current.brand)===key(p.brand) && key(current.model)===key(p.model);
    return {...p,...(matches?current:{}),id:p.id,brand:p.brand,model:p.model,category:p.category,sub:p.sub,materialImage:p.materialImage,materialImageCredit:p.materialImageCredit};
  });
}
