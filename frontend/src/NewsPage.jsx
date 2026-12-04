import React, { useEffect, useMemo, useState } from "react";
import "./news-discovery.css";
import { ArrowLeft, ArrowRight, ArrowUpRight, Bell, Info, MapPin } from "lucide-react";

import { news as seedNews, releases as seedReleases, events as seedEvents } from "./data.js";
import { fetchNews } from "./api.js";
import { useT } from "./i18n.jsx";

const TABS = [
  {id: "all", name: "All"},
  {id: "reviews", name: "Reviews"},
  {id: "articles", name: "News"},
  {id: "releases", name: "Updates"},
  {id: "events", name: "Events"},
];
const MONTHS = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
const fmtDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.getDate() + " " + MONTHS[d.getMonth()].charAt(0) + MONTHS[d.getMonth()].slice(1).toLowerCase() + " " + d.getFullYear();
};
const dayPart = (iso) => { const d = new Date(iso); return isNaN(d) ? ["--",""] : [String(d.getDate()).padStart(2,"0"), MONTHS[d.getMonth()]]; };

function Carousel({slides, goTo}) {
  const { t } = useT();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const go = (n) => setI(slides.length ? (n + slides.length) % slides.length : 0);
  useEffect(()=>{setI(n=>Math.min(n,Math.max(0,slides.length-1)));},[slides.length]);
  useEffect(() => {
    if (paused || slides.length < 2) return;
    if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((x) => (x + 1) % slides.length), 7000);
    return () => clearTimeout(t);
  }, [i, paused, slides.length]);
  if (!slides.length) return null;

  return <section className="page-hero news-carousel" aria-roledescription="carousel" aria-label="Highlights"
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
    <div className="nc-top"><span className="hero-kicker">{t("JENLOW TOOLS / NEWS")}</span><span className="nc-sample">{t("UPDATED")}</span></div>
    <div className="nc-slides">{slides.map((sl, n) => <div key={sl.id} className={"nc-slide" + (n === i ? " on" : "")} aria-hidden={n !== i} role="group" aria-roledescription="slide">
      <div className="page-hero-art nc-art" style={sl.image ? {backgroundImage: `linear-gradient(90deg,#07121eea,#0b1929b0 45%,#0b192955),url('${sl.image}')`} : undefined} aria-hidden="true"/>
      <div className="page-hero-shade" aria-hidden="true"/>
      <div className="nc-copy" tabIndex={n === i ? 0 : -1}>
        <span className="nc-label">{sl.label}</span>
        <h1>{sl.title}</h1>
        <p>{sl.text}</p>
        <div className="nc-meta">{sl.meta.filter(Boolean).map((m) => <span key={m}>{m}</span>)}</div>
        <div className="hero-buttons"><button className="hero-primary" tabIndex={n === i ? 0 : -1} onClick={() => goTo(sl.tab)}>{sl.cta} <ArrowUpRight size={19}/></button></div>
      </div>
    </div>)}</div>
    <div className="nc-foot">
      <div className="nc-chapters" role="tablist" aria-label="Choose a highlight">{slides.map((sl, n) => <button key={sl.id} role="tab" aria-selected={n === i} className={n === i ? "on" : ""} onClick={() => setI(n)}>
        <span className="nc-bar"><i className={n === i && !paused ? "run" : ""}/></span>
        <span className="nc-num">{String(n + 1).padStart(2, "0")}</span><span className="nc-name">{sl.label}</span>
      </button>)}</div>
      <div className="nc-arrows"><button aria-label={t("Previous")} onClick={() => go(i - 1)}><ArrowLeft size={18}/></button><button aria-label={t("Next")} onClick={() => go(i + 1)}><ArrowRight size={18}/></button></div>
    </div>
  </section>;
}

