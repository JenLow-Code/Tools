"""Read-only direct source audit. Candidates are not published automatically."""
import concurrent.futures, json, re, pathlib, unicodedata, sys
from urllib.parse import urlsplit
from decimal import Decimal, InvalidOperation
import requests
from bs4 import BeautifulSoup

ROOT=pathlib.Path(__file__).resolve().parents[1]
rows=json.loads((ROOT/'src/material-prices.json').read_text())
def norm(s):
    return re.sub(r'[^a-z0-9]+','',unicodedata.normalize('NFKD',str(s).lower()).encode('ascii','ignore').decode())
def nodes(obj):
    if isinstance(obj,list):
        for v in obj: yield from nodes(v)
    elif isinstance(obj,dict):
        types=obj.get('@type',[])
        if 'Product' in ([types] if isinstance(types,str) else types): yield obj
        for k in ('@graph','mainEntity','hasVariant'):
            if k in obj: yield from nodes(obj[k])
def audit(item):
    id,record=item
    url=record['url']
    result={'id':id,'previous':record['amount'],'url':url,'candidates':[]}
    try:
        res=requests.get(url,headers={'User-Agent':'JenLowTools source audit/1.0','Accept-Language':'fr-FR,fr;q=0.9'},timeout=12)
        result.update(http=res.status_code,finalUrl=res.url)
        res.raise_for_status()
        soup=BeautifulSoup(res.text,'html.parser')
        result['heading']=' '.join(soup.h1.stripped_strings) if soup.h1 else ''
        for script in soup.select('script[type="application/ld+json"]'):
            try: obj=json.loads(script.string or script.get_text())
            except (TypeError,ValueError): continue
            for p in nodes(obj):
                offers=p.get('offers',[])
                if isinstance(offers,dict): offers=[offers]
                for offer in offers:
                    if not isinstance(offer,dict):continue
                    result['candidates'].append({'title':p.get('name'),'brand':p.get('brand'),'price':offer.get('price'),'currency':offer.get('priceCurrency'),'type':offer.get('@type'),'condition':offer.get('itemCondition'),'availability':offer.get('availability'),'url':offer.get('url'),'sku':p.get('sku'),'description':str(p.get('description',''))[:250]})
        result['candidates']=result['candidates'][:12]
        # Record explicit visible price/stock text for manual review; never infer a price from the lowest number on a page.
        for node in soup.select('script,style,noscript,header,footer,nav'):node.decompose()
        text=' '.join(soup.stripped_strings)
        result['visibleEvidence']=[text[max(0,m.start()-40):m.end()+65] for m in list(re.finditer(r'\d[\d\s.,\u00a0\u202f]*\s*€|€\s*\d[\d.,]*|(?:TTC|TVA incl|Disponible immédiatement|En stock)',text,re.I))[:12]]
    except Exception as e:result['error']=str(e)[:200]
    return result
if __name__=='__main__':
    targets=rows
    if '--alternatives' in sys.argv:
        alternatives={
            'arturia-keylab-88-mkii':'https://www.stars-music.fr/arturia-keylab-88-mkii_159655.html',
            'softube-console-1-compact':'https://www.thomann.fr/softube_console_1_compact.htm?type=manufacturer',
            'izotope-photon':'https://www.sonovente.com/izotope-photon-p129645.html',
            'jbl-305p-mkii':'https://woodbrass.com/products/jbl-305p-mkii-264652',
            'rme-adi-2-4-pro-se':'https://musicdelivery.net/fr/products/rme-adi-24-pro-se',
            'nugen-vislm-3':'https://nugenaudio.com/vislm/'
        }
        targets={id:{**rows[id],'url':url} for id,url in alternatives.items() if id in rows}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        results=list(pool.map(audit,targets.items()))
    pathlib.Path('material-source-audit.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
    for row in results:print('SOURCE_AUDIT '+json.dumps(row,ensure_ascii=False),flush=True)
