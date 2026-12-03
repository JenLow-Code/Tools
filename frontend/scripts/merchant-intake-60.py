"""Audit exact product pages and collect product-page gallery images for the remaining 60 references."""
import json, pathlib, re, io, concurrent.futures, importlib.util, html
from urllib.parse import urljoin, urlsplit
import requests
from bs4 import BeautifulSoup
from PIL import Image, ImageOps, ImageDraw
import numpy as np
from scipy.ndimage import binary_propagation

ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'merchant-review-60'
OUT.mkdir(exist_ok=True)
spec=importlib.util.spec_from_file_location('mi',ROOT/'scripts/material_images.py')
mi=importlib.util.module_from_spec(spec);spec.loader.exec_module(mi)
rows=json.loads((ROOT/'material-intake-60.json').read_text())['entries']
headers={'User-Agent':'JenLowTools editorial review/1.0','Accept-Language':'fr-FR,fr;q=0.9,en;q=0.8'}

def products(obj):
    if isinstance(obj,list):
        for v in obj: yield from products(v)
    elif isinstance(obj,dict):
        t=obj.get('@type',[])
        if 'Product' in ([t] if isinstance(t,str) else t): yield obj
        for k in ['@graph','mainEntity','hasVariant']:
            if k in obj: yield from products(obj[k])

def get(url):
    r=requests.get(url,headers=headers,timeout=25)
    r.raise_for_status()
    if not r.url.startswith('https://'): raise ValueError('non-HTTPS final URL')
    return r

def image_urls(soup,base,software):
    structured=[]; gallery=[]; screenshots=[]
    def add(target,value):
        if isinstance(value,dict): value=value.get('url') or value.get('contentUrl')
        if not isinstance(value,str): return
        u=urljoin(base,html.unescape(value))
        if not u.startswith('https://') or u.startswith('data:'): return
        if u not in target: target.append(u)
    for tag in soup.select('script[type="application/ld+json"]'):
        try:
            for p in products(json.loads(tag.string or tag.get_text())):
                vals=p.get('image',[])
                for v in vals if isinstance(vals,list) else [vals]: add(structured,v)
        except Exception: pass
    for tag in soup.select('meta[property="og:image"],meta[name="twitter:image"]'):
        add(structured,tag.get('content'))
    for tag in soup.select('picture source,img'):
        alt=(tag.get('alt') or '').lower()
        src=(tag.get('src') or tag.get('data-src') or tag.get('data-lazy-src') or '')
        srcset=tag.get('srcset') or tag.get('data-srcset') or ''
        if not src and srcset:
            src=srcset.split(',')[-1].strip().split(' ')[0]
        if not src: continue
        low=(src+' '+alt).lower()
        if software and any(k in low for k in ['screenshot','screen-shot','screen_','gui','interface','plugin','plug-in','reason-14','fl-studio','bitwig','reaper','pro-q','soothe']):
            add(screenshots,src)
        elif not software and any(k in low for k in ['logo','icon','flag','avatar','payment','shipping']): continue
        else: add(gallery,src)
    ordered=(screenshots+gallery+structured) if software else (structured+gallery)
    out=[]
    for u in ordered:
        if u not in out: out.append(u)
    return out[:18]

def audit_page(url,row,kind):
    if not url: return {'kind':kind,'url':None,'ok':False,'error':'missing URL'}
    try:
        r=get(url); soup=BeautifulSoup(r.content,'html.parser')
        h=soup.h1.get_text(' ',strip=True) if soup.h1 else ''
        title=soup.title.get_text(' ',strip=True) if soup.title else ''
        text=soup.get_text(' ',strip=True)
        if not h and not title: raise ValueError('no page title')
        if urlsplit(r.url).hostname!=urlsplit(url).hostname and ('www.'+str(urlsplit(url).hostname))!=urlsplit(r.url).hostname:
            raise ValueError('redirect domain changed')
        price=row['price']
        expected=price.get('amount')
        currency=price.get('currency')
        amount_match=None
        if expected is not None:
            normalized=re.sub(r'[^0-9]','',str(expected))
            body_digits=re.sub(r'[^0-9]','',text)
            amount_match=normalized in body_digits if normalized else None
        # Structured offer data is a stronger price signal than generic page text.
        structured_price=[]
        for tag in soup.select('script[type="application/ld+json"]'):
            try:
                raw=json.loads(tag.string or tag.get_text())
                for p in products(raw):
                    offers=p.get('offers',[])
                    for offer in offers if isinstance(offers,list) else [offers]:
                        if isinstance(offer,dict) and offer.get('price') is not None:
                            structured_price.append({'price':str(offer.get('price')),'currency':offer.get('priceCurrency'),'availability':offer.get('availability')})
            except Exception: pass
        pack=[]
        for pattern in ['Conditionnement (UVC)','Quantité livrée','Contenu de la livraison','Scope of delivery','Package contents']:
            at=text.lower().find(pattern.lower())
            if at>=0: pack.append(text[at:at+220])
        imgs=image_urls(soup,r.url,row['category']=='logiciels') if kind=='image' else []
        return {'kind':kind,'url':url,'finalUrl':r.url,'ok':True,'httpStatus':r.status_code,'h1':h,'title':title,
                'expectedModel':row['model'],'expectedPrice':expected,'currency':currency,'priceTextMatch':amount_match,
                'structuredOffers':structured_price[:4],'packagingText':pack[:4],'imageCandidates':imgs,
                'textExcerpt':text[:1400]}
    except Exception as e:
        return {'kind':kind,'url':url,'ok':False,'error':str(e)[:260]}

