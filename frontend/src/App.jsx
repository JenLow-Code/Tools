import React, { useEffect, useId, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bell, Check, CheckCircle2,
  ChevronDown, ChevronUp, ChevronRight, Download, Filter, GitCompareArrows, Globe, Heart, Home, Info, Layers3,
  LayoutGrid, List, MapPin, Mic2, Package, Pencil, Plus, Search, ShieldCheck,
  ShoppingBag, SlidersHorizontal, Sparkles, Trash2, X
} from "lucide-react";
import PageHero from "./PageHero.jsx";
import MaterialBrandStrip from "./MaterialBrandStrip.jsx";
import MaterialCategoryReveal from "./MaterialCategoryReveal.jsx";
import {useToolsIdentity} from "./identity.jsx";
import {LoginPage} from "./LoginPage.jsx";
import {isToolsAuthEntry,protectedDestination} from "./auth-route.js";
import NewsPage from "./NewsPage.jsx";
import StudioWorkspace from "./StudioWorkspace.jsx";
import ToolsPage from "./ToolsPage.jsx";
import {
  CHECKED_AT, categories as seedCategories, products as seedProducts,
  market as seedMarket, catName, productByModel
} from "./data.js";
import { fetchCatalogue, fetchMarket, postListing } from "./api.js";
import { approvedMaterialCatalogue, orderedMaterialCategories, groupMaterialProducts } from "./material-images.js";
import MaterialPrice from "./MaterialPrice.jsx";
import MaterialProductDetail from "./MaterialProductDetail.jsx";
import {ALL_MATERIAL_PRODUCTS,matchesMaterialSearch} from "./material-search.js";
import {MATERIAL_SORT_OPTIONS,sortMaterialGroups} from "./material-sort.js";
import MaterialReview from "./MaterialReview.jsx";
import {materialReview} from "./material-reviews.js";
import MaterialFinishSwatches from "./MaterialFinishSwatches.jsx";
import {groupMaterialFinishes,selectedFinish,finishFamily} from "./material-finishes.js";
import {materialPrice,isPriceStale} from "./material-prices.js";
import "./material-filters.css";
import { useT, LOCALES } from "./i18n.jsx";
import { readNavigation, saveNavigation, toggleCompared, MAX_COMPARE, routeFromPath, pathForNavigation } from "./ui-state.js";
import "./styles.css";

// Original symbol from the shared JenLow Marketing / Branding folder.
function JlWave({className="jl-wave"}){
  return <img className={className+" official-tools-mark"} src="/assets/brand/logo-hardware-transparent.png" alt=""/>;
}

const KEY = "jenlow-tools-front-v1";
const NAV = [
  {key:"studio", label:"My Studio"},
  {key:"equipment", label:"Equipment"},
  {key:"news", label:"News"},
  {key:"market", label:"Market"},
  {key:"tools", label:"Tools"}
];
const marketLabel = (m) => m.direction==="request"
  ? ({borrow:"Wants to borrow", lend:"Wants to borrow", rent:"Wants to rent", sell:"Wants to buy"}[m.type] || "Wanted")
  : m.type==="sell" ? "For sale" : m.type==="rent" ? "For rent" : "Free lending";
