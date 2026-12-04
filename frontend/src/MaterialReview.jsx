import React from "react";
import {materialReview} from "./material-reviews.js";
import editorial from "./material-editorial.json";
import {useT} from "./i18n.jsx";
const labels={fr:["avis","Évaluation du revendeur","Relevé indexé, potentiellement ancien","Consulté le"],en:["reviews","Retailer rating","Indexed snapshot, may be outdated","Checked"],de:["Bewertungen","Händlerbewertung","Indexierter, möglicherweise älterer Stand","Geprüft am"],pt:["avaliações","Avaliação do vendedor","Registo indexado, possivelmente antigo","Consultado em"]};
export default function MaterialReview({product,detail=false}){
 const {locale}=useT();
 const r=materialReview(product.id);
 const missing={fr:"Aucun avis client vérifié disponible",en:"No verified customer reviews available",de:"Keine verifizierten Kundenbewertungen verfügbar",pt:"Sem avaliações verificadas de clientes"};
 const articles=editorial[product.id]||[];
 const proLabel={fr:"Tests professionnels",en:"Professional reviews",de:"Fachtests",pt:"Testes profissionais"}[locale]||"Professional reviews";
 const pro=articles.length>0&&<div className="material-editorial"><small>{proLabel} · {articles.map(a=><a key={a.url} href={a.url} target="_blank" rel="noreferrer" title={a.title}>{a.publisher}{a.published?" ("+a.published+")":""}</a>)}</small></div>;
 if(!r)return <> <div className="material-review material-review-unrated" data-review-status="unrated"><small>{missing[locale]||missing.en}</small></div>{pro}</>;
 const [reviews,source,indexed,checked]=labels[locale]||labels.en;
 const note=new Intl.NumberFormat(locale,{minimumFractionDigits:1,maximumFractionDigits:1}).format(r.rating);
 const count=new Intl.NumberFormat(locale).format(r.count);
 const label=note+"/5 · "+count+" "+reviews+" · "+r.seller;
 return <><div className="material-review" data-review-status="sourced" data-review-count={r.count} data-review-rating={r.rating}>
   <a href={r.url} target="_blank" rel="noreferrer" aria-label={source+": "+label} title={label+" — "+(r.method==="indexed"?indexed:checked+" "+r.checkedAt)}><span className="material-review-stars" aria-hidden="true" style={{"--rating-fill":r.rating/5*100+"%"}}>★★★★★</span><span>{note}/5 ({count}) · {r.seller}</span></a>
   {<small>{r.method==="indexed"?indexed+(r.snapshotAge?" ("+r.snapshotAge+")":r.snapshotAgeMonths?" (~"+r.snapshotAgeMonths+" mo.)":"")+" · ":""}{checked} {r.checkedAt}</small>}
 </div>{pro}</>;
}
