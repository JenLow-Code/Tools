import json, re, time, unicodedata, pathlib, concurrent.futures
from urllib.parse import urljoin, urlparse
from decimal import Decimal, InvalidOperation
import requests
from bs4 import BeautifulSoup
ROOT=pathlib.Path(__file__).resolve().parents[1]
products=json.loads((ROOT/'src/seed.json').read_text())['products']
headers={'User-Agent':'JenLowTools price research/1.0 (public product pages; contact via jenlow.net)','Accept-Language':'fr-FR,fr;q=0.9'}
stores={'Woodbrass':'https://woodbrass.com','Soundium':'https://soundium.fr','Thomann':'https://www.thomann.fr'}
aliases={'focusrite-scarlett-2i2-4th':'Focusrite Scarlett 2i2 4th Gen','focusrite-scarlett-18i20-4th':'Focusrite Scarlett 18i20 4th Gen','ssl-2-plus-mkii':'SSL 2+ MKII','ssl-12':'SSL 12','ssl-b-dyn-500':'SSL B-DYN','ssl-umd192':'SSL UMD192','psi-a14-m':'PSI Audio A14-M','kali-lp6-v2':'Kali Audio LP-6 V2','kali-in8-v2':'Kali Audio IN-8 V2','ik-iloud-micro-pro':'IK Multimedia iLoud Micro Monitor Pro','rode-nt1-signature':'Rode NT1 Signature','arturia-keylab-88-mkii':'Arturia KeyLab 88 MKII','genelec-unio-prm':'Genelec UNIO PRM','focusrite-klevgrand-altitude-harmony':'Klevgrand Altitude Harmony','izotope-rx-11-standard':'iZotope RX 11 Standard','softube-console-1-compact':'Softube Console 1 Compact'}
official={'hedd-type-40-main':[('HEDD Audio','https://hedd.audio/products/type-40-main')],'hedd-type-40-xtd':[('HEDD Audio','https://hedd.audio/products/type-40-xtd')],'adam-a-series-satellite-bundle':[('ADAM Audio','https://eu.adam-audio.com/products/a-series-satellite-bundle')],'adam-a-series-complete-bundle':[('ADAM Audio','https://eu.adam-audio.com/products/a-series-complete-bundle')],'adam-a-series-professional-bundle':[('ADAM Audio','https://eu.adam-audio.com/products/a-series-professional-bundle')],'placid-audio-carbonphone-ru-80':[('Arda Suppliers','https://ardasuppliers.com/products/placid-audio-carbonphone-ru-80')],'pulsar-audio-digitape':[('Pulsar Audio','https://pulsar.audio/digitape/')],'kazrog-vac-rac-tsl':[('Kazrog','https://kazrog.com/products/vac-rac-tsl')],'nugen-vislm-3':[('NUGEN Audio','https://nugenaudio.com/vislm/')],'izotope-photon':[('iZotope','https://www.izotope.com/products/photon/')],'genelec-unio-prm':[('SonoVente','https://www.sonovente.com/genelec-unio-prm-p108161.html'),('Thomann','https://www.thomann.fr/genelec_unio_prm.htm')],'focusrite-scarlett-2i2-4th':[('Woodbrass','https://woodbrass.com/products/focusrite-scarlett-2i2-4th-gen-380550')],'audient-id4-mkii':[('Thomann','https://www.thomann.fr/audient_id4_mkii.htm'),('Soundium','https://soundium.fr/products/audient-id4-mk2')],'rme-babyface-pro-fs':[('Thomann','https://www.thomann.fr/rme_babyface_pro_fs.htm')],'rme-fireface-ucx-ii':[('Thomann','https://www.thomann.fr/rme_fireface_ucx_ii.htm')]}
def norm(s):
    return re.sub('[^a-z0-9]+','',unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode())
def get(url,params=None):
    r=requests.get(url,params=params,headers=headers,timeout=15)
    r.raise_for_status()
    return r
def money(x):
    try:
        n=Decimal(str(x).replace(',','.'))
        return float(n) if 0<n<100000 else None
    except (InvalidOperation,ValueError,TypeError):return None
