import React from "react";
import {materialReview} from "./material-reviews.js";
import {useT} from "./i18n.jsx";
const labels={fr:["avis","Évaluation du revendeur","Relevé indexé, potentiellement ancien","Consulté le"],en:["reviews","Retailer rating","Indexed snapshot, may be outdated","Checked"],de:["Bewertungen","Händlerbewertung","Indexierter, möglicherweise älterer Stand","Geprüft am"],pt:["avaliações","Avaliação do vendedor","Registo indexado, possivelmente antigo","Consultado em"]};
export default function MaterialReview({product,detail=false}){
 const {locale}=useT();
 const r=materialReview(product.id);
 const missing={fr:"Aucun avis vérifié disponible",en:"No verified reviews available",de:"Keine verifizierten Bewertungen verfügbar",pt:"Sem avaliações verificadas disponíveis"};
 if(!r)return <div className="material-review material-review-unrated" data-review-status="unrated"><small>{missing[locale]||missing.en}</small></div>;
 const [reviews,source,indexed,checked]=labels[locale]||labels.en;
 const note=new Intl.NumberFormat(locale,{minimumFractionDigits:1,maximumFractionDigits:1}).format(r.rating);
 const count=new Intl.NumberFormat(locale).format(r.count);
 const label=note+"/5 · "+count+" "+reviews+" · "+r.seller;
 return <div className="material-review" data-review-status="sourced" data-review-count={r.count} data-review-rating={r.rating}>
   <a href={r.url} target="_blank" rel="noreferrer" aria-label={source+": "+label} title={label+" — "+(r.method==="indexed"?indexed:checked+" "+r.checkedAt)}><span className="material-review-stars" aria-hidden="true" style={{"--rating-fill":r.rating/5*100+"%"}}>★★★★★</span><span>{note}/5 ({count}) · {r.seller}</span></a>
   {(detail||r.method==="indexed")&&<small>{r.method==="indexed"?indexed+" · ":""}{checked} {r.checkedAt}</small>}
 </div>;
}
