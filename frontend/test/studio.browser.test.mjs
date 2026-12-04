import {readFileSync as reviewFileRead} from "node:fs";
import {groupMaterialFinishes} from '../src/material-finishes.js';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
const materialSeed=JSON.parse(fs.readFileSync(new URL('../src/seed.json',import.meta.url),'utf8'));
const reviewedPrices=JSON.parse(fs.readFileSync(new URL('../src/material-prices.json',import.meta.url),'utf8'));
import {frontFurnitureImage, frontGearImage} from '../src/studio-art.js';

for (const catalogKey of ['studio-chair', 'speaker-stand-front', 'guitar-stand-front', 'machine-table', 'keyboard-stand-front']) {
  assert.equal(frontFurnitureImage({catalogKey}), null, `No substitute photo for ${catalogKey}`);
}

const newProduct = {
  legacyKey: 'new-catalogue-product',
  sceneImageKind: 'photo',
  sceneImage: '/assets/studio/equipment/new-catalogue-product.png',
};
assert.equal(frontGearImage(newProduct), newProduct.sceneImage);
assert.equal(frontGearImage({...newProduct, sceneImageKind: 'illustration'}), null);
assert.equal(frontGearImage({...newProduct, sceneImage: '/assets/products/thumbnail.png'}), null);
assert.equal(frontGearImage({...newProduct, sceneImage: null}), null);
assert.equal(frontGearImage({legacyKey: 'kali-lp6-v2'}), '/assets/studio/kali-lp6-v2-front.png');

