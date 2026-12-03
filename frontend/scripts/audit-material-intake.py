"""Read-only research for new catalogue items. No runtime files or approval flags changed."""
import concurrent.futures, json, pathlib, re
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup
import importlib.util

ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('direct_audit',ROOT/'scripts/audit-material-sources.py')
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
entries=json.loads((ROOT/'material-intake-40.json').read_text())['entries']
HEADERS={'User-Agent':'JenLowTools editorial catalogue audit/1.0','Accept-Language':'fr-FR,fr;q=0.9,en;q=0.8'}
def manufacturer(row):
    url=row['manufacturerUrl']; result={'url':url,'images':[]}
    try:
        r=requests.get(url,headers=HEADERS,timeout=15)
        result.update(http=r.status_code,finalUrl=r.url)
        r.raise_for_status()
        soup=BeautifulSoup(r.content,'html.parser')
        result['heading']=' '.join(soup.h1.stripped_strings) if soup.h1 else ''
        result['title']=soup.title.get_text(strip=True) if soup.title else ''
        candidates=[]
        for tag in soup.select('meta[property="og:image"],meta[name="twitter:image"]'):
            if tag.get('content'):candidates.append({'url':urljoin(r.url,tag['content']),'origin':'page metadata'})
        for tag in soup.select('script[type="application/ld+json"]'):
            try: data=json.loads(tag.string or tag.get_text())
            except (TypeError,ValueError):continue
            for p in mod.nodes(data):
                imgs=p.get('image',[])
                if isinstance(imgs,(str,dict)):imgs=[imgs]
                for im in imgs:
                    im=im.get('url') or im.get('contentUrl') if isinstance(im,dict) else im
                    if isinstance(im,str):candidates.append({'url':urljoin(r.url,im),'origin':'Product JSON-LD','productTitle':p.get('name')})
        tokens=[x for x in re.split(r'[^a-z0-9]+',row['model'].lower()) if len(x)>2]
        for tag in soup.select('img'):
            alt=tag.get('alt','')
            src=tag.get('data-src') or tag.get('src')
            if src and tokens and any(t in (alt+' '+src).lower() for t in tokens):
                candidates.append({'url':urljoin(r.url,src),'origin':'model-matching page image','alt':alt})
        seen=set()
        for c in candidates:
            if not c['url'].startswith('https://') or c['url'] in seen:continue
            seen.add(c['url'])
            result['images'].append(c)
            if len(result['images'])>=10:break
        for el in soup.select('script,style,noscript,nav,footer,header'):el.decompose()
        text=' '.join(soup.stripped_strings)
        result['technicalEvidence']=[text[max(0,m.start()-45):m.end()+95] for m in list(re.finditer(r'\d+\s*(?:kHz|Hz|dB|W|Ω|ohms?|bit|pistes|tracks|channels|canaux|inputs|outputs)|Thunderbolt|Dante|ADAT|USB|cardio[iï]d|MPE|Licence',text,re.I))[:24]]
    except Exception as e:result['error']=str(e)[:180]
    return result
def inspect(row):
    m=manufacturer(row)
    p=mod.audit((row['id'],{'url':row['merchantCandidate'],'amount':None}))
    return {'id':row['id'],'category':row['category'],'brand':row['brand'],'model':row['model'],'variant':row['variant'],'unit':row['unit'],'manufacturer':m,'merchant':p,'status':'manual_review_required'}
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        reports=list(pool.map(inspect,entries))
    pathlib.Path('material-intake-evidence.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2)+'\n')
    for row in reports:
        print('INTAKE_REVIEW '+json.dumps({'id':row['id'],'manufacturer':{k:v for k,v in row['manufacturer'].items() if k!='technicalEvidence'},'merchant':row['merchant']},ensure_ascii=False),flush=True)
    print('INTAKE_SUMMARY '+json.dumps({'products':len(reports),'manufacturer_http_200':sum(r['manufacturer'].get('http')==200 for r in reports),'image_candidate_pages':sum(bool(r['manufacturer']['images']) for r in reports),'merchant_http_200':sum(r['merchant'].get('http')==200 for r in reports),'publication_approved':0}),flush=True)
