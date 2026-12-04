"""Refresh pre-approved offers. Never publish search results or guessed variants."""
import concurrent.futures, datetime, json, pathlib, re, unicodedata, time
from urllib.parse import urlsplit
from decimal import Decimal, InvalidOperation
import importlib.util
_spec=importlib.util.spec_from_file_location('source_audit',pathlib.Path(__file__).with_name('audit-material-sources.py'))
_mod=importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)
audit=_mod.audit

ROOT=pathlib.Path(__file__).resolve().parents[1]
PRICE=ROOT/'src/material-prices.json'
SOURCES=ROOT/'material-price-sources.json'
def norm(value):
    return re.sub(r'[^a-z0-9+]+','',unicodedata.normalize('NFKD',str(value).lower()).encode('ascii','ignore').decode())
def canonical(url):
    u=urlsplit(url)
    return (u.scheme,u.hostname,u.path.rstrip('/').lower())
def amount(s):
    try:
        v=str(s).strip().replace(' ','').replace('\xa0','').replace('\u202f','')
        if ',' in v:v=v.replace('.','').replace(',','.')
        elif re.fullmatch(r'\d{1,3}(?:\.\d{3})+',v):v=v.replace('.','')
        d=Decimal(v)
        return d if d.is_finite() and 0<d<100000 else None
    except (InvalidOperation,ValueError,TypeError):return None
def visible_amounts(text):
    return {a for s in re.findall(r'(?<![\d.,])([\d][\d\s.,\u00a0\u202f]*?)\s*€|€\s*([\d][\d.,]*)',text) for a in [amount(s[0] or s[1])] if a is not None}
def parse(source, result):
    if result.get('http')!=200 or canonical(result.get('finalUrl',''))!=canonical(source['url']):return None
    if norm(result.get('heading',''))!=norm(source['title']):return None
    if re.search(r'\b(?:b.stock|occasion|refurbished|used|crossgrade|upgrade)\b',result['heading'],re.I):return None
    if source['method'] not in ('structured','thomann'):return None
    snippets=result.get('visibleEvidence',[])
    if source['method']=='thomann':
        matches=[]
        for t in snippets:
            for m in re.finditer(r'(?<![\d.,])([\d][\d.,\s\u00a0\u202f]*?)\s*€\s+Tous les prix TVA incl\.\s*\(TTC\)',t,re.I):
                v=amount(m.group(1))
                if v is not None:matches.append((v,'Disponible immédiatement' in t[m.end():]))
        if len({v for v,_ in matches})!=1:return None
        return float(matches[0][0]), 'available' if any(stock for _,stock in matches) else 'listed'
    candidates=[]
    for c in result.get('candidates',[]):
        if c.get('type')!='Offer' or c.get('currency')!='EUR' or not str(c.get('condition','')).endswith('/NewCondition'):continue
        if c.get('url') and canonical(c['url'])!=canonical(source['url']):continue
        # Match title to exact approved heading, including the + sign and generation.
        title=norm(c.get('title',''))
        if not title or not norm(source['title']).endswith(title):continue
        try:v=Decimal(str(c.get('price')))
        except InvalidOperation:continue
        if not v.is_finite() or not 0<v<100000:continue
        candidates.append((v,str(c.get('availability','')).endswith('/InStock')))
    if len({v for v,_ in candidates})!=1:return None
    v=candidates[0][0]
    if not any(v in visible_amounts(t) for t in snippets):return None
    # Require explicit tax-inclusive evidence, not merely a EUR currency marker.
    if not any(re.search(r'TTC|TVA|taxe incluse|taxes included|VAT incl',t,re.I) for t in snippets):return None
    stock=all(s for _,s in candidates)
    if any(re.search(r'sold out|épuisé|rupture de stock',t,re.I) for t in snippets):stock=False
    return float(v),'available' if stock else 'listed'
def select(offers):
    if not offers:return None
    return min(offers,key=lambda o:(o['status']!='available',o['amount'],o['url']))
def main():
    prices=json.loads(PRICE.read_text()); registry=json.loads(SOURCES.read_text())
    if set(prices)!=set(registry):raise ValueError('Registry must cover all catalogue records')
    tasks=[]
    for id,sources in registry.items():
        for src in sources:
            if src['unit']!=prices[id]['unit'] or urlsplit(src['url']).scheme!='https':raise ValueError(id)
            tasks.append((id,src))
    def check(task):
        id,src=task
        result=audit((id,{'url':src['url'],'amount':prices[id]['amount']}))
        parsed=parse(src,result)
        return id,src,result,parsed
    # Limit parallel requests; do not retry blocked or rate-limited pages.
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        results=list(pool.map(check,tasks))
    grouped={id:[] for id in prices}; report=[]
    for id,src,r,parsed in results:
        report.append({'id':id,'url':src['url'],'http':r.get('http'),'heading':r.get('heading'),'parsed':parsed,'error':r.get('error')})
        if parsed:
            value,status=parsed
            grouped[id].append({**src,'amount':value,'status':status})
    now=datetime.datetime.now(datetime.timezone.utc)
    checked=now.date().isoformat()
    for id,p in prices.items():
        offers=grouped[id]; best=select(offers)
        if not best or p['status']=='free':continue
        old=(p['amount'],p['status'],p['url'])
        new=(best['amount'],best['status'],best['url'])
        # An unreachable previously cheaper source must not be represented as checked.
        # Refresh using only successfully verified offers; never reuse its old price as a live offer.
        if old!=new or p['checkedAt']!=checked or p.get('verifiedOfferCount')!=len(offers):
            switched=p['url']!=best['url']
            p.update(amount=best['amount'],status=best['status'],url=best['url'],sourceUrl=best['url'],seller=best['seller'],offerTitle=best['title'],checkedAt=checked,observedAt=now.isoformat(),reviewMethod='direct_page_audit',verifiedOfferCount=len(offers),availableOfferCount=sum(o['status']=='available' for o in offers),evidence='Scheduled direct exact-product page check: EUR TTC, matching approved source and packaging; stock evaluated separately.')
            if switched:
                p['delivery']='unknown' if p['unit']!='license' else 'digital'
                p.pop('deliverySource',None)
    pathlib.Path('material-price-monitor-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print('MONITOR_SUMMARY '+json.dumps({'products':len(prices),'sources':len(tasks),'verified_products':sum(bool(v) for v in grouped.values()),'verified_offers':sum(map(len,grouped.values())),'multi_verified_products':sum(len(v)>1 for v in grouped.values())}),flush=True)
    # Avoid replacing the snapshot if the entire monitoring run is blocked.
    if not any(grouped.values()):raise RuntimeError('No verifiable offers; retain previous snapshot')
    PRICE.write_text(json.dumps(prices,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':main()
