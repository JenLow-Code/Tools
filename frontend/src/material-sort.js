import {selectedFinish} from "./material-finishes.js";
import {validMaterialReview,weightedReviewScore} from "./material-review-utils.js";
export const MATERIAL_SORT_OPTIONS=[
 {id:"catalogue",label:"Catalogue order"},
 {id:"price-asc",label:"Price: low to high"},
 {id:"price-desc",label:"Price: high to low"},
 {id:"newest",label:"Latest catalogue additions"},
 {id:"name-asc",label:"Alphabetical order (A–Z)"},
 {id:"name-desc",label:"Alphabetical order (Z–A)"},
 {id:"popular",label:"Popularity (review count)"},
 {id:"rating",label:"Best rated (weighted)"},
 {id:"reviews",label:"Number of reviews"}
];
export function sortMaterialGroups(groups,{sort="catalogue",selection={},priceFor=()=>null,reviewFor=()=>null,catalogue=[],locale="fr"}={}){
 if(sort==="catalogue"||!MATERIAL_SORT_OPTIONS.some(o=>o.id===sort&&!o.disabled))return [...groups];
 const collator=new Intl.Collator(locale,{numeric:true,sensitivity:"base"});
 const positions=new Map(catalogue.map((p,i)=>[p.id,i]));
 const name=g=>selectedFinish(g,selection).brand+" "+g.model;
 const amount=g=>{
   const offer=priceFor(selectedFinish(g,selection).id);
   return offer?.currency==="EUR"&&offer.status!=="unverified"&&typeof offer.amount==="number"&&Number.isFinite(offer.amount)&&offer.amount>=0?offer.amount:null;
 };
 // A new finish must not make an existing model a new catalogue addition.
 const firstPosition=g=>Math.min(...(g.family?.variants||g.products).map(p=>positions.get(p.id)??Infinity));
 return [...groups].sort((a,b)=>{
   let cmp=0;
   if(sort==="name-asc"||sort==="name-desc")cmp=collator.compare(name(a),name(b))*(sort==="name-desc"?-1:1);
   else if(sort==="price-asc"||sort==="price-desc"){
     const x=amount(a),y=amount(b);
     if(x===null||y===null)cmp=x===y?0:x===null?1:-1;
     else cmp=(x-y)*(sort==="price-desc"?-1:1);
   }else if(["popular","rating","reviews"].includes(sort)){
     const x=reviewFor(selectedFinish(a,selection).id),y=reviewFor(selectedFinish(b,selection).id);
     const vx=validMaterialReview(x),vy=validMaterialReview(y);
     if(!vx||!vy)cmp=vx===vy?0:vx?-1:1;
     else if(sort==="rating")cmp=weightedReviewScore(y)-weightedReviewScore(x)||y.count-x.count;
     else cmp=y.count-x.count||(sort==="popular"?weightedReviewScore(y)-weightedReviewScore(x):0);
   }else if(sort==="newest"){
     const x=firstPosition(a),y=firstPosition(b);
     cmp=x===y?0:x===Infinity?1:y===Infinity?-1:y-x;
   }
   return cmp||collator.compare(name(a),name(b))||collator.compare(a.id,b.id);
 });
}
