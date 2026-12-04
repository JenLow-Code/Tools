import React from "react";
import {finishFamily,finishLabel} from "./material-finishes.js";
export default function MaterialFinishSwatches({product,products,locale,onSelect}){
  const family=finishFamily(product.id);
  if(!family)return null;
  const allowed=new Set(products.map(p=>p.id));
  const label={fr:"Coloris",en:"Finish",de:"Farbe",pt:"Acabamento"}[locale]||"Finish";
  const selected=family.variants.find(v=>v.id===product.id);
  return <div className="material-finishes">
    <div className="material-finish-options" role="group" aria-label={label}>
      {family.variants.filter(v=>allowed.has(v.id)).map(v=><button key={v.id} type="button"
        className="material-finish-swatch" data-variant-id={v.id}
        style={{"--finish-color":v.color}} aria-label={label+" : "+finishLabel(v,locale)}
        aria-pressed={v.id===product.id} title={finishLabel(v,locale)} onClick={()=>onSelect(v.id)}/>)}
    </div>
    <span className="material-finish-label" aria-live="polite">{finishLabel(selected,locale)}</span>
  </div>;
}