def normalize(im,software):
    im=ImageOps.exif_transpose(im).convert('RGBA')
    if im.width<250 or im.height<100: raise ValueError('low resolution')
    if software: return mi.normalize(im)
    a=np.asarray(im).copy()
    if not (a[:,:,3]<10).any():
        rgb=a[:,:,:3].astype(int)
        bg=(rgb.min(axis=2)>=242)&((rgb.max(axis=2)-rgb.min(axis=2))<=14)
        seed=np.zeros(bg.shape,dtype=bool); seed[0,:]=bg[0,:];seed[-1,:]=bg[-1,:];seed[:,0]=bg[:,0];seed[:,-1]=bg[:,-1]
        outside=binary_propagation(seed,mask=bg)
        if outside.mean()<.015: raise ValueError('background is not clean white; manual review required')
        a[:,:,3][outside]=0; im=Image.fromarray(a)
    return mi.normalize(im)

def inspect(row):
    id=row['id']; software=row['category']=='logiciels'
    r={'id':id,'model':row['brand']+' '+row['model'],'pageAudits':[],'assets':[],'errors':[]}
    page=row.get('imagePage') or row.get('merchantUrl') or row.get('manufacturerUrl')
    kind=row.get('imageKind','merchant')
    # Audit both the seller page and the manufacturer page; only the declared image page supplies gallery images.
    urls=[]
    if row.get('merchantUrl'): urls.append(('seller',row['merchantUrl']))
    if row.get('manufacturerUrl') and row['manufacturerUrl'] not in [u for _,u in urls]: urls.append(('manufacturer',row['manufacturerUrl']))
    for k,u in urls:
        a=audit_page(u,row,k); r['pageAudits'].append(a)
    image_audit=audit_page(page,row,'image')
    r['imagePageAudit']={k:v for k,v in image_audit.items() if k!='imageCandidates'}
    candidates=image_audit.get('imageCandidates',[])
    if not image_audit.get('ok'): r['errors'].append('image page: '+image_audit.get('error','unknown error'))
    for i,u in enumerate(candidates[:8]):
        try:
            response=get(u)
            if len(response.content)>20_000_000: raise ValueError('image oversize')
            im=Image.open(io.BytesIO(response.content))
            n=normalize(im,software)
            base=f'{id}-{i}'
            ImageOps.exif_transpose(im).convert('RGBA').save(OUT/(base+'.png'))
            dest=OUT/(base+'.webp'); n.save(dest,format='WEBP',lossless=True,method=4); mi.check_image(dest)
            r['assets'].append({'file':base,'url':response.url,'page':page,'pageTitle':image_audit.get('h1') or image_audit.get('title'),'kind':kind,
                'original_sha256':mi.sha(OUT/(base+'.png')),'output_sha256':mi.sha(dest),'width':n.width,'height':n.height})
        except Exception as e: r['errors'].append(f'image {i}: {str(e)[:160]}')
        if len(r['assets'])>=3: break
    return r

with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    results=list(pool.map(inspect,rows))
for offset in range(0,len(results),12):
    group=results[offset:offset+12]
    sheet=Image.new('RGB',(960,len(group)*164),'white'); draw=ImageDraw.Draw(sheet)
    for i,r in enumerate(group):
        y=i*164; draw.text((8,y+5),r['id']+' | '+r['model'][:70],fill='black')
        for j,a in enumerate(r['assets']):
            x=j*320; im=Image.open(OUT/(a['file']+'.webp')).convert('RGBA'); im.thumbnail((304,128))
            draw.rectangle((x+5,y+22,x+315,y+151),fill='#eef1f2')
            sheet.paste(im,(x+160-im.width//2,y+24+(128-im.height)//2),im)
            draw.text((x+8,y+143),str(j)+' '+a['kind'],fill='black')
        if not r['assets']: draw.text((8,y+70),'NO IMAGE ASSET — '+('; '.join(r['errors'])[:100]),fill='red')
    sheet.save(OUT/f'sheet-{offset//12+1}.jpg',quality=90)
(OUT/'manifest.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
for r in results:
    print('MATERIAL60_REVIEW '+json.dumps({'id':r['id'],'assets':len(r['assets']),'pages':r['pageAudits'],'errors':r['errors']},ensure_ascii=False),flush=True)
print('MATERIAL60_SUMMARY '+json.dumps({'products':len(results),'with_assets':sum(bool(r['assets']) for r in results),'assets':sum(len(r['assets']) for r in results),'without_assets':[r['id'] for r in results if not r['assets']]}))
