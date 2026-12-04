import React from "react";
import {priceObservations,priceSeries,consecutiveSegments} from "./material-price-history.js";
import {displayPrice} from "./material-prices.js";

const labels={fr:{empty:"Aucun relevé de prix direct publié. Aucun historique ne sera inventé.",single:"Premier relevé disponible. Une évolution ne pourra être calculée qu’après de nouveaux relevés comparables.",note:"Prix relevés en euros pour la France, hors livraison. Chaque série conserve le même vendeur et conditionnement. Les jours sans observation restent vides.",details:"Voir les relevés et leurs sources",date:"Date",seller:"Vendeur",price:"Prix",source:"Source",aria:"Historique des prix observés"},en:{empty:"No direct price observation published. No history is invented.",single:"First observation available. Changes require further comparable observations.",note:"Observed prices in euros for France, excluding shipping. Each series retains the same seller and configuration. Missing days remain blank.",details:"View observations and sources",date:"Date",seller:"Seller",price:"Price",source:"Source",aria:"Observed price history"},de:{empty:"Keine direkte Preiserhebung veröffentlicht.",single:"Erste Preiserhebung. Änderungen erfordern weitere vergleichbare Erhebungen.",note:"Preise in Euro für Frankreich, ohne Versand. Jede Reihe behält denselben Händler und dieselbe Konfiguration bei. Fehlende Tage bleiben leer.",details:"Erhebungen und Quellen",date:"Datum",seller:"Händler",price:"Preis",source:"Quelle",aria:"Preisverlauf"},pt:{empty:"Nenhum preço diretamente observado publicado.",single:"Primeiro registo. A evolução exige novos registos comparáveis.",note:"Preços em euros para França, sem portes. Cada série mantém o vendedor e a configuração. Dias sem registos ficam em branco.",details:"Ver registos e fontes",date:"Data",seller:"Vendedor",price:"Preço",source:"Fonte",aria:"Histórico de preços"}};
const colors=["#306b99","#a77634","#467e65","#785a91"];
export default function MaterialPriceHistory({id,locale}){
 const l=labels[locale]||labels.en;
 const rows=priceObservations(id);
 if(!rows.length)return <p className="pd-muted">{l.empty}</p>;
 const groups=priceSeries(rows), dates=rows.map(p=>Date.parse(p.checkedAt)), values=rows.map(p=>p.amount);
 const minDate=Math.min(...dates),maxDate=Math.max(...dates),lo=Math.min(...values),hi=Math.max(...values);
 const pad=Math.max(1,(hi-lo)*.12,hi*.015),bottom=lo-pad,top=hi+pad;
 const x=p=>minDate===maxDate?230:70+(Date.parse(p.checkedAt)-minDate)/(maxDate-minDate)*370;
 const y=p=>22+(top-p.amount)/(top-bottom)*126;
 const date=d=>new Intl.DateTimeFormat(locale,{dateStyle:"short",timeZone:"UTC"}).format(new Date(d));
 return <div className="pd-price-history" data-observation-count={rows.length}>
  <p className="pd-muted">{l.note}</p>
  {groups.every(g=>g.length===1)&&<p className="pd-muted">{l.single}</p>}
  <svg className="pd-history-chart" viewBox="0 0 460 185" role="img" aria-label={l.aria}>
   {[top,(top+bottom)/2,bottom].map(v=><g key={v}><line x1="70" x2="440" y1={y({amount:v})} y2={y({amount:v})} stroke="#dce5eb"/><text x="64" y={y({amount:v})+4} textAnchor="end" fontSize="10" fill="#617482">{displayPrice({amount:v},locale)}</text></g>)}
   {groups.map((g,i)=><g key={i}>{consecutiveSegments(g).map((seg,j)=>seg.length>1&&<polyline key={j} points={seg.map(p=>x(p)+","+y(p)).join(" ")} fill="none" stroke={colors[i%colors.length]} strokeWidth="2"/>)}{g.map((p,j)=><circle key={j} cx={x(p)} cy={y(p)} r="4" fill={colors[i%colors.length]}><title>{p.seller+" · "+date(p.checkedAt)+" · "+displayPrice(p,locale)}</title></circle>)}</g>)}
   <text x={minDate===maxDate?230:70} y="170" textAnchor={minDate===maxDate?"middle":"start"} fontSize="10" fill="#617482">{date(minDate)}</text>
   {minDate!==maxDate&&<text x="440" y="170" textAnchor="end" fontSize="10" fill="#617482">{date(maxDate)}</text>}
  </svg>
  <div className="pd-history-legend">{groups.map((g,i)=><span key={i}><i style={{background:colors[i%colors.length]}}/>{g[0].seller} · {displayPrice(g.at(-1),locale)}</span>)}</div>
  <details><summary>{l.details}</summary><div className="pd-history-rows">{rows.map((p,i)=><div key={i}><span>{date(p.checkedAt)} · {p.seller}</span><strong>{displayPrice(p,locale)}</strong><a href={p.sourceUrl||p.url} target="_blank" rel="noopener noreferrer">{l.source} ↗</a></div>)}</div></details>
 </div>;
}