def jsonld_nodes(obj):
    if isinstance(obj,list):
        for v in obj:yield from jsonld_nodes(v)
    elif isinstance(obj,dict):
        if 'Product' in ([obj.get('@type')] if isinstance(obj.get('@type'),str) else obj.get('@type',[])):yield obj
        for k in ('@graph','mainEntity'):
            if k in obj:yield from jsonld_nodes(obj[k])
def fetch_product(vendor,url):
    r=get(url);soup=BeautifulSoup(r.text,'html.parser')
    results=[]
    for node in soup.select('script[type="application/ld+json"]'):
        try: obj=json.loads(node.string or node.get_text())
        except:continue
        for product in jsonld_nodes(obj):
            offers=product.get('offers',[])
            if isinstance(offers,dict):offers=[offers]
            for offer in offers:
                if not isinstance(offer,dict) or offer.get('priceCurrency')!='EUR':continue
                price=money(offer.get('price'))
                if not price:continue
                results.append({'vendor':vendor,'title':product.get('name',''),'price':price,'url':r.url.split('?')[0],'availability':str(offer.get('availability','')).split('/')[-1],'condition':str(offer.get('itemCondition','')).split('/')[-1],'method':'product JSON-LD EUR'})
    return results
def suggest(vendor,base,query):
    r=get(base+'/search/suggest.json',{'q':query,'resources[type]':'product','resources[limit]':'6','resources[options][unavailable_products]':'hide'})
    obj=r.json()['resources']['results']['products']
    return [{'vendor':vendor,'title':p.get('title',''),'url':urljoin(base,p.get('url','')).split('?')[0],'price':money(p.get('price')),'availability':'InStock' if p.get('available') else 'Unknown','method':'storefront search candidate'} for p in obj if p.get('url')]
def thomann(query):
    r=get(stores['Thomann']+'/search_dir.html',{'sw':query})
    soup=BeautifulSoup(r.text,'html.parser')
    out=[]
    for a in soup.select('a[href]'):
        href=a.get('href','')
        url=urljoin(stores['Thomann'],href).split('?')[0]
        if urlparse(url).netloc!='www.thomann.fr' or not re.search(r'/[a-z0-9_]+\.htm$',url):continue
        name=' '.join(a.get_text(' ',strip=True).split())
        if not name or len(name)>200 or not any(c.isdigit() for c in name):continue
        if url not in [x['url'] for x in out]:out.append({'vendor':'Thomann','title':name,'url':url})
    return out[:8]
def collect(p):
    q=aliases.get(p['id'],p['brand']+' '+p['model'])
    out=[];errors=[]
    if p['id'] in ('focusrite-control-2','adam-control'):return {'id':p['id'],'candidates':[],'errors':[]}
    for vendor,base in list(stores.items())[:2]:
        try:out+=suggest(vendor,base,q)
        except Exception as e:errors.append(vendor+': '+str(e)[:120])
        time.sleep(.15)
    try:
        for c in thomann(q):
            # Discovery only; avoid requesting accessories unrelated to the model.
            if not norm(p['model']).replace('2ndwave','v2')[:5] in norm(c['title']) and not norm(q.split()[-1]) in norm(c['title']):continue
            try:out+=fetch_product(c['vendor'],c['url'])
            except Exception as e:errors.append('Thomann page: '+str(e)[:100])
            time.sleep(.2)
    except Exception as e:errors.append('Thomann: '+str(e)[:120])
    for vendor,url in official.get(p['id'],[]):
        try:out+=fetch_product(vendor,url)
        except Exception as e:errors.append(vendor+': '+str(e)[:120])
    # Do not automatically publish any of these candidates. Title, quantity,
    # currency, exact model, stock and shipping eligibility require review.
    return {'id':p['id'],'candidates':out,'errors':errors}
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        rows=list(pool.map(collect,products))
    pathlib.Path('price-candidates.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
    for r in rows:print('PRICE_CANDIDATE '+json.dumps(r,ensure_ascii=False),flush=True)
