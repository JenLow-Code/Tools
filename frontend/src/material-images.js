// The editorial seed is the approved publication registry. Live rows may enrich
// known products, but cannot override the approved image or publish unreviewed IDs.
const key = value => String(value ?? "").trim().toLowerCase();
export const materialPath = id => `/assets/material-normalized/${id}.webp`;
export function approvedMaterialCatalogue(approved, live = []) {
  const index = new Map((Array.isArray(live) ? live : []).map(p => [p.legacyKey || p.id,p]));
  return approved.filter(p => /^[a-z0-9-]+$/.test(p.id) && p.materialImage === materialPath(p.id)).map(p => {
    const current=index.get(p.id);
    const matches=current && key(current.brand)===key(p.brand) && key(current.model)===key(p.model);
    return {...p,...(matches?current:{}),id:p.id,brand:p.brand,model:p.model,materialImage:p.materialImage,materialImageCredit:p.materialImageCredit};
  });
}
