import React from "react";
import {Heart,Plus,ArrowUpRight} from "lucide-react";
import MaterialReview from "./MaterialReview.jsx";
import MaterialPrice from "./MaterialPrice.jsx";
import MaterialFinishSwatches from "./MaterialFinishSwatches.jsx";
import {merchantOffers} from "./material-price-history.js";
import MaterialPriceHistory from "./MaterialPriceHistory.jsx";
import editorial from "./material-editorial.json";
import awards from "./material-awards.json";
import {useT} from "./i18n.jsx";
import "./material-product-detail.css";

const labels={
 fr:{overview:"Présentation",offers:"Où trouver ce produit ?",history:"Historique des prix",historyEmpty:"Aucun historique de prix publié pour cette référence. Les futurs relevés seront datés et sourcés.",offersEmpty:"Aucune offre référencée.",usage:"À quel usage ?",strengths:"Points forts",limits:"À savoir",specs:"Caractéristiques techniques",reviews:"Tests professionnels",reviewsEmpty:"Aucun test professionnel référencé pour ce modèle.",sources:"Documentation et sources",sourceEmpty:"Aucune documentation supplémentaire référencée.",specEmpty:"Caractéristiques détaillées à compléter.",sourceNote:"Les informations proviennent des sources indiquées. Les prix et avis ne sont pas actualisés en temps réel ; les essais externes ne constituent pas une évaluation JenLow."},
 en:{overview:"Overview",offers:"Where to find this product?",history:"Price history",historyEmpty:"No price history published for this reference. Future observations will include dates and sources.",offersEmpty:"No listed offer.",usage:"Typical use",strengths:"Strengths",limits:"Things to know",specs:"Technical specifications",reviews:"Professional reviews",reviewsEmpty:"No professional review listed for this model.",sources:"Documentation and sources",sourceEmpty:"No additional documentation listed.",specEmpty:"Detailed specifications to be completed.",sourceNote:"Information comes from the listed sources. Prices and ratings are not live; external tests are not JenLow assessments."},
 de:{overview:"Übersicht",offers:"Wo ist dieses Produkt erhältlich?",history:"Preisverlauf",historyEmpty:"Für dieses Modell ist kein Preisverlauf veröffentlicht. Künftige Erhebungen enthalten Datum und Quelle.",offersEmpty:"Kein Angebot erfasst.",usage:"Typischer Einsatz",strengths:"Stärken",limits:"Zu beachten",specs:"Technische Daten",reviews:"Fachtests",reviewsEmpty:"Kein Fachtest für dieses Modell erfasst.",sources:"Dokumentation und Quellen",sourceEmpty:"Keine weitere Dokumentation erfasst.",specEmpty:"Detaillierte technische Daten werden ergänzt.",sourceNote:"Die Informationen stammen aus den angegebenen Quellen. Preise und Bewertungen sind nicht live; externe Tests sind keine JenLow-Bewertung."},
 pt:{overview:"Apresentação",offers:"Onde encontrar este produto?",history:"Histórico de preços",historyEmpty:"Não existe um histórico de preços publicado para esta referência. Os registos futuros incluirão datas e fontes.",offersEmpty:"Nenhuma oferta registada.",usage:"Utilização típica",strengths:"Pontos fortes",limits:"A saber",specs:"Especificações técnicas",reviews:"Testes profissionais",reviewsEmpty:"Nenhum teste profissional registado para este modelo.",sources:"Documentação e fontes",sourceEmpty:"Nenhuma documentação adicional registada.",specEmpty:"Especificações detalhadas por completar.",sourceNote:"As informações provêm das fontes indicadas. Os preços e avaliações não são em tempo real; os testes externos não são avaliações JenLow."}
};
function Section({id,title,children}){return <section className="pd-section" aria-labelledby={id}><h3 id={id}>{title}</h3>{children}</section>;}
export default function MaterialProductDetail({product,products,locale,onSelect,saved,onSave,onAdd}){
 const {t}=useT();const l=labels[locale]||labels.en;
 const articles=editorial[product.id]||[];
 const distinctions=awards[product.id]||[];
 const extra=({fr:["Distinctions éditoriales externes","Aucune distinction sourcée référencée pour ce modèle.","Synthèse de l’essai externe, pas un test JenLow.","Distinction attribuée à la gamme, non au modèle seul."],en:["External editorial awards","No sourced award listed for this model.","External review summary (French), not a JenLow test.","Award for the series, not the individual model."],de:["Externe Auszeichnungen","Keine belegte Auszeichnung erfasst.","Externe Testzusammenfassung (Französisch), kein JenLow-Test.","Auszeichnung für die Serie, nicht das Einzelmodell."],pt:["Distinções editoriais externas","Nenhuma distinção com fonte registada.","Resumo do teste externo (francês), não é um teste JenLow.","Distinção da gama, não do modelo individual."]})[locale]||["External editorial awards","No sourced award listed for this model.","External review summary (French), not a JenLow test.","Award for the series, not the individual model."];
 const offers=merchantOffers(product.id);
 const specs=Object.entries(product.specs||{}).filter(([,v])=>v!==null&&v!==undefined&&v!=="");
 const sources=[...(product.sources||[])];
 if(product.manufacturerUrl&&!sources.some(s=>s.url===product.manufacturerUrl))sources.unshift({label:product.brand,url:product.manufacturerUrl});
 return <div className="product-detail pd-layout">
  <div className="pd-overview">
   <div className="pd-media"><img src={product.materialImage} alt={product.brand+" "+product.model} width={1200} height={984}/>{product.materialImageCredit&&<span className="pd-credit">{product.materialImageCredit}</span>}</div>
   <div className="pd-body">
    <MaterialReview product={product} detail showEditorial={false}/>
    <MaterialFinishSwatches product={product} products={products} locale={locale} onSelect={onSelect}/>
    <p className="pd-desc">{product.description}</p>
    <Section id="pd-offers" title={l.offers}>{offers.length?<div className="pd-offer-list">{offers.map(offer=><MaterialPrice key={offer.url} product={product} observation={offer}/>)}</div>:<p className="pd-muted">{l.offersEmpty}</p>}</Section>
    <div className="form-actions"><button type="button" className="secondary-button" onClick={onSave}><Heart size={16} fill={saved?"currentColor":"none"}/> {saved?t("Saved"):t("Save")}</button><button type="button" className="primary-button" onClick={onAdd}><Plus size={16}/> {t("Add to my studio")}</button></div>
   </div>
  </div>
  <div className="pd-section-grid">
   <Section id="pd-overview" title={l.overview}>
    {product.usage&&<p className="pd-usage"><strong>{l.usage} </strong>{product.usage}</p>}
    {product.strengths?.length>0&&<div className="pd-points"><span className="overline">{l.strengths}</span><ul>{product.strengths.map(s=><li key={s}>{s}</li>)}</ul></div>}
    {product.limitations?.length>0&&<div className="pd-points pd-limits"><span className="overline">{l.limits}</span><ul>{product.limitations.map(s=><li key={s}>{s}</li>)}</ul></div>}
   </Section>
   <div className="pd-side-sections">
    <Section id="pd-history" title={l.history}><MaterialPriceHistory id={product.id} locale={locale}/></Section>
    <Section id="pd-editorial" title={l.reviews}>{articles.length?<ul className="pd-links">{articles.map(a=><li key={a.url}><a href={a.url} target="_blank" rel="noopener noreferrer">{a.title} <ArrowUpRight size={14}/></a><small>{a.publisher}{a.author?" · "+a.author:""}{a.published?" · "+a.published:""}</small>{a.evidenceMethod==="indexed_editorial_extract"&&<small>{({fr:"Source indexée : article complet non vérifié directement.",en:"Indexed source: full article not independently verified.",de:"Indexierte Quelle: vollständiger Artikel nicht direkt geprüft.",pt:"Fonte indexada: artigo completo não verificado diretamente."})[locale]||"Indexed source: full article not independently verified."}</small>}{a.summaryFr&&<div className="pd-editorial-summary" lang="fr"><p>{a.summaryFr}</p><small lang={locale}>{extra[2]}</small></div>}</li>)}</ul>:<p className="pd-muted">{l.reviewsEmpty}</p>}</Section>
   </div>
  </div>
  <Section id="pd-awards" title={extra[0]}>{distinctions.length?<ul className="pd-links pd-award-list">{distinctions.map(a=><li key={a.url+a.category}><a href={a.url} target="_blank" rel="noopener noreferrer">{a.publisher} · {a.year} — {a.result} · {a.category} <ArrowUpRight size={14}/></a><small>{a.subject}</small>{a.scope==="series"&&<p className="pd-muted">{extra[3]}</p>}</li>)}</ul>:<p className="pd-muted">{extra[1]}</p>}</Section>
  <Section id="pd-specifications" title={l.specs}>{specs.length?<dl className="pd-spec-table">{specs.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>:<p className="pd-muted">{l.specEmpty}</p>}</Section>
  <Section id="pd-documentation" title={l.sources}>{sources.length?<ul className="pd-links pd-source-links">{sources.map((s,i)=><li key={s.url+"-"+i}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.label} <ArrowUpRight size={14}/></a></li>)}</ul>:<p className="pd-muted">{l.sourceEmpty}</p>}<p className="pd-muted pd-source-note">{l.sourceNote}</p></Section>
 </div>;
}