const server=spawn('npm',['run','dev','--','--host','127.0.0.1','--port','4179'],{stdio:'inherit'});
let browser;
try{
  let ready=false;
  for(let i=0;i<60;i++){
    try{if((await fetch('http://127.0.0.1:4179/test/studio-harness.html')).ok){ready=true;break;}}catch{}
    await new Promise(r=>setTimeout(r,500));
  }
  assert.ok(ready,'Vite test server did not start');
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  // Exercise the actual application entrypoint, not only the isolated workspace.
  await page.route('https://ldliraxelqftisjofwgv.supabase.co/**',route=>route.abort());
  const protectedRequests=[];
  await page.route('**/api/**',route=>{protectedRequests.push(route.request().url());return route.abort();});
  const login=page.locator('.tools-auth-page');
  for(const path of ['/','/studio','/studio/workspace','/equipment','/equipment/compare','/news','/market','/tools']){
    await page.goto('http://127.0.0.1:4179'+path);
    await page.waitForURL('**/login');
    await login.getByRole('button',{name:'Continuer avec Google'}).waitFor();
    assert.equal(await page.locator('.app-shell').count(),0,'protected app must never mount anonymously');
    assert.equal(await login.locator('.tools-auth-back').count(),0,'no unauthenticated back to app');
  }
  await page.reload();
  await login.waitFor();
  await login.getByRole('button',{name:'Continuer avec Google'}).waitFor();
  assert.equal(new URL(page.url()).pathname,'/login');
  assert.equal(await page.getByRole('dialog').count(),0,'login must not use the former modal');
  assert.equal(await page.locator('.app-shell').count(),0,'login must be a dedicated page');
  await login.getByRole('button',{name:'Première fois ? Créer un compte'}).click();
  await login.getByRole('textbox',{name:'Nom',exact:true}).fill('Test');
  await login.getByRole('textbox',{name:'Adresse e-mail'}).fill('fixture@example.test');
  await login.getByLabel('Mot de passe',{exact:true}).fill('fixture-password');
  await login.getByLabel('Confirmer le mot de passe').fill('different-password');
  await login.getByRole('button',{name:'Créer mon compte',exact:true}).click();
  await login.getByRole('alert').filter({hasText:'au moins 8 caractères'}).waitFor();
  await login.getByRole('button',{name:'Déjà un compte ? Se connecter'}).click();
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'mobile login must not overflow');
  await page.setViewportSize({width:1440,height:1000});
  await page.goBack();
  await page.waitForURL('**/login');
  await login.waitFor();
  assert.equal(await page.locator('.app-shell').count(),0);
  assert.deepEqual(protectedRequests,[],'no protected API request before verified session');
  assert.deepEqual(errors,[],'anonymous navigation and login must not crash');
  await page.unroute('**/api/**');
  // Authenticated and revoked flows use an isolated mock provider + Core gateway,
  // never real user credentials or production writes.
  const accountPage=await browser.newPage({viewport:{width:1440,height:1000}});
  const fixtureUser={id:'11111111-1111-4111-8111-111111111111',email:'fixture@example.test',aud:'authenticated',role:'authenticated',app_metadata:{provider:'email'},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
  const expiry=Math.floor(Date.now()/1000)+3600;
  const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  const providerToken=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:fixtureUser.id,aud:'authenticated',exp:expiry,iat:expiry-3600})+'.fixture';
  const session={access_token:providerToken,refresh_token:'fixture-refresh',expires_at:expiry,expires_in:3600,token_type:'bearer',user:fixtureUser};
  const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
  let coreProduct='network', revocations=0;
  await accountPage.route('https://ldliraxelqftisjofwgv.supabase.co/**',async route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(path.endsWith('/user'))return route.fulfill({json:fixtureUser,headers:cors});
    if(path.endsWith('/logout'))return route.fulfill({status:204,headers:cors});
    return route.fulfill({json:session,headers:cors});
  });
  await accountPage.route('https://api-tools.jenlow.net/**',async route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(path.endsWith('/exchange'))return route.fulfill({json:{accessToken:'fixture-core-token',user:{id:'fixture-account',profileId:'fixture-profile'}},headers:cors});
    if(path.endsWith('/identity'))return route.fulfill({json:{user:{id:'fixture-account',profile_id:'fixture-profile',email:fixtureUser.email,product:coreProduct,account_status:'active'}},headers:cors});
    if(path.endsWith('/revoke'))revocations++;
    return route.fulfill({json:path.endsWith('/workspace')?{data:{revision:0,studios:[],items:[]}}:{ok:true},headers:cors});
  });
  await accountPage.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/catalogue')return route.fulfill({json:{categories:materialSeed.categories,products:[...materialSeed.products.map(({materialImage,materialImageCredit,...p})=>p),{id:'unreviewed-fixture',brand:'Unreviewed',model:'Fixture',category:'interfaces',image:'/assets/products/focusrite-scarlett-2i2-4th.png'}]}});
    return route.fulfill({json:[]});
  });
  await accountPage.addInitScript(({session})=>{
    if(!sessionStorage.getItem('fixture-initialized')){
      localStorage.setItem('jenlow-tools-auth-v1',JSON.stringify(session));
      localStorage.setItem('jenlow-tools-front-v1',JSON.stringify({wishlist:['private-legacy-draft']}));
      sessionStorage.setItem('fixture-initialized','yes');
    }
  },{session});
  await accountPage.goto('http://127.0.0.1:4179/equipment');
  await accountPage.locator('.tools-auth-page').getByRole('alert').waitFor();
  assert.equal(await accountPage.locator('.app-shell').count(),0,'wrong Core product cannot enter');
  coreProduct='tools';
  await accountPage.locator('.tools-auth-page').getByRole('button',{name:'Réessayer la vérification'}).click();
  await accountPage.locator('.app-shell').waitFor();
  const headerMark = accountPage.locator('.topbar .official-tools-mark');
  assert.equal(await headerMark.getAttribute('src'),'/assets/brand/logo-hardware-transparent.png');
  const logo = await headerMark.evaluate(async img=>{
    await img.decode();
    const c=document.createElement('canvas');
    c.width=img.naturalWidth;c.height=img.naturalHeight;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
    const pixels=ctx.getImageData(0,0,c.width,c.height).data;
    let transparent=0,opaque=0;
    for(let i=3;i<pixels.length;i+=4){if(pixels[i]===0)transparent++;if(pixels[i]===255)opaque++;}
    return {width:c.width,height:c.height,corner:pixels[3],transparent,opaque};
  });
  assert.equal(logo.width,256);assert.equal(logo.height,256);
  assert.equal(logo.corner,0);assert.ok(logo.transparent>20000&&logo.opaque>1000);
  const categoryOrder=["interfaces","casques","monitoring","microphones","traitement","logiciels","midi","enregistreurs","consoles","conversion","mobilier"];
  const entries=accountPage.locator('.material-category-entry');
  await entries.first().waitFor();
  assert.equal(await accountPage.locator('.page-equipment .hero-kicker, .page-equipment .page-hero-copy p, .page-equipment .premium-hero-foot, .page-equipment .explore-tabs').count(),0,'equipment landing contains no redundant hero labels or tabs');
  assert.equal(await accountPage.locator('.page-equipment .page-hero h1').count(),1);
  assert.equal(await accountPage.locator('.page-equipment .page-hero h1').innerText(),'Explorez le matériel.\nÉquipez votre studio.');
  assert.equal(await accountPage.locator('#equipment-list.material-category-home').count(),1);
  const strip=accountPage.locator('.material-brand-strip');
  assert.equal(await strip.count(),1);
  assert.equal(await strip.evaluate(el=>el.previousElementSibling.classList.contains('page-hero')),true);
  const expectedBrands=[...new Set(materialSeed.products.flatMap(p=>p.brand.split(/\s*\/\s*/)).map(b=>/^hedd(?: audio)?$/i.test(b)?'HEDD Audio':b))].sort(new Intl.Collator('fr',{sensitivity:'base',numeric:true}).compare);
  const actualBrands=await strip.locator('.material-brand-group:not([aria-hidden]) li').allTextContents();
  assert.deepEqual(actualBrands,expectedBrands);
  assert.deepEqual(await strip.locator('.material-brand-group[aria-hidden] li').allTextContents(),actualBrands);
  const motion=await strip.locator('.material-brand-track').evaluate(el=>el.getAnimations()[0].effect.getKeyframes().map(k=>k.transform));
  assert.deepEqual(motion,['translateX(0px)','translateX(-50%)']);
  await strip.getByRole('button',{name:'Mettre le défilement en pause'}).click();
  assert.equal(await strip.locator('.material-brand-track').evaluate(el=>getComputedStyle(el).animationPlayState),'paused');
  await strip.getByRole('button',{name:'Reprendre le défilement'}).click();
  assert.equal(await strip.getAttribute('data-paused'),'false');
  await accountPage.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await strip.locator('.material-brand-track').evaluate(el=>getComputedStyle(el).animationName),'none');
  assert.equal(await strip.locator('.material-brand-group[aria-hidden]').isVisible(),false);
  await accountPage.emulateMedia({reducedMotion:'no-preference'});

  assert.equal(await accountPage.locator('.page-hero-art.art-mic').evaluate(el=>getComputedStyle(el).backgroundSize),'cover','preserve original full-width hero');
  for(const [width,columns,minPhoto] of [[1920,3,160],[1280,3,112],[900,2,128],[390,1,116]]){
    await accountPage.setViewportSize({width,height:1000});
    const tickerLayout=await strip.evaluate(el=>({width:el.getBoundingClientRect().width,parent:el.parentElement.getBoundingClientRect().width,overflow:document.documentElement.scrollWidth>window.innerWidth+1}));
    assert.ok(Math.abs(tickerLayout.width-tickerLayout.parent)<2,'brand strip spans the hero width');
    const overflowDetails=await strip.evaluate(el=>{
      const doc=document.documentElement;
      const before=doc.scrollWidth;
      const viewport=doc.clientWidth;
      const windowRect=el.querySelector('.material-brand-window').getBoundingClientRect();
      const heroRect=el.previousElementSibling.getBoundingClientRect();
      const stripRect=el.getBoundingClientRect();
      el.style.display='none';
      const baseline=doc.scrollWidth;
      el.style.removeProperty('display');
      return {before,baseline,viewport,windowRight:windowRect.right,stripRight:stripRect.right,topGap:stripRect.top-heroRect.bottom};
    });
    assert.ok(overflowDetails.before<=Math.max(overflowDetails.baseline,overflowDetails.viewport)+1,JSON.stringify({width,...overflowDetails}));
    assert.ok(overflowDetails.windowRight<=overflowDetails.stripRight+1,'ticker viewport stays inside strip');
    assert.ok(Math.abs(overflowDetails.topGap)<2,'strip is directly attached to hero');
    const layout=await accountPage.locator('.material-category-directory').evaluate(el=>({columns:getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length,width:el.clientWidth,photo:el.querySelector('img').offsetWidth,overflow:el.scrollWidth>el.clientWidth+1}));
    assert.equal(layout.columns,columns,`category grid at ${width}px`);
    assert.ok(layout.photo>=minPhoto,`larger category photo at ${width}px`);
    assert.equal(layout.overflow,false);
    if(width===1920)assert.ok(layout.width>=1500,'directory uses wide desktop space');
  }
  await accountPage.setViewportSize({width:1440,height:1000});
  const getScale=()=>accountPage.locator('.material-category-directory').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).a);
  const waitScale=scale=>accountPage.waitForFunction(v=>Math.abs(new DOMMatrix(getComputedStyle(document.querySelector('.material-category-directory')).transform).a-v)<.002,scale);
  const waitCompact=()=>accountPage.waitForFunction(()=>{
    const home=document.querySelector('.material-category-home');
    const value=parseFloat(home.style.getPropertyValue('--material-directory-compact'));
    const grid=home.querySelector('.material-category-directory');
    const expected=innerWidth<=600 ? .9 : innerWidth<=1150 ? .78 : Math.max(.02,Math.min(.40,document.documentElement.clientWidth*.28/grid.offsetWidth,Math.max(0,innerHeight-grid.getBoundingClientRect().top-scrollY-8)/grid.offsetHeight));
    return scrollY<1&&Number.isFinite(value)&&Math.abs(value-expected)<.0001&&Math.abs(new DOMMatrix(getComputedStyle(grid).transform).a-value)<.002;
  });
  for(const [width,height] of [[2560,1280],[1920,1080],[1440,1000],[1280,800]]){
    await accountPage.setViewportSize({width,height});
    await accountPage.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await waitCompact();
    await accountPage.waitForFunction(()=>{
      const grid=document.querySelector('.material-category-directory');
      return [...grid.children].every(el=>el.getBoundingClientRect().bottom<=innerHeight+1);
    });
    const overview=await accountPage.locator('.material-category-directory').evaluate(el=>{
      const box=el.getBoundingClientRect();
      return {count:el.children.length,width:box.width,bottom:box.bottom,center:(box.left+box.right)/2,viewport:document.documentElement.clientWidth,scale:new DOMMatrix(getComputedStyle(el).transform).a};
    });
    assert.equal(overview.count,categoryOrder.length+1);
    assert.ok(overview.width<=overview.viewport*.28+1,JSON.stringify({width,height,...overview}));
    assert.ok(Math.abs(overview.center-overview.viewport/2)<2,'centered first-screen overview');
    assert.ok(overview.bottom<=height+1,'all twelve entries fit before scrolling');
    assert.ok(overview.scale<=.4);
  }
  await accountPage.setViewportSize({width:1440,height:1000});
  await accountPage.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await waitCompact();
  const compact=await getScale();
  const compactWidth=await accountPage.locator('.material-category-entry').first().evaluate(el=>el.getBoundingClientRect().width);
  const end=await accountPage.evaluate(()=>Math.max(1,Math.min(document.scrollingElement.scrollHeight-innerHeight,document.querySelector('.material-category-home').getBoundingClientRect().top+scrollY-innerHeight*.32)));
  await accountPage.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),end/2);
  await accountPage.waitForFunction(()=>{
    const home=document.querySelector('.material-category-home');
    const grid=home.querySelector('.material-category-directory');
    const c=parseFloat(home.style.getPropertyValue('--material-directory-compact'));
    const end=Math.max(1,Math.min(document.scrollingElement.scrollHeight-innerHeight,home.getBoundingClientRect().top+scrollY-innerHeight*.32));
    const p=Math.max(0,Math.min(1,scrollY/end));
    return p>.35&&p<.65&&Math.abs(new DOMMatrix(getComputedStyle(grid).transform).a-(c+(1-c)*p*p*(3-2*p)))<.002;
  });
  assert.ok(await getScale()>compact&&await getScale()<1);
  await accountPage.evaluate(y=>window.scrollTo({top:Math.ceil(y),behavior:'instant'}),end);
  await waitScale(1);
  const normalWidth=await accountPage.locator('.material-category-entry').first().evaluate(el=>el.getBoundingClientRect().width);
  assert.ok(normalWidth>compactWidth*2.4);
  await accountPage.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await waitCompact();
  await accountPage.emulateMedia({reducedMotion:'reduce'});
  await waitScale(1);
  await accountPage.emulateMedia({reducedMotion:'no-preference'});
  await waitCompact();
  await accountPage.setViewportSize({width:390,height:844});
  await waitScale(.9);
  await accountPage.setViewportSize({width:1440,height:1000});
  await waitCompact();
  await accountPage.evaluate(()=>window.scrollTo({top:document.scrollingElement.scrollHeight,behavior:'instant'}));
  await waitScale(1);
  assert.deepEqual(await entries.evaluateAll(els=>els.map(el=>el.dataset.category)),[...categoryOrder,'all-products']);
  assert.equal(await accountPage.locator('.product-card').count(),0,'landing contains categories only');
  assert.equal(await accountPage.locator('.material-filter-sidebar').count(),0);
  // The final tile opens a single unpartitioned grid with all existing models.
  await accountPage.locator('.material-category-entry[data-category="all-products"]').click();
  await accountPage.waitForURL('**/equipment/all-products');
  assert.equal(await accountPage.locator('.material-category-section').count(),1);
  assert.equal(await accountPage.locator('.material-category-section').getAttribute('data-category'),'all-products');
  assert.equal(await accountPage.locator('.product-card').count(),groupMaterialFinishes(materialSeed.products).length);
  assert.ok(await accountPage.locator('.material-filter-sidebar').getByRole('radio',{name:'Toutes les catégories',exact:true}).isChecked());
  const sort=accountPage.getByRole('combobox',{name:'Trier par',exact:true});
  const cardIds=()=>accountPage.locator('.product-card').evaluateAll(cards=>cards.map(c=>c.dataset.productId));
  const originalIds=await cardIds();
  for(const direction of ['price-asc','price-desc']){
    await sort.selectOption(direction);
    const ids=await cardIds();
    assert.equal(ids.length,originalIds.length);
    assert.deepEqual([...ids].sort(),[...originalIds].sort());
    const amounts=ids.map(id=>reviewedPrices[id].status==='unverified'?null:reviewedPrices[id].amount);
    let unknown=false,previous=null;
    for(const amount of amounts){
      if(amount==null){unknown=true;continue;}
      assert.ok(!unknown,'unconfirmed prices always last');
      if(previous!==null)assert.ok(direction==='price-asc'?amount>=previous:amount<=previous);
      previous=amount;
    }
  }
  for(const direction of ['name-asc','name-desc']){
    await sort.selectOption(direction);
    const names=await accountPage.locator('.product-card h3').allTextContents();
    const collator=new Intl.Collator('fr',{numeric:true,sensitivity:'base'});
    for(let i=1;i<names.length;i++)assert.ok(collator.compare(names[i-1],names[i])*(direction==='name-asc'?1:-1)<=0);
  }
  await sort.selectOption('newest');
  assert.equal(await accountPage.locator('.product-card').count(),originalIds.length);
  const reviewData=JSON.parse(reviewFileRead(new URL('../src/material-reviews.json',import.meta.url),'utf8'));
  assert.equal(await sort.locator('option[value="popular"]').count(),0);
  assert.equal(await sort.locator('option[value="reviews"]').count(),1);
  for(const mode of ['rating','reviews']){
    await sort.selectOption(mode);
    const ids=await cardIds();
    assert.equal(ids.length,originalIds.length);
    let unknown=false,last=Infinity;
    for(const id of ids){
      const r=reviewData[id];
      if(!r){
        unknown=true;
        const missing=accountPage.locator('.product-card[data-product-id="'+id+'"] .material-review');
        assert.equal(await missing.getAttribute('data-review-status'),'unrated');
        assert.equal(await missing.locator('.material-review-stars, a').count(),0);
        assert.ok((await missing.innerText()).trim().length>0);
        continue;
      }
      assert.ok(!unknown,'unrated products last');
      const score=mode==='rating'?(r.rating*r.count+80)/(r.count+20):r.count;
      assert.ok(score<=last+1e-9);
      last=score;
      const review=accountPage.locator('.product-card[data-product-id="'+id+'"] .material-review');
      assert.equal(Number(await review.getAttribute('data-review-count')),r.count);
      assert.equal(Number(await review.getAttribute('data-review-rating')),r.rating);
      assert.equal(await review.locator('a').getAttribute('href'),r.url);
      assert.ok((await review.locator('small').allTextContents()).some(note=>note.includes(r.checkedAt)));
      if(r.scope==='mac_app_across_versions')assert.ok((await review.locator('small').allTextContents()).some(note=>note.includes('toutes versions confondues')));
    }
  }
  await sort.selectOption('catalogue');
  assert.deepEqual(await cardIds(),originalIds);
  const editorialCard=accountPage.locator('.product-card[data-product-id="hedd-type07-mk2"]');
  assert.equal(await editorialCard.locator('.material-editorial a').getAttribute('href'),'https://www.soundonsound.com/reviews/hedd-type-07-mk2');
  const globalInput=accountPage.locator('.explore-toolbar input[type="search"]');
  await globalInput.fill('Zaor chene');
  assert.equal(await accountPage.locator('.product-card').count(),1);
  assert.equal(await accountPage.locator('.product-card').getAttribute('data-product-id'),'zaor-onda-mkii-angled-oak');
  await globalInput.fill('no-such-product-991');
  assert.equal(await accountPage.locator('.product-card').count(),0);
  assert.ok(await accountPage.locator('.material-filter-results .empty-state').isVisible());
  await globalInput.fill('');
  assert.equal(await accountPage.locator('.product-card').count(),groupMaterialFinishes(materialSeed.products).length);
  await accountPage.locator('.material-category-breadcrumb button').click();
  await accountPage.waitForURL('**/equipment');
  await accountPage.locator('.material-home-search input').fill('Zaor chene');
  await accountPage.locator('.material-home-search input').press('Enter');
  await accountPage.waitForURL('**/equipment/all-products');
  assert.equal(await globalInput.inputValue(),'Zaor chene');
  assert.equal(await accountPage.locator('.product-card').count(),1);
  await accountPage.locator('.material-filter-sidebar').getByRole('radio',{name:'Mobilier studio',exact:true}).check();
  await accountPage.waitForURL('**/equipment/mobilier');
  assert.equal(await globalInput.inputValue(),'Zaor chene');
  assert.equal(await accountPage.locator('.product-card').count(),1);
  await accountPage.locator('.material-category-breadcrumb button').click();
  await accountPage.waitForURL('**/equipment');
  assert.equal(await accountPage.locator('.material-home-search input').inputValue(),'');
  await accountPage.goto('http://127.0.0.1:4179/equipment/all-products');
  await accountPage.locator('.product-card').first().waitFor();
  assert.equal(await accountPage.locator('.product-card').count(),groupMaterialFinishes(materialSeed.products).length);
  await accountPage.locator('.material-category-breadcrumb button').click();
  await accountPage.waitForURL('**/equipment');
  const sections=accountPage.locator('.material-category-section');
  let unverified=0,free=0,observed=0;
  for(const category of categoryOrder){
    await accountPage.locator('.material-category-entry[data-category="'+category+'"]').click();
    await accountPage.waitForURL('**/equipment/'+category);
    const section=accountPage.locator('.material-category-section[data-category="'+category+'"]');
    await section.waitFor();
    const expected=materialSeed.products.filter(p=>p.category===category);
    assert.equal(await sections.count(),1,'only selected category displayed');
    const groups=groupMaterialFinishes(expected);
    assert.equal(await section.locator('.material-category-count').textContent(),String(groups.length));
    const priceRows=section.locator('.product-card .material-price');
    assert.equal(await priceRows.count(),groups.length);
    for(const group of groups){
      const card=section.locator('.product-card[data-model-id="'+group.id+'"]');
      assert.equal(await card.count(),1);
      if(group.family)assert.equal(await card.locator('.material-finish-swatch').count(),group.products.length);
      for(const p of group.products){
        if(group.family)await card.locator('[data-variant-id="'+p.id+'"]').click();
        assert.equal(await card.getAttribute('data-product-id'),p.id);
        const rendered=await card.evaluate(card=>({
          image:new URL(card.querySelector('.product-photo img').src).pathname,
          status:card.querySelector('.material-price').dataset.priceStatus,
          amount:card.querySelector('.material-price-value strong').textContent,
          url:card.querySelector('.material-buy-link').href
        }));
        const offer=reviewedPrices[p.id];
        assert.equal(rendered.image,p.materialImage,p.id);
        assert.equal(rendered.status,offer.status,p.id);
        assert.equal(rendered.url,new URL(offer.url).href,p.id);
        const amount=offer.status==='unverified'?'Prix non confirmé':offer.status==='free'?'Gratuit':new Intl.NumberFormat('fr',{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:2}).format(offer.amount);
        assert.equal(rendered.amount.replace(/\s/g,' '),amount.replace(/\s/g,' '),p.id);
        observed++;
        if(offer.status==='unverified')unverified++;
        if(offer.status==='free')free++;
        await card.locator('.product-photo img').evaluate(async im=>{im.loading='eager';await im.decode();});
      }
    }
    if(category==='mobilier'){
      assert.equal(groups.length,24);
      const checkSwatchSpacing=async scope=>{
        const measurements=await scope.locator('.material-finish-options').evaluateAll(groups=>groups.map(group=>{
          const r=group.getBoundingClientRect(), first=group.querySelector('button').getBoundingClientRect();
          const last=group.querySelector('button:last-child').getBoundingClientRect();
          return {left:first.left-r.left,right:r.right-last.right,top:first.top-r.top,bottom:r.bottom-first.bottom};
        }));
        assert.ok(measurements.length>0);
        for(const m of measurements)assert.ok(Object.values(m).every(v=>v>=5.9),JSON.stringify(m));
      };
      await checkSwatchSpacing(section);
      const card=section.locator('[data-model-id="millenium-sd-180"]');
      const natural='millenium-sd-180-n-studiodesk',black='millenium-sd-180-b-studiodesk';
      await card.locator('[data-variant-id="'+natural+'"]').click();
      await card.locator('.product-photo').click();
      assert.equal(await accountPage.locator('.pd-media img').getAttribute('src'),'/assets/material-normalized/'+natural+'.webp');
      await checkSwatchSpacing(accountPage.locator('.pd-body'));
      await accountPage.locator('.pd-body [data-variant-id="'+black+'"]').click();
      assert.equal(await accountPage.locator('.pd-media img').getAttribute('src'),'/assets/material-normalized/'+black+'.webp');
      assert.equal(await accountPage.locator('.pd-body .material-buy-link').getAttribute('href'),reviewedPrices[black].url);
      await accountPage.locator('.modal-head button').click();
      assert.equal(await card.getAttribute('data-product-id'),black);
      await card.locator('.compare-pick').click();
      assert.equal(await card.locator('.compare-pick').getAttribute('aria-pressed'),'true');
      await card.locator('[data-variant-id="'+natural+'"]').click();
      assert.equal(await card.locator('.compare-pick').getAttribute('aria-pressed'),'false');
      await card.locator('[data-variant-id="'+black+'"]').click();
      await card.locator('.compare-pick').click();
      await card.locator('[data-variant-id="'+natural+'"]').click();
      await card.locator('button[aria-label="Wishlist SD-180 N StudioDesk"]').click();
      assert.ok(await accountPage.evaluate(()=>JSON.parse(localStorage.getItem('jenlow-tools-front-v1:fixture-account:fixture-profile')||'{}').wishlist.includes('millenium-sd-180-n-studiodesk')));
      await card.locator('button[aria-label="Wishlist SD-180 N StudioDesk"]').click();
    }
    const priceLinks=await priceRows.locator('.material-buy-link').evaluateAll(links=>links.map(a=>({href:a.href,target:a.target,rel:a.rel,text:a.textContent})));
    assert.ok(priceLinks.every(a=>a.href.startsWith('https://')&&a.target==='_blank'&&a.rel.includes('noopener')&&a.text.includes('Où acheter')));
    const images=await section.locator('.product-photo img').evaluateAll(async imgs=>{
      for(const im of imgs)im.loading='eager';
      await Promise.all(imgs.map(im=>im.decode()));
      return imgs.map(im=>({w:im.naturalWidth,h:im.naturalHeight,fit:getComputedStyle(im).objectFit}));
    });
    assert.ok(images.every(im=>im.w===1200&&im.h===984&&im.fit==='contain'));
    assert.equal(await accountPage.getByText('Unreviewed Fixture',{exact:true}).count(),0);
    await accountPage.locator('.material-category-breadcrumb button').click();
    await accountPage.waitForURL('**/equipment');
    await entries.first().waitFor();
    assert.equal(await accountPage.locator('.product-card').count(),0);
  }
  assert.equal(observed,materialSeed.products.length);
  assert.equal(unverified,Object.values(reviewedPrices).filter(p=>p.status==='unverified').length);
  assert.equal(free,Object.values(reviewedPrices).filter(p=>p.status==='free').length);
  await accountPage.locator('.material-category-entry[data-category="interfaces"]').click();
  await accountPage.waitForURL('**/equipment/interfaces');
  await accountPage.locator('.material-filter-sidebar').getByRole('radio',{name:'Microphones',exact:true}).check();
  await accountPage.waitForURL('**/equipment/microphones');
  assert.equal(await sections.first().getAttribute('data-category'),'microphones');
  await accountPage.goBack();
  await accountPage.waitForURL('**/equipment/interfaces');
  assert.equal(await sections.first().getAttribute('data-category'),'interfaces');
  await accountPage.locator('.product-photo').first().click();
  assert.match(await accountPage.locator('.pd-media img').getAttribute('src'),/^\/assets\/material-normalized\//);
  assert.equal(await accountPage.locator('.pd-body .material-buy-link').count(),1);
  const dialog=accountPage.locator('.product-modal');
  for(const [width,height,ratio,vertical] of [[1702,896,.74,.90],[1440,1000,.74,.90],[1024,768,.90,.90],[390,844,.96,.98]]){
    await accountPage.setViewportSize({width,height});
    const geometry=await dialog.evaluate(el=>{
      const r=el.getBoundingClientRect(),body=el.querySelector('.modal-body'),head=el.querySelector('.modal-head');
      return {width:r.width,height:r.height,left:r.left,right:r.right,bodyWidth:body.clientWidth,scrollWidth:body.scrollWidth,headTop:head.getBoundingClientRect().top,bodyHeight:body.clientHeight,scrollHeight:body.scrollHeight};
    });
    assert.ok(Math.abs(geometry.width-width*ratio)<3,JSON.stringify(geometry));
    assert.ok(Math.abs(geometry.height-height*vertical)<3,JSON.stringify(geometry));
    assert.ok(geometry.left>=0&&geometry.right<=width+1);
    assert.ok(geometry.scrollWidth<=geometry.bodyWidth+1,'no horizontal scroll in product detail');
    assert.ok(geometry.bodyHeight>0);
    for(const id of ['pd-overview','pd-offers','pd-history','pd-editorial','pd-specifications','pd-documentation'])assert.equal(await dialog.locator('#'+id).count(),1,id);
    const currentId=await accountPage.locator('.product-card').first().getAttribute('data-product-id');
    const history=JSON.parse(fs.readFileSync(new URL('../src/material-price-history.json',import.meta.url),'utf8'));
    const observations=history[currentId]||[];
    assert.equal(await dialog.locator('.pd-history-chart').count(),observations.length?1:0);
    if(observations.length){
      assert.equal(Number(await dialog.locator('.pd-price-history').getAttribute('data-observation-count')),observations.length);
      assert.equal(await dialog.locator('.pd-history-chart circle').count(),observations.length);
    }
    await dialog.locator('.modal-body').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    assert.ok(Math.abs(await dialog.locator('.modal-head').evaluate(el=>el.getBoundingClientRect().top)-geometry.headTop)<1,'header stays visible while body scrolls');
    await dialog.locator('.modal-body').evaluate(el=>{el.scrollTop=0;});
  }
  await accountPage.setViewportSize({width:1440,height:1000});
  await dialog.locator('.modal-head button').focus();
  await accountPage.keyboard.press('Shift+Tab');
  assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)),'keyboard focus remains in product dialog');
  await accountPage.keyboard.press('Escape');
  await dialog.waitFor({state:'detached'});
  assert.ok(await accountPage.locator('.product-photo').first().evaluate(el=>document.activeElement===el),'closing restores the product trigger focus');
  await accountPage.locator('.product-card .compare-pick').nth(0).click();
  await accountPage.locator('.product-card .compare-pick').nth(1).click();
  await accountPage.locator('.compare-submit').click();
  assert.equal(await accountPage.locator('#equipment-list.compare-panel').count(),1,'comparison remains accessible without tabs');
  assert.equal(await accountPage.locator('.multi-compare-product img').count(),2);
  assert.ok((await accountPage.locator('.multi-compare-product img').evaluateAll(imgs=>imgs.map(im=>im.getAttribute('src')))).every(p=>p.startsWith('/assets/material-normalized/')));
  await accountPage.goto('http://127.0.0.1:4179/equipment/interfaces');
  await accountPage.locator('.product-photo').first().waitFor();
  for (const width of [1920,1440,1439,1024,800,390]) {
    await accountPage.setViewportSize({width,height:1000});
    const actual=await accountPage.locator('.product-grid').first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length);
    const available=await accountPage.locator('.material-filter-results').evaluate(el=>el.clientWidth);
    const columns=available>=1140?5:available>=900?4:available>=660?3:available>=440?2:1;
    assert.equal(actual,columns,`Material grid at ${width}px`);
    if(width===1920)assert.equal(actual,5,'five columns on large desktop');
    if(width===390){await accountPage.locator('.material-filter-mobile').click();assert.ok(await accountPage.locator('.material-filter-body').isVisible());await accountPage.locator('.material-filter-mobile').click();}
  }
  await accountPage.setViewportSize({width:390,height:844});
  assert.ok(await accountPage.locator('.product-photo').first().evaluate(el=>Math.abs(el.clientWidth/el.clientHeight-1200/984)<0.035),'material tile preserves canvas ratio on mobile');
  await accountPage.setViewportSize({width:1440,height:1000});
  assert.ok(await accountPage.evaluate(()=>!JSON.parse(localStorage.getItem('jenlow-tools-front-v1:fixture-account:fixture-profile')||'{}').wishlist?.includes('private-legacy-draft')),'unowned legacy drafts cannot be assigned to a different user');
  // All editorial landing pages share the compact Equipment hero geometry.
  for(const [width,height,expected] of [[1920,1080,620],[1440,1000,540],[1280,800,340],[390,844,600]]){
    await accountPage.setViewportSize({width,height});
    for(const [label,slug] of [["Matériel","equipment"],["Actualités","news"],["Marché","market"],["Outils","tools"]]){
      await accountPage.locator('.premium-nav').getByRole('button',{name:label,exact:true}).click();
      const hero=accountPage.locator('.page-'+slug+' > .page-hero');
      await hero.waitFor({state:'visible'});
      const layout=await hero.evaluate(el=>{
        const rect=el.getBoundingClientRect();
        const copy=el.querySelector('.page-hero-copy,.nc-slide.on .nc-copy');
        const foot=el.querySelector('.premium-hero-foot,.nc-foot');
        const c=copy.getBoundingClientRect();
        return {height:rect.height,width:rect.width,parentWidth:el.parentElement.clientWidth,copyTop:c.top-rect.top,copyBottom:c.bottom-rect.top,footTop:foot?foot.getBoundingClientRect().top-rect.top:rect.height};
      });
      assert.ok(Math.abs(layout.height-expected)<2,JSON.stringify({slug,width,height,expected,...layout}));
      assert.ok(Math.abs(layout.width-layout.parentWidth)<2,'full-width landing hero');
      assert.ok(layout.copyTop>=-1&&layout.copyBottom<=layout.footTop+1,'hero content must not overlap footer controls');
      if(slug==="news"){
        for(const chapter of await hero.locator('.nc-chapters button').all()){
          await chapter.click();
          assert.ok(Math.abs((await hero.boundingBox()).height-expected)<2,'carousel must not change hero height');
        }
      }
    }
  }
  await accountPage.setViewportSize({width:1440,height:1000});
  await accountPage.locator('.premium-nav').getByRole('button',{name:'Matériel',exact:true}).click();
  await accountPage.locator('.premium-avatar').click();
  await accountPage.locator('.tools-auth-page').getByRole('button',{name:'Se déconnecter'}).click();
  await accountPage.waitForURL('**/login');
  await accountPage.locator('.tools-auth-page').getByRole('button',{name:'Continuer avec Google'}).waitFor();
  await accountPage.waitForFunction(()=>!localStorage.getItem('jenlow-tools-auth-v1'));
  assert.equal(revocations,1);
  await accountPage.goBack();
  await accountPage.waitForURL('**/login');
  assert.equal(await accountPage.locator('.app-shell').count(),0,'browser Back must not restore private UI');
  await accountPage.goto('http://127.0.0.1:4179/market');
  await accountPage.waitForURL('**/login');
  assert.equal(await accountPage.locator('.app-shell').count(),0);
  await accountPage.close();
  await page.goto('http://127.0.0.1:4179/test/studio-harness.html');
  await page.getByRole('button',{name:/Nouveau studio/}).first().click();
  await page.getByLabel('Nom du studio').fill('Studio test physique');
  await page.getByLabel('Modèle de départ').selectOption('standard');
  await page.getByLabel('Ambiance').selectOption('neon');
  await page.getByRole('button',{name:'Créer',exact:true}).click();
  await page.locator('.studio-room-toolbar').getByLabel('Largeur (cm)').fill('420');
  await page.locator('.studio-room-toolbar').getByLabel('Hauteur (cm)').fill('260');
  await page.locator('.studio-room-toolbar').getByLabel('Profondeur (cm)').fill('360');
  assert.equal(await page.locator('.studio-room--neon').count(),1);
  const physicalRatio = async () => page.locator('.studio-scene').evaluate(e=>e.clientWidth/e.clientHeight);
  assert.ok(Math.abs(await physicalRatio()-420/260)<0.03,'desktop must use the physical room ratio');
  for(const style of ['minimal','industrial','neon','warm','live']){
    await page.getByLabel('Ambiance').selectOption(style);
    const roomImage = page.locator('img.studio-room--'+style);
    await roomImage.evaluate((img) => img.decode());

  }
  await page.getByLabel('Ambiance').selectOption('warm');
  await page.getByLabel('Meubles').selectOption('gear4music-3-tier-desk-black');
  const desk=page.locator('.studio-scene-furniture').first();
  await desk.waitFor();
  await desk.locator('img').evaluate(img => img.decode());
  for (const key of ['gear4music-8u-rack-black', 'bludot-needwant-shelf', 'km-omega-pro-18820']) {
    await page.getByLabel('Meubles').selectOption(key);
    await page.locator('.studio-scene-furniture').last().locator('img').evaluate(img => img.decode());
    await page.locator('.studio-selection-panel').getByRole('button',{name:'Supprimer'}).click();
  }
  await desk.click({position:{x:4,y:4}});
  const finish = page.locator('.studio-selection-panel').getByLabel('Finition');
  for (const key of ['white','beige','brown','gray','black','wood']) {
    await finish.selectOption(key);
    assert.match(await desk.locator('img').evaluate(img => getComputedStyle(img).filter), /url/);
  }
  await finish.selectOption('beige');
  await desk.scrollIntoViewIfNeeded();
  const before=await desk.boundingBox();
  await page.evaluate(()=>{window.__pointerEvents=[];for(const type of ['pointerdown','pointermove','pointerup'])window.addEventListener(type,e=>window.__pointerEvents.push({type,target:e.target?.className?.baseVal||e.target?.className||e.target?.tagName,x:e.clientX,y:e.clientY}),true)});
  await page.mouse.move(before.x+before.width/2,before.y+before.height/2);
  await page.mouse.down();
  await page.mouse.move(before.x+before.width/2+55,before.y+before.height/2-25,{steps:5});
  await page.mouse.up();
  const after=await desk.boundingBox();
  assert.ok(Math.abs(after.x-before.x)>8,'furniture drag did not update its visual position');
  await page.getByLabel('Décor et acoustique').selectOption('rug');
  await page.getByLabel('Décor et acoustique').selectOption('wood');
  await page.getByRole('button',{name:/Zone libre/}).click();
  await page.getByRole('button',{name:/Zone fonctionnelle/}).click();
  assert.equal(await page.locator('.studio-scene-decor').count(),2);
  assert.equal(await page.locator('.studio-scene-zone').count(),2);

  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await page.waitForFunction(()=>window.__studioFixtureState?.().revision===1);
  await page.getByRole('button',{name:'Recharger le test',exact:true}).click();
  await page.locator('.studio-scene-furniture').first().waitFor();
  assert.match(await desk.locator('img').evaluate(img => getComputedStyle(img).filter), /url/);
  assert.equal(await page.locator('.studio-scene-decor').count(),2,'decor did not survive fixture reload');
  assert.equal(await page.locator('.studio-scene-zone').count(),2,'zones did not survive fixture reload');

  await page.getByLabel('Modèle catalogue').selectOption('11111111-1111-4111-8111-111111111111');
  await page.locator('.studio-add-gear button.studio-button--primary').click();
  await page.waitForFunction(()=>window.__studioUiState?.itemCount===1);
  const newGearCard=page.locator('.studio-inventory-item').last();
  await newGearCard.waitFor();
  await newGearCard.click();
  await newGearCard.locator('.studio-inventory-item__actions button').click();
  assert.equal(await page.locator('.studio-scene-gear').count(),1);
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await page.waitForFunction(()=>window.__studioFixtureState?.().revision===2);
  await page.getByRole('button',{name:'Recharger le test',exact:true}).click();
  await page.locator('.studio-scene-gear').first().waitFor();

  const gear = page.locator('.studio-scene-gear');
  await gear.locator('img').evaluate(img => img.decode());
  const roomWidth = await page.locator('.studio-scene').evaluate(el => el.clientWidth);
  const gearWidth = (await gear.boundingBox()).width;
  assert.ok(Math.abs(gearWidth - roomWidth * 44.2 / 420) < 1);
  await desk.click({position:{x:4,y:4}});
  const initialDesk = await desk.boundingBox();
  await page.locator('.studio-selection-panel').getByLabel('Largeur (cm)',{exact:true}).fill('114');
  const resizedDesk = await desk.boundingBox();
  assert.ok(Math.abs(resizedDesk.height - initialDesk.height * 0.75) < 1);
  assert.ok(Math.abs((await gear.boundingBox()).width - gearWidth) < 1);

  await page.getByLabel('Modèle catalogue').selectOption('22222222-2222-4222-8222-222222222222');
  await page.locator('.studio-add-gear button.studio-button--primary').click();
  await page.waitForFunction(()=>window.__studioUiState?.itemCount===2);
  await page.getByText('Connexion micro XLR possible sans alimentation fantôme; gain et niveau restent à vérifier.',{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
  await page.waitForFunction(()=>window.__studioFixtureState?.().revision===3);

  await page.getByLabel('Modèle catalogue').selectOption('33333333-3333-4333-8333-333333333333');
  await page.getByLabel('Quantité').fill('2');
  const catalogueHandle = page.locator('.studio-catalogue-drag .studio-gear-grab');
  await catalogueHandle.scrollIntoViewIfNeeded();
  const catalogueBox = await catalogueHandle.boundingBox();
  await page.mouse.move(catalogueBox.x+catalogueBox.width/2,catalogueBox.y+catalogueBox.height/2);
  await page.mouse.down();
  await page.locator('.studio-gear-drag-preview').waitFor();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.equal(await page.locator('.studio-inventory-item').count(),2,'cancelled catalogue drag must not add gear');

  await page.mouse.down();
  const desktopScene = await page.locator('.studio-scene').boundingBox();
  await page.mouse.move(desktopScene.x+desktopScene.width*0.2,Math.max(10,desktopScene.y+desktopScene.height-35),{steps:8});
  await page.mouse.up();
  assert.equal(await page.locator('.studio-inventory-item').count(),3,'a catalogue drag adds one instance');
  assert.equal(await page.locator('.studio-scene-gear').count(),2,'catalogue drag places the new instance directly');

  const placedCutout=page.locator('.studio-scene-gear img[src$="scarlett-2i2-front.png"]');
  assert.deepEqual(await placedCutout.evaluate(async img=>{
    await img.decode();
    const canvas=document.createElement('canvas');
    canvas.width=img.naturalWidth;
    canvas.height=img.naturalHeight;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(img,0,0);
    return [ctx.getImageData(0,0,1,1).data[3],ctx.getImageData(canvas.width/2,canvas.height/2,1,1).data[3]];
  }),[0,255],'equipment corners must be transparent while the product remains opaque');

  const phone = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const touchPage = await phone.newPage();
  await touchPage.goto('http://127.0.0.1:4179/test/studio-harness.html');
  await touchPage.getByRole('button',{name:/Nouveau studio/}).first().click();
  await touchPage.getByRole('button',{name:'Créer',exact:true}).click();
  await touchPage.getByLabel('Modèle catalogue').selectOption('11111111-1111-4111-8111-111111111111');
  await touchPage.locator('.studio-add-gear button.studio-button--primary').click();
  const handle = touchPage.locator('.studio-inventory-item .studio-gear-grab');
  await handle.evaluate(el=>el.scrollIntoView({block:'center'}));
  const handleBox = await handle.boundingBox();
  const cdp = await phone.newCDPSession(touchPage);
  const touch = (type,x,y) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  await touch('touchStart',handleBox.x+handleBox.width/2,handleBox.y+handleBox.height/2);
  await touchPage.locator('.studio-gear-drag-preview').waitFor();
  await touch('touchMove',150,20);
  await touchPage.waitForFunction(()=>{
    const rect=document.querySelector('.studio-scene').getBoundingClientRect();
    return rect.top>80 && rect.bottom<720;
  });
  const phoneScene = await touchPage.locator('.studio-scene').boundingBox();
  await touch('touchMove',phoneScene.x+phoneScene.width*0.6,phoneScene.y+phoneScene.height*0.5);
  await touch('touchEnd');
  await touchPage.locator('.studio-scene-gear').waitFor();
  assert.equal(await touchPage.locator('.studio-inventory-item').count(),1,'inventory drag must reuse the existing item');
  await phone.close();

  await page.setViewportSize({width:390,height:844});
  assert.ok(Math.abs(await physicalRatio()-420/260)<0.03,'mobile must preserve the physical room ratio');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'mobile layout overflow');
  assert.deepEqual(errors,[]);
  console.log('Mon Studio v2 browser harness passed: room dimensions, five styles, furniture drag, decor, zones, Core-contract save/reload, equipment placement, mouse and touch drag-and-drop, compatibility and responsive layout');
}finally{
  await browser?.close();
  server.kill();
}