const PAGE_SIZE = 10;
// The legacy API does not expose all editorial metadata. Preserve seed metadata by stable ID, without replacing server fields or dropping server-only records.
const enrich = (rows,seed) => {const byId=new Map(seed.map(x=>[x.id,x]));return rows.map(row=>{const base=byId.get(row.id)||{};const merged={...base,...row};for(const key of ["imageFit","imageCredit","imageAlt","productLinks","tags","practical"])if(row[key]==null&&base[key]!=null)merged[key]=base[key];return merged;});};
const normalize = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const families = (item) => [...new Set([...(Array.isArray(item.tags) ? item.tags : []), item.family, item.kind].filter(Boolean))];
const sortNewest = (a,b) => String(b.date || "").localeCompare(String(a.date || ""));
function Media({item}) {
  const [failed,setFailed] = useState(false);
  useEffect(() => setFailed(false), [item.image]);
  return <figure className="jn-media">
    {item.image && !failed ? <img src={item.image} alt={item.imageAlt || ""} loading="lazy" onError={()=>setFailed(true)} style={{objectFit:item.imageFit === "contain" ? "contain" : "cover"}}/> : <div className="jn-no-image" aria-hidden="true"><Info size={28}/></div>}
    {item.image && !failed && item.imageCredit && <figcaption>{item.imageCredit}</figcaption>}
  </figure>;
}
function ProductLinks({item,onOpenProduct,productIds}) {
  return <div className="jn-products">{(item.productLinks || []).filter(p=>productIds?.has(p.id)).map(p=><button type="button" key={p.id} onClick={()=>onOpenProduct?.(p.id)}>{p.label} <ArrowRight size={14}/></button>)}</div>;
}
function Source({item,label}) {
  return <div className="review-foot"><span className="review-by">{item.sourceName}</span>{item.source && /^https?:\/\//i.test(item.source) && <a className="review-translate" href={item.source} target="_blank" rel="noopener noreferrer">{label} <ArrowUpRight size={14}/></a>}</div>;
}
export default function NewsPage({notify,identity,onOpenProduct,productIds}) {
  const { t } = useT();
  const [tab,setTab] = useState(()=>{try{const saved=localStorage.getItem("jenlow-tools-news-tab");return TABS.some(x=>x.id===saved)?saved:"all";}catch{return "all";}});
  useEffect(()=>{try{localStorage.setItem("jenlow-tools-news-tab",tab);}catch{}},[tab]);
  const [query,setQuery] = useState("");
  const [family,setFamily] = useState("");
  const [kind,setKind] = useState("");
  const [sort,setSort] = useState("newest");
  const [page,setPage] = useState(1);
  const [alerts,setAlerts] = useState({});
  const [data,setData] = useState({news:seedNews,releases:seedReleases,events:seedEvents});
  useEffect(()=>{let alive=true;fetchNews(identity.apiToken(),identity.apiDenied).then(d=>{if(alive&&d&&Array.isArray(d.news))setData({news:enrich(d.news,seedNews),releases:Array.isArray(d.releases)?enrich(d.releases,seedReleases):seedReleases,events:Array.isArray(d.events)?enrich(d.events,seedEvents):seedEvents});});return()=>{alive=false;};},[]);
  const reviews = [...data.news.filter(n=>n.section==="Tests")].sort(sortNewest);
  
  const releases = [...data.releases].sort(sortNewest);
  const events = [...data.events].sort((a,b)=>String(a.start).localeCompare(String(b.start)));
  const today = new Date().toISOString().slice(0,10);
  const upcoming = events.find(e=>(e.end || e.start)>=today);
  const entries = useMemo(()=>tab==="events"?data.events.map(item=>({...item,entryType:"events"})):tab==="releases"?data.releases.map(item=>({...item,entryType:"releases"})):tab==="reviews"?data.news.filter(item=>item.section==="Tests").map(item=>({...item,entryType:"reviews"})):tab==="articles"?data.news.filter(item=>item.section!=="Tests").map(item=>({...item,entryType:"articles"})):[...data.news.map(item=>({...item,entryType:item.section==="Tests"?"reviews":"articles"})),...data.releases.map(item=>({...item,entryType:"releases"})),...data.events.map(item=>({...item,entryType:"events"}))],[tab,data]);
  const types = [...new Set(entries.map(item=>item.entryType==="events"?"Events":item.entryType==="releases"?"Updates":item.section || "News"))];
  const options = [...new Set(entries.flatMap(families))].sort((a,b)=>a.localeCompare(b));
  const filtered = entries.filter(item=>{
    const type = item.entryType==="events"?"Events":item.entryType==="releases"?"Updates":item.section || "News";
    const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
    const hay=normalize([item.title,item.summary,item.category,item.sourceName,item.family,item.kind,item.location,...families(item),...(item.productLinks||[]).map(p=>p.label)].join(" "));
    return (!kind||kind===type)&&(!family||families(item).includes(family))&&terms.every(term=>hay.includes(term));
  }).sort((a,b)=>{
    const dateA=String(a.date||a.start||""),dateB=String(b.date||b.start||"");
    return sort==="oldest"?dateA.localeCompare(dateB):dateB.localeCompare(dateA);
  });
  const pageCount=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
  const currentPage=Math.min(page,pageCount);
  const visible=filtered.slice((currentPage-1)*PAGE_SIZE,currentPage*PAGE_SIZE);
  const changeTab=(next)=>{setTab(next);setFamily("");setKind("");setPage(1);};
  const jumpTo=(next)=>{changeTab(next);document.getElementById("news-tabs")?.scrollIntoView({block:"start"});};
  const slides = [
    reviews[0] && {id:"s-review",tab:"reviews",label:t("Latest review"),title:reviews[0].title,text:reviews[0].summary,image:reviews[0].image,cta:t("Read the reviews"),meta:[reviews[0].sourceName,fmtDate(reviews[0].date)]},
    releases[0] && {id:"s-release",tab:"releases",label:t("New release"),title:releases[0].title,text:releases[0].summary,image:releases[0].image,cta:t("See new releases"),meta:[releases[0].family,fmtDate(releases[0].date)]},
    upcoming && {id:"s-event",tab:"events",label:t("Upcoming event"),title:upcoming.title,text:upcoming.summary,image:upcoming.image,cta:t("See events"),meta:[upcoming.location,fmtDate(upcoming.start)]},
  ].filter(Boolean);
  return <div className="page-news jn-discovery">
    <Carousel slides={slides} goTo={jumpTo}/>
    <div className="market-info news-note"><Info size={16}/><span>{t("Editorial content compiled from manufacturer announcements and independent press. Source links open the original article; translation into your language is planned.")}</span></div>
    {tab==="all" && releases.length>0 && <section className="news-section">
      <div className="news-section-head"><div><h2>{t("Updates")}</h2><p>{t("Freshly announced gear.")}</p></div><button className="review-translate" onClick={()=>jumpTo("releases")}>{t("See new releases")} <ArrowUpRight size={14}/></button></div>
      <div className="jn-release-grid">{releases.slice(0,4).map(r=><article key={r.id} className="jn-release-card">
        <Media item={r}/><div className="jn-release-copy"><span className="overline">{r.family}</span><h3>{r.title}</h3><p>{r.summary}</p><small>{fmtDate(r.date)}</small><Source item={r} label={t("Read more")}/><ProductLinks item={r} onOpenProduct={onOpenProduct} productIds={productIds}/></div>
      </article>)}</div>
    </section>}
    <div className="explore-tabs news-tabs" id="news-tabs">{TABS.map(tb=><button key={tb.id} aria-pressed={tab===tb.id} className={tab===tb.id?"current":""} onClick={()=>changeTab(tb.id)}>{t(tb.name)}</button>)}</div>
    <section className="news-section">
      <div className="jn-filters">
        <label>{t("Search")}<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder={t("Product, brand or source")}/></label>
        <label>{t("Category")}<select value={family} onChange={e=>{setFamily(e.target.value);setPage(1);}}><option value="">{t("All")}</option>{options.map(x=><option key={x} value={x}>{t(x)}</option>)}</select></label>
        <label>{t("Type")}<select value={kind} onChange={e=>{setKind(e.target.value);setPage(1);}}><option value="">{t("All")}</option>{types.map(x=><option key={x} value={x}>{t(x)}</option>)}</select></label>
        <label>{t("Sort")}<select value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="newest">{t("Newest first")}</option><option value="oldest">{t("Oldest first")}</option></select></label>
        <button type="button" onClick={()=>{setQuery("");setFamily("");setKind("");setSort("newest");setPage(1);}}>{t("Reset")}</button>
      </div>
      <p className="jn-count" role="status">{filtered.length} {t("Results")} · {filtered.length?(currentPage-1)*PAGE_SIZE+1:0}–{Math.min(currentPage*PAGE_SIZE,filtered.length)} · {currentPage}/{pageCount}</p>
      {!visible.length && <p>{t("No results")}</p>}
      <div className="review-grid jn-article-grid">{visible.map(r=><article className="review-card" key={r.entryType+":"+r.id}>
        <Media item={r}/>
        <div className="review-meta"><span className="overline">{r.category||r.family||r.kind}</span><span className="review-date">{fmtDate(r.date||r.start)}{r.end&&r.end!==r.start?" – "+fmtDate(r.end):""}</span></div>
        <h3>{r.title}</h3><p>{r.summary}</p>
        {r.entryType==="events" && <><p><MapPin size={14}/> {r.location}{r.venue?" · "+r.venue:""}</p>{r.practical&&<p>{Array.isArray(r.practical)?r.practical.join(" · "):typeof r.practical==="string"?r.practical:""}</p>}{(r.end||r.start)<today&&<small>{t("Past event")}</small>}</>}
        <ProductLinks item={r} onOpenProduct={onOpenProduct} productIds={productIds}/>
        <Source item={r} label={t(r.entryType==="reviews"?"Read the review":"Read more")}/>
        {r.entryType==="releases" && <button className={"alert-toggle"+(alerts[r.id]?" active":"")} aria-pressed={!!alerts[r.id]} onClick={()=>{setAlerts(s=>({...s,[r.id]:!s[r.id]}));notify(t("Alerts need an account. This only changes the button for now."));}}><Bell size={14}/>{t(alerts[r.id]?"Alert on":"Alert me")}</button>}
      </article>)}</div>
      {pageCount>1 && <nav className="jn-pagination" aria-label={t("Pagination")}><button disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>{t("Previous")}</button>{Array.from({length:pageCount},(_,i)=>i+1).filter(n=>n===1||n===pageCount||Math.abs(n-currentPage)<=2).map(n=><button key={n} aria-current={n===currentPage?"page":undefined} onClick={()=>setPage(n)}>{n}</button>)}<button disabled={currentPage===pageCount} onClick={()=>setPage(currentPage+1)}>{t("Next")}</button></nav>}
    </section>
  </div>;
}