const uid = () => "jl-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2,8);
function readStore(key) {
  let raw={};try{raw=JSON.parse(localStorage.getItem(key)||"{}");}catch{}
  return {wishlist:Array.isArray(raw.wishlist)?raw.wishlist:[],listings:Array.isArray(raw.listings)?raw.listings:[],requests:Array.isArray(raw.requests)?raw.requests:[]};
}
function ProductGlyph({kind="mic"}) {
  if (kind === "interface") return <div className="glyph-interface"><span/><span/><span/><i/></div>;
  if (kind === "speaker") return <div className="glyph-speaker"><span/><i/></div>;
  if (kind === "keys") return <div className="glyph-keys"><span>▯ ▯ ▯ ▯ ▯ ▯</span></div>;
  if (kind === "headphones") return <div className="glyph-headphones">◠</div>;
  return <Mic2 size={60} strokeWidth={1.15}/>;
}
function ProductArt({kind="mic",accent="blue",small=false}) {
  return <div className={"product-art product-art-" + accent + (small ? " product-art-small" : "")}><div className="art-halo"/><ProductGlyph kind={kind}/></div>;
}
function Modal({title,subtitle,onClose,children,variant}) {
  const panel=useRef(null);
  const close=useRef(onClose);
  close.current=onClose;
  const wide=variant==="product";
  useEffect(()=>{
    if(!wide)return;
    const previous=document.activeElement;
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    panel.current?.querySelector(".modal-head button")?.focus({preventScroll:true});
    function keyboard(e){
      if(e.key==="Escape"){e.preventDefault();close.current();return;}
      if(e.key!=="Tab"||!panel.current)return;
      const nodes=Array.from(panel.current.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(el=>el.getClientRects().length&&!el.closest('[hidden]'));
      if(!nodes.length)return;
      const first=nodes[0],last=nodes[nodes.length-1],current=document.activeElement;
      if(e.shiftKey&&(current===first||!panel.current.contains(current))){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&(current===last||!panel.current.contains(current))){e.preventDefault();first.focus();}
    }
    document.addEventListener("keydown",keyboard);
    return ()=>{document.body.style.overflow=overflow;document.removeEventListener("keydown",keyboard);if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});};
  },[wide]);
  return <div className={"modal-backdrop"+(wide?" product-modal-backdrop":"")} onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div ref={panel} className={"modal"+(wide?" product-modal":"")} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-head"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={19}/></button></div>
      <div className="modal-body">{children}</div>
    </div>
  </div>;
}
function App(){
  const {locale}=useT();
  const identity=useToolsIdentity();
  const destination=useRef(protectedDestination(window.location.pathname));
  const allowed=Boolean(identity.account?.id&&identity.account?.profileId);
  useEffect(()=>{
    if(allowed)return;
    const lock=()=>{
      const next=protectedDestination(window.location.pathname);
      if(next!=="/studio"||!isToolsAuthEntry(window.location.href))destination.current=next;
      // Preserve the root PKCE callback until Supabase has finished exchanging it.
      if(identity.busy&&isToolsAuthEntry(window.location.href))return;
      if(window.location.pathname!=="/login"||window.location.search||window.location.hash)window.history.replaceState(null,"","/login");
    };
    lock();window.addEventListener("popstate",lock);
    return()=>window.removeEventListener("popstate",lock);
  },[allowed,identity.busy]);
  useEffect(()=>{if(!allowed)document.title=locale==="fr"?"Connexion":"Sign in";},[allowed,locale]);
  if(!allowed)return <LoginPage identity={identity} locale={locale}/>;
  return <ProtectedTools key={identity.account.id+":"+identity.account.profileId} identity={identity} destination={destination.current}/>;
}
function ProtectedTools({identity,destination}) {
  const { t, locale, setLocale } = useT();
  const storageKey=KEY+":"+identity.account.id+":"+identity.account.profileId;
  const [store,setStore]=useState(()=>readStore(storageKey));
  const [studioSnapshot,setStudioSnapshot]=useState({owner:null,studios:[],items:[]});
  const [studioAddRequest,setStudioAddRequest]=useState(null);
  // Catalogue and marketplace come from the bundled seed, overlaid by the live API when present.
  const [catalog,setCatalog]=useState({categories:seedCategories,products:seedProducts});
  const [marketData,setMarketData]=useState(seedMarket);
  const categories=catalog.categories;
  const products=catalog.products;
  useEffect(()=>{fetchCatalogue(identity.apiToken(),identity.apiDenied).then(d=>{if(d&&Array.isArray(d.products)&&d.products.length)setCatalog({categories:d.categories,products:d.products});});},[]);
  useEffect(()=>{fetchMarket(identity.apiToken(),identity.apiDenied).then(d=>{if(Array.isArray(d)&&d.length)setMarketData(d);});},[]);
  const [restored]=useState(()=>readNavigation({getItem:key=>localStorage.getItem(key+":"+identity.account.id+":"+identity.account.profileId)}));
  const [route,setRoute]=useState(()=>routeFromPath(isToolsAuthEntry(window.location.href)?destination:window.location.pathname,restored));
  const {page,studioId,studioOpen,exploreTab}=route;
  const setPage=page=>setRoute(r=>({...r,page,...(page==="equipment"?{materialCategory:undefined,exploreTab:"browse"}:{})}));
  const setStudioId=studioId=>setRoute(r=>({...r,studioId}));
  const setStudioOpen=studioOpen=>setRoute(r=>({...r,studioOpen}));
  const setExploreTab=exploreTab=>setRoute(r=>({...r,exploreTab}));
  const previousPage=useRef(page);
  const initialRoute=useRef(true);
  const [modal,setModal]=useState(null);
  const [authView,setAuthView]=useState(false);
  const [profileView,setProfileView]=useState(false);
  const openAccount=()=>{setModal(null);setProfileView(Boolean(identity.account));setAuthView(true);if(window.location.pathname!=="/login")window.history.pushState(null,"","/login");};
  const closeAccount=()=>{setAuthView(false);setProfileView(false);window.history.replaceState(null,"",pathForNavigation(route));};
  useEffect(()=>{if(authView&&!profileView&&identity.account&&!identity.busy)closeAccount();},[authView,profileView,identity.account,identity.busy]);
  const [finishSelection,setFinishSelection]=useState({});
  const chooseFinish=(groupId,id)=>setFinishSelection(prev=>({...prev,[groupId]:id}));
  const [exploreSearch,setExploreSearch]=useState("");
  const [materialSort,setMaterialSort]=useState("catalogue");
  const [landingSearch,setLandingSearch]=useState("");
  const [exploreSaved,setExploreSaved]=useState(false);
  const exploreCategory=route.materialCategory||"all";
  const setExploreCategory=category=>setRoute(r=>({...r,materialCategory:category==="all"?undefined:category,exploreTab:"browse"}));
  const [fitOnly,setFitOnly]=useState(false);
  const [filters,setFilters]=useState({});
  const [filterOpen,setFilterOpen]=useState(false);
  const [brandSearch,setBrandSearch]=useState("");
  useEffect(()=>{setFilters({});setBrandSearch("");if(exploreCategory==="all"){setExploreSearch("");setLandingSearch("");}setExploreSaved(false);setFitOnly(false);setFilterOpen(false);},[exploreCategory]);
  const setFacet=(key,value)=>setFilters(f=>({...f,[key]:value}));
  const toggleFacet=(key,value)=>setFilters(f=>({...f,[key]:(f[key]||[]).includes(value)?f[key].filter(x=>x!==value):[...(f[key]||[]),value]}));
  const resetMaterial=()=>{setMaterialSort("catalogue");setFilters({});setBrandSearch("");setExploreSearch("");setExploreSaved(false);setFitOnly(false);};
  const [compareIds,setCompareIds]=useState(restored.compareIds);
  const [trayCollapsed,setTrayCollapsed]=useState(restored.trayCollapsed);
  const [marketTab,setMarketTab]=useState("all");
  const [marketType,setMarketType]=useState("all");
  const [marketCategory,setMarketCategory]=useState("all");
  const [marketLocation,setMarketLocation]=useState("");
  const [marketPrice,setMarketPrice]=useState("");
  const [marketAvailable,setMarketAvailable]=useState(false);
  const [marketSearch,setMarketSearch]=useState("");
  const [marketView,setMarketView]=useState("cards");
  const [toast,setToast]=useState("");
  const [offerForm,setOfferForm]=useState({type:"rent",price:"",location:"",availability:"Available",itemId:"",newName:"",newBrand:"",newCategory:"microphones"});
  const [requestForm,setRequestForm]=useState({title:"",category:"microphones",location:"",type:"borrow"});

  useEffect(()=>{try{const old=JSON.parse(localStorage.getItem(storageKey)||'{}');localStorage.setItem(storageKey,JSON.stringify({...old,wishlist:store.wishlist,listings:store.listings,requests:store.requests}));}catch{}},[store]);
  useEffect(()=>{if(toast){const h=setTimeout(()=>setToast(""),3800);return()=>clearTimeout(h);}},[toast]);
  const pageTitle=t((NAV.find(n=>n.key===page)||NAV[0]).label);
  useEffect(()=>{document.title=authView?t(profileView?"Account":"Sign in"):page==="equipment"&&exploreTab==="compare"?t("Compare products"):pageTitle;},[authView,profileView,locale,page,exploreTab,pageTitle]);
  useEffect(()=>{if(previousPage.current!==page){window.scrollTo(0,0);previousPage.current=page;}},[page]);
  useEffect(()=>{saveNavigation({page,studioId,studioOpen,exploreTab,materialCategory:route.materialCategory,compareIds,trayCollapsed},{setItem:(key,value)=>localStorage.setItem(key+":"+identity.account.id+":"+identity.account.profileId,value)});},[page,studioId,studioOpen,exploreTab,route.materialCategory,compareIds,trayCollapsed]);
  useEffect(()=>{const onPop=()=>{const auth=isToolsAuthEntry(window.location.href);setAuthView(auth);setProfileView(false);if(!auth)setRoute(r=>routeFromPath(window.location.pathname,r));};window.addEventListener("popstate",onPop);return()=>window.removeEventListener("popstate",onPop);},[]);
  useEffect(()=>{if(authView)return;const path=pathForNavigation(route);if(window.location.pathname!==path){if(initialRoute.current)window.history.replaceState(null,"",path);else window.history.pushState(null,"",path);}initialRoute.current=false;},[route,authView]);

  // ---- studios, locations, items ----
  const verifiedSnapshot=identity.account?.id && studioSnapshot.owner===identity.account.id && studioSnapshot.profileId===identity.account.profileId && Array.isArray(studioSnapshot.studios) && Array.isArray(studioSnapshot.items)?studioSnapshot:{studios:[],items:[]};
  const studios=verifiedSnapshot.studios;
  const studio=studios.find(s=>s.id===studioId)||studios[0]||{id:"",name:"",locations:[]};
  const locations=studio.locations;
  const allActive=verifiedSnapshot.items.filter(x=>x.status!=="Sold");
  const activeItems=allActive.filter(x=>x.studioId===studio.id);

  // ---- marketplace ----
  const userOffers=store.listings.map(o=>({...o,direction:"offer",source:"tools",isSample:false,mine:true}));
  const userRequests=store.requests.map(o=>({...o,direction:"request",source:"tools",isSample:false,mine:true}));
  const marketAll=[...userOffers,...userRequests,...marketData];
  const marketplace=marketAll.filter(x=>(marketTab==="all"||x.direction===marketTab)&&(marketType==="all"||x.type===marketType)&&(marketCategory==="all"||x.category===marketCategory)&&(!marketLocation||(x.location||"").toLowerCase().includes(marketLocation.toLowerCase()))&&(!marketAvailable||x.availability==="Available"||x.availability==="Flexible")&&(!marketPrice||x.direction==="request"||Number(x.price)<=Number(marketPrice))&&(!marketSearch.trim()||(x.title+" "+catName(x.category)).toLowerCase().includes(marketSearch.trim().toLowerCase())));
  const marketCount=(d)=>marketAll.filter(x=>d==="all"||x.direction===d).length;
  const typeOptions=marketTab==="offer"?[["sell","Buy / sell"],["rent","Rent"],["lend","Lend for free"]]:marketTab==="request"?[["borrow","Borrow"],["rent","Rent"],["sell","Buy"]]:[["sell","Buy / sell"],["rent","Rent"],["lend","Lend for free"],["borrow","Borrow request"]];
  const marketIntro=marketTab==="offer"?"Equipment people want to sell, rent or lend":marketTab==="request"?"What people are looking for right now":"Offers and requests in one place";
  const resetMarketFilters=()=>{setMarketType("all");setMarketCategory("all");setMarketLocation("");setMarketPrice("");setMarketAvailable(false);setMarketSearch("");};

  // ---- equipment catalogue ----
  const materialProducts=approvedMaterialCatalogue(seedProducts,products);
  const productCategories=orderedMaterialCategories(seedCategories);
  const ownedCategories=new Set(allActive.map(x=>x.category));
  const allCatalogue=exploreCategory===ALL_MATERIAL_PRODUCTS;
  const displayProducts=materialProducts.filter(p=>matchesMaterialSearch(p,exploreSearch,catName(p.category))&&(exploreCategory==="all"||allCatalogue||p.category===exploreCategory)&&(!exploreSaved||store.wishlist.includes(p.id))&&(!fitOnly||!ownedCategories.has(p.category)));
  const fr=locale==="fr";
  const fl=(en,frText)=>fr?frText:en;
  const facetProducts=materialProducts.filter(p=>exploreCategory==="all"||allCatalogue||p.category===exploreCategory);
  const values=(fn,source=facetProducts)=>[...new Set(source.map(fn).filter(v=>v!==null&&v!==undefined&&v!==""))].sort((a,b)=>String(a).localeCompare(String(b),locale));
  const matchesFacet=(key,value)=>!(filters[key]?.length)||filters[key].includes(value);
  const isOwned=p=>allActive.some(i=>i.productId===p.id||i.legacyKey===p.id||((i.brand||"").trim().toLowerCase()===p.brand.trim().toLowerCase()&&[i.model,i.name].some(v=>[p.model,p.brand+" "+p.model].some(n=>String(v||"").trim().toLowerCase()===n.trim().toLowerCase()))));
  const filteredProducts=displayProducts.filter(p=>{
    const offer=materialPrice(p.id);
    return matchesFacet("brand",p.brand)&&matchesFacet("sub",p.sub)&&matchesFacet("unit",offer?.unit)&&matchesFacet("seller",offer?.seller)
      &&(!filters.min||(offer?.amount!=null&&offer.amount>=Number(filters.min)))
      &&(!filters.max||(offer?.amount!=null&&offer.amount<=Number(filters.max)))
      &&(!filters.available||(offer?.status==="available"&&!isPriceStale(offer)))
      &&(!filters.owned||isOwned(p))
      &&Object.entries(filters.specs||{}).every(([key,selected])=>!selected.length||selected.includes(String(p.specs?.[key]??"")));
  });
  const materialSections=groupMaterialProducts(productCategories,filteredProducts);
  const sortedMaterialGroups=rows=>sortMaterialGroups(groupMaterialFinishes(rows),{sort:materialSort,selection:finishSelection,priceFor:materialPrice,reviewFor:materialReview,catalogue:seedProducts,locale});
  const specKeys=exploreCategory==="all"||allCatalogue?[]:[...new Set(facetProducts.flatMap(p=>Object.keys(p.specs||{})))].filter(k=>values(p=>p.specs?.[k]).length>1);
  const chooseMaterialCategory=id=>{setExploreCategory(id);};
  const facetChecks=(key,options,label=v=>v)=>options.map(v=><label className="material-filter-check" key={v}><input type="checkbox" checked={(filters[key]||[]).includes(v)} onChange={()=>toggleFacet(key,v)}/><span>{label(v)}</span></label>);
  const unitLabel=v=>({single:fl("Per unit","À l’unité"),pair:fl("Per pair","À la paire"),bundle:fl("Bundle","Pack"),license:fl("License","Licence")}[v]||v);
  const toggleWish=(id)=>setStore(s=>({...s,wishlist:s.wishlist.includes(id)?s.wishlist.filter(x=>x!==id):[...s.wishlist,id]}));
  const goToList=()=>setTimeout(()=>document.getElementById("equipment-list")?.scrollIntoView({behavior:"smooth",block:"start"}),0);
  const pickCategory=(c)=>{setExploreSearch("");setLandingSearch("");chooseMaterialCategory(c);setExploreTab("browse");goToList();};
  const submitCatalogueSearch=e=>{e.preventDefault();resetMaterial();setExploreSearch(landingSearch.trim());chooseMaterialCategory(ALL_MATERIAL_PRODUCTS);setExploreTab("browse");goToList();};
  const compareProduct=(p)=>{
    if(!compareIds.includes(p.id)&&compareIds.length>=MAX_COMPARE){notify(t("You can compare up to six products."));return;}
    if(compareIds.length===0)setTrayCollapsed(false);
    setCompareIds(ids=>toggleCompared(ids,p.id));
  };
  const openComparison=()=>{setExploreTab("compare");goToList();};

  const notify=(s)=>setToast(s);
  const openAdd=(product)=>{setStudioAddRequest({id:crypto.randomUUID(),product:product||null});setModal(null);setPage("studio");setStudioOpen(true);};
  const openOffer=(id)=>{setOfferForm({type:"rent",price:"",location:"",availability:"Available",itemId:id||activeItems[0]?.id||allActive[0]?.id||"__new",newName:"",newBrand:"",newCategory:"Microphones"});setModal({type:"offer"});};
  const createOffer=(e)=>{e.preventDefault();
    const isNew=offerForm.itemId==="__new";
    let item=verifiedSnapshot.items.find(x=>x.id===offerForm.itemId);
    if(isNew){
      if(!offerForm.newName.trim())return;
      // Offering gear that is not registered yet silently creates its private My Studio record.
      item={id:uid(),studioId:studio.id,name:offerForm.newName.trim(),brand:offerForm.newBrand.trim(),category:offerForm.newCategory,location:"",condition:"Good",serial:"",status:"Available",addedAt:new Date().toISOString()};
    }
    if(!item)return;
    const offer={id:uid(),itemId:isNew?null:item.id,title:item.name,category:item.category,location:offerForm.location.trim()||"Location not set",type:offerForm.type,price:Number(offerForm.price)||0,availability:offerForm.availability};
    setStore(s=>({...s,listings:[offer,...s.listings]}));
    setModal(null);
    notify(isNew?"Draft offer created · not added to My Studio or published online":"Draft offer created locally · not published online");
    postListing("offers",{title:item.name,category:item.category,productId:productByModel(item.name)?.id||null,type:offerForm.type,price:Number(offerForm.price)||0,location:offerForm.location.trim()||null,availability:offerForm.availability},identity.apiToken(),identity.apiDenied).then(res=>{if(res){setMarketData(m=>[res,...m]);notify("Offer published to Gear Exchange.");}});
  };
  const createRequest=(e)=>{e.preventDefault();if(!requestForm.title.trim())return;setStore(s=>({...s,requests:[{id:uid(),title:requestForm.title.trim(),category:requestForm.category,location:requestForm.location.trim()||"Location not set",type:requestForm.type,price:0,availability:"Flexible"},...s.requests]}));setModal(null);notify("Request saved locally · not visible to others");
    postListing("requests",{title:requestForm.title.trim(),category:requestForm.category,type:requestForm.type,location:requestForm.location.trim()||null,availability:"Flexible"},identity.apiToken(),identity.apiDenied).then(res=>{if(res){setMarketData(m=>[res,...m]);notify("Request published to Gear Exchange.");}});};
  const productCard=(group)=>{const p=selectedFinish(group,finishSelection);return <article className="product-card" key={group.id} data-model-id={group.id} data-product-id={p.id}>
    <button className="product-photo" onClick={()=>setModal({type:"product",id:p.id})} aria-label={"Details for "+p.brand+" "+p.model}><img src={p.materialImage} alt={p.brand+" "+p.model} loading="lazy" decoding="async" width={1200} height={984}/></button>
    <div className="product-card-body">
      <span className="overline">{catName(p.category)}{p.sub?" · "+p.sub:""}</span>
      <h3 onClick={()=>setModal({type:"product",id:p.id})}>{p.brand} {group.model}</h3>
      <MaterialReview product={p}/>
      <MaterialFinishSwatches product={p} products={group.products} locale={locale} onSelect={id=>chooseFinish(group.id,id)}/>
      <p>{p.description}</p>
      <MaterialPrice product={p}/>
      <div className="product-actions"><button onClick={()=>openAdd(p)}><Plus size={15}/> Add to studio</button><div className="product-quick-actions"><button type="button" className={"small-heart compare-pick"+(compareIds.includes(p.id)?" active":"")} onClick={()=>compareProduct(p)} aria-pressed={compareIds.includes(p.id)} aria-label={t("Compare")+" "+p.brand+" "+p.model} title={t(compareIds.includes(p.id)?"Remove from comparison":"Add to comparison")}><GitCompareArrows size={17}/></button><button className="small-heart" onClick={()=>toggleWish(p.id)} aria-label={"Wishlist "+p.model}><Heart size={17} fill={store.wishlist.includes(p.id)?"currentColor":"none"}/></button></div></div>
    </div></article>;};
  const compared=compareIds.map(id=>materialProducts.find(p=>p.id===id)).filter(Boolean);
  const cmpSpecs=[...new Set(compared.flatMap(p=>Object.keys(p.specs||{})))];
  const detail=modal?.type==="product"?materialProducts.find(p=>p.id===modal.id):null;

  if(authView)return <LoginPage identity={identity} locale={locale} onBack={closeAccount}/>;
  return <div className="app-shell">
    <div className="app-main">
      <header className="topbar">
        <a className="premium-logo jl-brand" href="#" onClick={e=>{e.preventDefault();setPage("studio");setStudioOpen(false);}} aria-label="JenLow Tools Home"><JlWave/><span className="jl-wordmark"><span className="jl-word">JENLOW</span><span className="jl-tools">TOOLS</span></span></a>
        <nav className="premium-nav" aria-label="Tools navigation">
          {NAV.map(n=><button type="button" key={n.key} className={page===n.key?"is-active":""} onClick={()=>{setPage(n.key);if(n.key==="studio")setStudioOpen(false);}}>{t(n.label)}</button>)}
        </nav>
        <div className="premium-header-actions">
          <label className="lang-select" title={t("Language")}><Globe size={16}/><select value={locale} onChange={e=>setLocale(e.target.value)} aria-label={t("Language")}>{LOCALES.map(([code,name])=><option key={code} value={code}>{code.toUpperCase()}</option>)}</select></label>
          <button className="premium-icon" title={t("Add equipment")} onClick={()=>openAdd()} aria-label={t("Add equipment")}><Plus size={19}/></button>
          <button className="premium-icon" title={t("Notifications")} onClick={()=>notify(t("Notifications need a backend connection."))} aria-label={t("Notifications")}><Bell size={18}/></button>
          <button className="premium-avatar" onClick={openAccount} title={t("Account")}>{identity.account?"✓":"JL"}</button>
          <a className="ecosystem-link" href="https://jenlow.net" target="_blank" rel="noreferrer" title="JenLow ecosystem"><LayoutGrid size={17}/></a>
        </div>
      </header>
      <main className={"main-content"+(page==="equipment"&&exploreTab==="browse"&&exploreCategory!=="all"&&compared.length?(trayCollapsed?" has-compare-tray-collapsed":" has-compare-tray"):"")}>
        <div hidden={page!=="studio"}><StudioWorkspace key={identity.account?.id||"anonymous"} identity={identity} locale={locale} opened={studioOpen} setOpened={setStudioOpen} studioId={studioId} onSelectStudio={setStudioId} addRequest={studioAddRequest} onConsumed={()=>setStudioAddRequest(null)} onSignIn={openAccount} onSnapshot={setStudioSnapshot} active={page==="studio"}/></div>

        {page==="equipment"&&<div className="page-equipment">
          <PageHero title={t("Explore the gear.")} accent={t("Equip your studio.")} variant="mic"/>
          <MaterialBrandStrip products={materialProducts} locale={locale}/>
          {exploreTab==="browse"&&exploreCategory==="all"&&<MaterialCategoryReveal title={fl("Our categories","Nos catégories")} search={<form className="material-home-search" role="search" aria-label={t("Search catalogue")} onSubmit={submitCatalogueSearch}><div className="search-input"><Search size={19} aria-hidden="true"/><input type="search" aria-label={t("Search brands, models, categories…")} placeholder={t("Search brands, models, categories…")} value={landingSearch} onChange={e=>setLandingSearch(e.target.value)}/></div><button type="submit">{t("Search catalogue")}</button></form>}>
            {productCategories.map(c=>{const items=materialProducts.filter(p=>p.category===c.id);const image=items[0]?.materialImage;return <button key={c.id} type="button" className="material-category-entry" data-category={c.id} onClick={()=>pickCategory(c.id)}>{image&&<img src={image} alt="" loading="lazy" width={120} height={98}/>}<span><strong>{c.name}</strong><small>{groupMaterialFinishes(items).length} {fl("products","produits")}</small></span><ChevronRight size={18} aria-hidden="true"/></button>})}
            <button type="button" className="material-category-entry material-all-entry" data-category={ALL_MATERIAL_PRODUCTS} onClick={()=>pickCategory(ALL_MATERIAL_PRODUCTS)}><span className="material-all-art" aria-hidden="true"><LayoutGrid size={48} strokeWidth={1.3}/></span><span><strong>{t("All products")}</strong><small>{groupMaterialFinishes(materialProducts).length} {fl("products","produits")}</small></span><ChevronRight size={18} aria-hidden="true"/></button>
          </MaterialCategoryReveal>}
          {exploreTab==="browse"&&exploreCategory!=="all"&&<>
            <div id="equipment-list" className="material-category-breadcrumb"><button type="button" onClick={()=>pickCategory("all")}><ArrowLeft size={16}/> {fl("All categories","Toutes les catégories")}</button><ChevronRight size={14} aria-hidden="true"/><strong>{allCatalogue?t("All products"):productCategories.find(c=>c.id===exploreCategory)?.name}</strong></div>
            <div className="explore-toolbar"><div className="search-input explore-search"><Search size={18}/><input type="search" aria-label={t("Search brands, models, categories…")} placeholder={t("Search brands, models, categories…")} value={exploreSearch} onChange={e=>setExploreSearch(e.target.value)}/></div>
              <button className={"saved-toggle"+(fitOnly?" active":"")} onClick={()=>setFitOnly(v=>!v)} aria-pressed={fitOnly}><Sparkles size={15}/> {t("Fits my setup")}</button>
              <button className={"saved-toggle"+(exploreSaved?" active":"")} onClick={()=>setExploreSaved(v=>!v)} aria-pressed={exploreSaved}><Heart size={15} fill={exploreSaved?"currentColor":"none"}/> {t("Saved")} ({store.wishlist.length})</button>
              <button type="button" className="saved-toggle" onClick={openComparison}><GitCompareArrows size={15}/> {t("Compare")}{compared.length?` (${compared.length})`:""}</button></div>
            <div className="material-filter-layout">
              <aside className="material-filter-sidebar" aria-label={t("Filters")}>
                <button type="button" className="material-filter-mobile" aria-expanded={filterOpen} aria-controls="material-filter-body" onClick={()=>setFilterOpen(v=>!v)}><Filter size={17}/> {t("Filters")} <ChevronDown size={16}/></button>
                <div id="material-filter-body" className={filterOpen?"material-filter-body is-open":"material-filter-body"}>
                  <div className="material-filter-heading"><strong>{t("Filters")}</strong><button type="button" onClick={resetMaterial}>{t("Reset")}</button></div>
                  <details open><summary>{fl("Categories","Catégories")}</summary><label className="material-filter-check"><input type="radio" name="material-category" checked={allCatalogue} onChange={()=>chooseMaterialCategory(ALL_MATERIAL_PRODUCTS)}/>{t("All categories")}</label>{productCategories.map(c=><label className="material-filter-check" key={c.id}><input type="radio" name="material-category" checked={exploreCategory===c.id} onChange={()=>chooseMaterialCategory(c.id)}/>{c.name}</label>)}</details>
                  <details><summary>{fl("Subcategories","Sous-catégories")}</summary>{facetChecks("sub",values(p=>p.sub))}</details>
                  <details open><summary>{fl("Brands","Marques")}</summary><input className="material-filter-input" aria-label={fl("Search brands","Rechercher une marque")} placeholder={fl("Search brands","Rechercher une marque")} value={brandSearch} onChange={e=>setBrandSearch(e.target.value)}/><div className="material-filter-options">{facetChecks("brand",values(p=>p.brand).filter(v=>v.toLowerCase().includes(brandSearch.toLowerCase())))}</div></details>
                  <details open><summary>{fl("Price (€)","Prix (€)")}</summary><div className="material-price-inputs">{["min","max"].map(k=><label key={k}>{k==="min"?"Min":"Max"}<input type="number" min="0" step="any" value={filters[k]||""} onChange={e=>setFacet(k,e.target.value)}/></label>)}</div></details>
                  <details><summary>{fl("Packaging","Conditionnement")}</summary>{facetChecks("unit",values(p=>materialPrice(p.id)?.unit),unitLabel)}</details>
                  <details><summary>{fl("Retailers","Revendeurs")}</summary>{facetChecks("seller",values(p=>materialPrice(p.id)?.seller))}</details>
                  <details><summary>{fl("Availability","Disponibilité")}</summary><label className="material-filter-check"><input type="checkbox" checked={!!filters.available} onChange={e=>setFacet("available",e.target.checked)}/>{fl("Observed in stock (not live)","En stock lors du relevé (non temps réel)")}</label></details>
                  <details><summary>{fl("My equipment","Mon matériel")}</summary><label className="material-filter-check"><input type="checkbox" checked={exploreSaved} onChange={e=>setExploreSaved(e.target.checked)}/>{t("Saved")}</label><label className="material-filter-check"><input type="checkbox" checked={!!filters.owned} onChange={e=>setFacet("owned",e.target.checked)}/>{fl("Owned equipment","Matériel possédé")}</label></details>
                  {specKeys.length>0&&<details><summary>{fl("Specifications","Caractéristiques techniques")}</summary>{specKeys.map(k=><details key={k}><summary>{k}</summary>{values(p=>p.specs?.[k]).map(v=>String(v)).filter((v,i,a)=>a.indexOf(v)===i).map(v=><label className="material-filter-check" key={v}><input type="checkbox" checked={(filters.specs?.[k]||[]).includes(v)} onChange={()=>setFilters(f=>{const old=f.specs?.[k]||[];return {...f,specs:{...f.specs,[k]:old.includes(v)?old.filter(x=>x!==v):[...old,v]}}})}/>{v}</label>)}</details>)}</details>}
                </div>
              </aside>
              <div className="material-filter-results">
                <div className="material-results-toolbar"><div className="material-result-count" aria-live="polite">{groupMaterialFinishes(filteredProducts).length} {fl("products","produits")} <span>/ {groupMaterialFinishes(facetProducts).length}</span></div><label className="material-sort-control"><span>{t("Sort by")}</span><select aria-label={t("Sort by")} value={materialSort} onChange={e=>setMaterialSort(e.target.value)}>{MATERIAL_SORT_OPTIONS.map(o=><option key={o.id} value={o.id} disabled={o.disabled}>{t(o.label)}</option>)}</select></label></div>
            {["rating","reviews"].includes(materialSort)&&<p className="material-review-note">{t(materialSort==="rating"?"Weighted rating: 20 prior reviews at 4/5; unrated products last.":"Popularity uses retailer review counts, not sales; unrated products last.")} · {t("Ratings from retailer snapshots, not live data.")}</p>}
            {fitOnly&&<div className="market-info"><Info size={16}/><span>{allActive.length?t("Early prototype: this only shows categories you don't own yet. Real compatibility checks (connectors, drivers, your stated needs) are not built."):t("Add equipment in My Studio first, so there is a setup to match. Until then this filter shows everything.")}</span></div>}
            <div className="material-sections">{allCatalogue?<section className="material-category-section" data-category={ALL_MATERIAL_PRODUCTS} aria-label={t("All products")}><div className="product-grid">{sortedMaterialGroups(filteredProducts).map(productCard)}</div></section>:materialSections.map(({category,products:sectionProducts})=>
              <section className="material-category-section" key={category.id} data-category={category.id} aria-labelledby={"material-category-"+category.id}>
                <header className="material-category-heading">
                  <h2 id={"material-category-"+category.id}>{category.name}</h2>
                  <span className="material-category-count">{groupMaterialFinishes(sectionProducts).length}</span>
                </header>
                <div className="product-grid">{sortedMaterialGroups(sectionProducts).map(productCard)}</div>
              </section>)}</div>
            {!filteredProducts.length&&<div className="empty-state"><p>{exploreSaved&&!store.wishlist.length?t("Nothing saved yet. Use the heart on any product to keep it here."):t("No matching products. You can always add equipment manually in My Studio.")}</p></div>}
            <p className="catalogue-note material-price-disclaimer"><Info size={14}/> {t("Prices in EUR for mainland France: seller observations, not a live or exhaustive market comparison. New products only. Delivery costs, taxes where applicable, and availability must be confirmed with the seller.")}</p>
            <p className="catalogue-note"><Info size={14}/> {t("{n} products across {m} categories, compiled from manufacturer and press sources. Last checked {date}.",{n:materialProducts.length,m:productCategories.length,date:CHECKED_AT})}</p>
              </div>
            </div>
          </>}
          {exploreTab==="compare"&&<div id="equipment-list" className="panel compare-panel">
            <div className="compare-title"><GitCompareArrows size={24}/><div><h2>{t("Compare products")}</h2><p>{t("Side-by-side specifications from the catalogue.")}</p></div></div>
            <div className="compare-panel-actions"><button type="button" className="secondary-button" onClick={()=>{setExploreTab("browse");goToList();}}><ArrowLeft size={16}/> {t("Select products")}</button>{compared.length>0&&<button type="button" className="secondary-button" onClick={()=>setCompareIds([])}>{t("Clear comparison")}</button>}</div>
            {compared.length<2?<div className="empty-state"><p>{t("Select at least two products from the catalogue to compare them.")}</p></div>:<div className="compare-table-scroll" tabIndex={0} role="region" aria-label={t("Compare products")}>
              <table className="multi-compare-table" style={{minWidth:180+compared.length*180}}>
                <thead><tr><th scope="col">{t("Equipment")}</th>{compared.map(p=><th scope="col" key={p.id}><div className="multi-compare-product"><button type="button" className="compare-remove" onClick={()=>setCompareIds(ids=>ids.filter(id=>id!==p.id))} aria-label={t("Remove from comparison")+" "+p.model}><X size={15}/></button><img src={p.materialImage} alt={p.model}/><strong>{p.brand} {p.model}</strong></div></th>)}</tr></thead>
                <tbody><tr><th scope="row">{t("Category")}</th>{compared.map(p=><td key={p.id}>{catName(p.category)}</td>)}</tr><tr><th scope="row">{t("Type")}</th>{compared.map(p=><td key={p.id}>{p.sub||"—"}</td>)}</tr>
                {cmpSpecs.map(k=><tr key={k}><th scope="row">{k}</th>{compared.map(p=><td key={p.id}>{p.specs?.[k]??"—"}</td>)}</tr>)}</tbody>
              </table>
            </div>}
          </div>}
          {exploreTab==="browse"&&exploreCategory!=="all"&&compared.length>0&&<aside className={"compare-tray"+(trayCollapsed?" is-collapsed":"")} aria-label={t("Comparison selection")}>
            <div className="compare-tray-head"><div className="compare-tray-title"><GitCompareArrows size={18}/><strong>{t("Comparison selection")} · {compared.length}/{MAX_COMPARE}</strong></div><div className="compare-tray-controls"><button type="button" className="compare-clear" onClick={()=>{setCompareIds([]);setTrayCollapsed(false);}}>{t("Clear comparison")}</button><button type="button" className="compare-collapse" aria-expanded={!trayCollapsed} aria-controls="comparison-tray-body" aria-label={t(trayCollapsed?"Expand comparison tray":"Collapse comparison tray")} title={t(trayCollapsed?"Expand comparison tray":"Collapse comparison tray")} onClick={()=>setTrayCollapsed(v=>!v)}>{trayCollapsed?<ChevronUp size={19}/>:<ChevronDown size={19}/>}</button></div></div>
            <div id="comparison-tray-body" className="compare-tray-body" hidden={trayCollapsed}><div className="compare-tray-products">{compared.map(p=><div className="compare-tray-item" key={p.id}><img src={p.materialImage} alt=""/><span>{p.brand} {p.model}</span><button type="button" className="compare-remove" onClick={()=>setCompareIds(ids=>ids.filter(id=>id!==p.id))} aria-label={t("Remove from comparison")+" "+p.model}><X size={15}/></button></div>)}</div><button type="button" className="primary-button compare-submit" onClick={openComparison} disabled={compared.length<2}><GitCompareArrows size={16}/> {t("Compare")} ({compared.length})</button></div>
          </aside>}
        </div>}

        {page==="news"&&<NewsPage notify={notify} identity={identity} productIds={new Set(materialProducts.map(p=>p.id))} onOpenProduct={id=>setModal({type:"product",id})}/>}

        {page==="market"&&<div className="page-market">
          <PageHero
            kicker={t("JENLOW TOOLS / MARKET")} title={t("Market")}
            text={t("Borrow, rent or sell gear with other studios nearby.")}
            foot={[t("OFFERS · REQUESTS"),t("LEND · RENT · SELL")]} variant="exchange" short
          >
            <div className="hero-buttons">
              <button className="hero-primary" onClick={()=>openOffer()}>{t("Offer equipment")} <ArrowUpRight size={19}/></button>
              <button className="hero-secondary" onClick={()=>{setRequestForm({title:"",category:"microphones",location:"",type:"borrow"});setModal({type:"request"});}}>{t("Post a request")} <ArrowRight size={18}/></button>
            </div>
          </PageHero>
          <div className="market-info"><Info size={16}/><span>{t("Prototype preview: listings marked SAMPLE (including Network request examples) are fictional, and your own drafts are saved only in this browser. No real bookings or payments.")}</span></div>
          <div className="market-toolbar">
            <div className="market-tabs">{[{key:"all",name:"All"},{key:"offer",name:"Offers"},{key:"request",name:"Requests"}].map(tb=><button className={marketTab===tb.key?"current":""} key={tb.key} onClick={()=>{setMarketTab(tb.key);setMarketType("all");}}>{t(tb.name)} <span className="tab-count">{marketCount(tb.key)}</span></button>)}</div>
            <div className="market-toolbar-right">
              <div className="view-toggle" role="group" aria-label={t("View")}><button className={marketView==="cards"?"on":""} onClick={()=>setMarketView("cards")} aria-label={t("Cards")} title={t("Cards")}><LayoutGrid size={16}/></button><button className={marketView==="list"?"on":""} onClick={()=>setMarketView("list")} aria-label={t("List")} title={t("List")}><List size={16}/></button></div>
              <div className="search-input market-search"><Search size={16}/><input placeholder={t("Search equipment…")} value={marketSearch} onChange={e=>setMarketSearch(e.target.value)}/></div>
            </div>
          </div>
          <div className="market-layout"><aside className="filter-panel"><div className="filters-heading"><Filter size={16}/> {t("Filters")} <button onClick={resetMarketFilters}>{t("Reset")}</button></div><label>{t("TRANSACTION TYPE")}<select value={marketType} onChange={e=>setMarketType(e.target.value)}><option value="all">{t("All types")}</option>{typeOptions.map(([v,l])=><option key={v} value={v}>{t(l)}</option>)}</select></label><label>{t("EQUIPMENT CATEGORY")}<select value={marketCategory} onChange={e=>setMarketCategory(e.target.value)}><option value="all">{t("All categories")}</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>{t("LOCATION")}<input placeholder={t("City or region")} value={marketLocation} onChange={e=>setMarketLocation(e.target.value)}/></label><label>{t("MAX. PRICE (€)")}<input type="number" min="0" placeholder={t("Any price")} value={marketPrice} onChange={e=>setMarketPrice(e.target.value)}/></label><label className="filter-checkbox"><input type="checkbox" checked={marketAvailable} onChange={e=>setMarketAvailable(e.target.checked)}/> {t("Available / flexible now")}</label></aside>
          <div className="market-results-wrap"><div className="market-results-head"><div><strong>{t("{n} results",{n:marketplace.length})}</strong><span>{t(marketIntro)}</span></div></div>
          {marketplace.length===0?<div className="empty-state"><h3>{t("No matching results")}</h3><p>{t("Try removing a filter or post an equipment request.")}</p><button className="secondary-button" onClick={()=>{resetMarketFilters();setMarketTab("all");}}>{t("Clear filters")}</button></div>
          :marketView==="cards"?<div className="exchange-grid">{marketplace.map(m=>{const want=m.direction==="request";const who=m.person||(m.mine?t("You"):t("Someone"));const terms=want?t("Open to offers"):m.type==="sell"?"€"+m.price:m.type==="rent"?"€"+m.price+"/"+t("day"):t("Free");return <article className={"exchange-card"+(want?" want":"")} key={m.id}>
            <div className="xc-head"><span className="xc-avatar">{(who||"?").trim().charAt(0).toUpperCase()}</span><div className="xc-who"><strong>{who}</strong><span><MapPin size={12}/> {m.location||t("Location not set")}</span></div><span className="xc-badge">{want?t("Looking for"):t("Offering")}</span></div>
            <h3 className="xc-title">{m.title}</h3>
            <p className="xc-meta">{catName(m.category)} · {t(marketLabel(m))}{m.note?" · "+m.note:""}{m.isSample?<em className="sample-tag">SAMPLE</em>:null}</p>
            <div className="xc-foot"><span className="xc-terms">{terms}</span><button className="xc-action" onClick={()=>m.isSample?notify(t("This is illustrative sample data, not an active public request or offer.")):m.mine?notify(t("This draft exists only in this browser until the backend is connected.")):notify(t("Messaging is not connected yet."))}>{want?t("I can help"):t("Message")} <ArrowUpRight size={15}/></button></div>
          </article>;})}</div>
          :<div className={"market-results"+(marketTab==="request"?" is-requests":"")}><div className="market-header"><span>{t("EQUIPMENT / REQUEST")}</span><span>{t("TYPE")}</span><span>{t("LOCATION")}</span><span>{t("TERMS")}</span></div>{marketplace.map(m=><div className="market-row" key={m.id}><div className="market-name"><span className={"market-type-icon "+(m.direction==="request"?"wanted":"")}><Package size={19}/></span><div><strong>{m.title}</strong><span>{catName(m.category)} · {m.person?m.person:m.source==="network"?t("Network preview"):m.mine?t("Your draft"):"JenLow Tools"}{m.isSample?<em className="sample-tag">SAMPLE</em>:null}</span></div></div><div><span className={"market-label "+(m.direction==="request"?"wanted":"")}>{t(marketLabel(m))}</span></div><span className="market-city"><MapPin size={13}/>{m.location}</span><div className="market-end"><strong>{m.direction==="request"?<span className="terms-open">{t("Open to offers")}</span>:m.type==="sell"?"€"+m.price:m.type==="rent"?"€"+m.price+"/"+t("day"):t("Free")}</strong><button className="market-open" aria-label={t("Open")+" "+m.title} onClick={()=>m.isSample?notify(t("This is illustrative sample data, not an active public request or offer.")):m.mine?notify(t("This draft exists only in this browser until the backend is connected.")):notify(t("Messaging is not connected yet."))}><ArrowUpRight size={17}/></button></div></div>)}</div>}
          </div></div>
          <div className="market-cta"><div><strong>{marketTab==="request"?t("Can you help with one of these?"):marketTab==="offer"?t("Looking for something that is not listed?"):t("Not finding what you need?")}</strong><span>{marketTab==="request"?t("Offer a piece of equipment you do not use right now."):t("Post a request and let people with the right gear find you.")}</span></div><div className="market-cta-actions"><button className="secondary-button" onClick={()=>openOffer()}>{t("Offer equipment")}</button><button className="primary-button" onClick={()=>{setRequestForm({title:"",category:"microphones",location:"",type:"borrow"});setModal({type:"request"});}}>{t("Post a request")}</button></div></div>
          <div className="market-footnote"><ShieldCheck size={17}/> {t("Lending, renting and selling use different terms. Insurance, payment processing and identity verification are not implemented in this prototype.")}</div>
        </div>}

        {page==="tools"&&<ToolsPage notify={notify} identity={identity}/>}
      </main>
    </div>

    {modal?.type==="offer"&&<Modal title="Offer equipment" subtitle="Pick an item from My Studio, or describe one here. Its inventory record stays private." onClose={()=>setModal(null)}><form className="form-grid" onSubmit={createOffer}><label className="full">Equipment<select required value={offerForm.itemId} onChange={e=>setOfferForm(f=>({...f,itemId:e.target.value}))}>{allActive.map(i=><option key={i.id} value={i.id}>{i.name} · {i.location||"No location"}{studios.length>1?" · "+(studios.find(s=>s.id===i.studioId)?.name||""):""} · {i.id.slice(-5)}</option>)}<option value="__new">+ Something not in My Studio yet…</option></select></label>{offerForm.itemId==="__new"&&<><label className="full">Equipment model / name<input required autoFocus value={offerForm.newName} onChange={e=>setOfferForm(f=>({...f,newName:e.target.value}))} list="suggested-models" placeholder="e.g. Shure SM58"/><datalist id="suggested-models">{products.map(p=><option value={p.model} key={p.id}/>)}</datalist></label><label>Brand<input value={offerForm.newBrand} onChange={e=>setOfferForm(f=>({...f,newBrand:e.target.value}))} placeholder="e.g. Shure"/></label><label>Category<select value={offerForm.newCategory} onChange={e=>setOfferForm(f=>({...f,newCategory:e.target.value}))}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></>}<label className="full">Transaction<select value={offerForm.type} onChange={e=>setOfferForm(f=>({...f,type:e.target.value}))}><option value="rent">Rent out (paid, return expected)</option><option value="lend">Lend (free, return expected)</option><option value="sell">Sell (ownership transfer)</option></select></label>{offerForm.type!=="lend"&&<label>Price (€) {offerForm.type==="rent"?"per day":""}<input required min="0" type="number" value={offerForm.price} onChange={e=>setOfferForm(f=>({...f,price:e.target.value}))} placeholder="0"/></label>}<label>Location<input value={offerForm.location} onChange={e=>setOfferForm(f=>({...f,location:e.target.value}))} placeholder="City or region"/></label><label className="full">Availability<select value={offerForm.availability} onChange={e=>setOfferForm(f=>({...f,availability:e.target.value}))}><option>Available</option><option>Flexible</option><option>By request</option></select></label><div className="form-note full"><Info size={16}/>{offerForm.itemId==="__new"?"Local offer draft only. It does not create an inventory item or publish an offer.":"This creates a local draft only. Online bookings, payments, deposits and insurance are not enabled."}</div><div className="form-actions full"><button type="button" className="secondary-button" onClick={()=>setModal(null)}>Cancel</button><button className="primary-button" type="submit">Save offer draft <ArrowRight size={16}/></button></div></form></Modal>}
    {modal?.type==="request"&&<Modal title="Post an equipment request" subtitle="Looking to borrow, buy or rent something? Start with a simple request." onClose={()=>setModal(null)}><form className="form-grid" onSubmit={createRequest}><label className="full">What equipment do you need?<input required autoFocus placeholder="e.g. Two condenser microphones" value={requestForm.title} onChange={e=>setRequestForm(f=>({...f,title:e.target.value}))}/></label><label>Category<select value={requestForm.category} onChange={e=>setRequestForm(f=>({...f,category:e.target.value}))}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Request type<select value={requestForm.type} onChange={e=>setRequestForm(f=>({...f,type:e.target.value}))}><option value="borrow">Borrow for free</option><option value="rent">Looking to rent</option><option value="sell">Looking to buy</option></select></label><label className="full">Location<input placeholder="City or region" value={requestForm.location} onChange={e=>setRequestForm(f=>({...f,location:e.target.value}))}/></label><div className="form-note full"><Info size={16}/>Saved in your browser only. Publishing to other people requires a backend.</div><div className="form-actions full"><button type="button" className="secondary-button" onClick={()=>setModal(null)}>Cancel</button><button type="submit" className="primary-button">Save request draft <ArrowRight size={16}/></button></div></form></Modal>}
    {detail&&<Modal variant="product" title={detail.brand+" "+detail.model} subtitle={catName(detail.category)+(detail.sub?" · "+detail.sub:"")} onClose={()=>setModal(null)}>
      <MaterialProductDetail product={detail} products={materialProducts} locale={locale}
        onSelect={id=>{chooseFinish(finishFamily(detail.id).id,id);setModal({type:"product",id});}}
        saved={store.wishlist.includes(detail.id)} onSave={()=>toggleWish(detail.id)} onAdd={()=>openAdd(detail)}/>
    </Modal>}
    {toast&&<div className="toast" role="status"><CheckCircle2 size={18}/>{toast}<button onClick={()=>setToast("")} aria-label="Dismiss"><X size={15}/></button></div>}
  </div>;
}
export default App;
