"""Fetch exact product-page gallery assets, never search thumbnails. Private review."""
import json, pathlib, re, io, concurrent.futures, importlib.util, hashlib, html
from urllib.parse import urljoin,urlsplit
import requests
from bs4 import BeautifulSoup
from PIL import Image,ImageOps,ImageDraw
import numpy as np
from scipy.ndimage import binary_propagation
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'merchant-review-remaining'; OUT.mkdir(exist_ok=True)
spec=importlib.util.spec_from_file_location('mi',ROOT/'scripts/material_images.py')
mi=importlib.util.module_from_spec(spec);spec.loader.exec_module(mi)
all_rows=json.loads((ROOT/'material-intake-40.json').read_text())['entries']
ids={'neumann-tlm103','neumann-u87-ai','avid-pro-tools-studio','steinberg-cubase-pro15','ableton-push3-controller','ferrofish-pulse8-ae'}
rows=[r for r in all_rows if r['id'] in ids]
assert len(rows)==6
headers={'User-Agent':'JenLowTools editorial review/1.0','Accept-Language':'fr-FR,fr;q=0.9'}
override={
'neumann-tlm103':['https://www.thomann.fr/neumann_tlm_103.htm'],
'neumann-u87-ai':['https://www.thomann.fr/neumann_u87_ai.htm'],
'avid-pro-tools-studio':['https://woodbrass.com/products/avid-pro-tools-studio-perpetual-258919'],
'steinberg-cubase-pro15':['https://www.musicstore.com/fr_FR/EUR/Steinberg-Cubase-Pro-15-License-Code/art-PCM0018659-000'],
'ableton-push3-controller':['https://www.thomann.fr/ableton_push_3.htm'],
'ferrofish-pulse8-ae':['https://woodbrass.com/products/ferrofish-pulse8-ae-436918'],
}
extra_images={
'neumann-tlm103':['https://thumbs.static-thomann.de/thumb/padthumb600x600/pics/bdb/_12/127970/11380969_800.jpg'],
'neumann-u87-ai':['https://thumbs.static-thomann.de/thumb/padthumb600x600/pics/bdb/_10/105825/13804691_800.jpg'],
'ableton-push3-controller':['https://assets-sb.thomann.de/f/49568/2282x2282/ae8f3e3546/20250822134834_3_ableton-push_n.jpg/m/1600x0/filters%3Aquality%2890%29','https://assets-sb.thomann.de/f/49568/4213x4213/742cab0840/hauptbild_20250822134823_1_ableton-push_n.jpg/m/1600x0/filters%3Aquality%2890%29'],
'steinberg-cubase-pro15':['https://images.musicstore.de/images/0960/steinberg-cubase-pro-15-license-code_1_PCM0018659-000.jpg'],
'ferrofish-pulse8-ae':['https://woodbrass.com/cdn/shop/files/1e136e00a65cb34141c936ea9f3f2f1d28c74b49_FERROFISH_PULSE8.jpg?height=1200&pad_color=ffffff&v=1795932912&width=1200'],
}
def products(obj):
    if isinstance(obj,list):
        for v in obj:yield from products(v)
    elif isinstance(obj,dict):
        t=obj.get('@type',[])
        if 'Product' in ([t] if isinstance(t,str) else t):yield obj
        for k in ['@graph','mainEntity','hasVariant']:
            if k in obj:yield from products(obj[k])
def get(url):
    r=requests.get(url,headers=headers,timeout=18)
    r.raise_for_status()
    return r
def page_images(url,row):
    r=get(url); soup=BeautifulSoup(r.content,'html.parser'); h=soup.h1.get_text(' ',strip=True) if soup.h1 else ''
    title=soup.title.get_text(' ',strip=True) if soup.title else ''
    if urlsplit(r.url).hostname!=urlsplit(url).hostname and 'www.'+str(urlsplit(url).hostname)!=urlsplit(r.url).hostname:raise ValueError('redirect domain')
    if not h and not title:raise ValueError('no title')
    out=[]
    def add(v):
        if isinstance(v,dict):v=v.get('url') or v.get('contentUrl')
        if isinstance(v,str):
            u=urljoin(r.url,html.unescape(v))
            if u.startswith('https://') and u not in out:out.append(u)
    for tag in soup.select('script[type="application/ld+json"]'):
        try:
            for p in products(json.loads(tag.string or tag.get_text())):
                images=p.get('image',[])
                for v in images if isinstance(images,list) else [images]:add(v)
        except (ValueError,TypeError):pass
    if 'woodbrass.com' in url:
        try:
            j=get(url.split('?')[0].rstrip('/')+'.js').json()
            for v in j.get('images',[]):add(v)
        except Exception:pass
    if row['category']=='logiciels':
        for tag in soup.select('picture source, img'):
            alt=tag.get('alt','').lower()
            if 'screenshot' in alt or 'capture' in alt or 'mzstatic.com' in str(tag):
                src=tag.get('src') or tag.get('srcset','').split(',')[-1].strip().split(' ')[0]
                if src:add(src)
    for tag in soup.select('meta[property="og:image"],meta[name="twitter:image"]'):add(tag.get('content'))
    return h or title,r.url,out[:8]
def normalize(im,software):
    im=ImageOps.exif_transpose(im).convert('RGBA')
    if im.width<250 or im.height<100:raise ValueError('low resolution')
    if software:return mi.normalize(im)
    a=np.asarray(im).copy()
    if not (a[:,:,3]<10).any():
        # Remove only light neutral background connected to the outside, never light interior pixels.
        rgb=a[:,:,:3].astype(int)
        bg=(rgb.min(axis=2)>=242)&((rgb.max(axis=2)-rgb.min(axis=2))<=12)
        seed=np.zeros(bg.shape,dtype=bool);seed[0,:]=bg[0,:];seed[-1,:]=bg[-1,:];seed[:,0]=bg[:,0];seed[:,-1]=bg[:,-1]
        outside=binary_propagation(seed,mask=bg)
        if outside.mean()<.015:raise ValueError('non-white background requires manual mask')
        a[:,:,3][outside]=0;im=Image.fromarray(a)
    return mi.normalize(im)
def inspect(row):
    id=row['id']; r={'id':id,'model':row['brand']+' '+row['model'],'assets':[],'errors':[]}
    candidates=override.get(id,[])[:]
    for o in row.get('directObservations',[]):
        if o['url'] not in candidates:candidates.append(o['url'])
    # This batch intentionally uses merchant product pages only; no manufacturer-image fallback.
    pool=[(u,override[id][0],r['model'],'merchant') for u in extra_images.get(id,[])]
    for page in list(dict.fromkeys(candidates))[:3]:
        try:
            title,final,imgs=page_images(page,row)
            for u in imgs[:5]:pool.append((u,final,title,'merchant'))
        except Exception as e:r['errors'].append(str(e)[:160])
        if len(pool)>=5:break
    seen=set()
    for u,page,title,kind in pool:
        if u in seen:continue
        seen.add(u)
        try:
            response=get(u)
            if len(response.content)>20_000_000:raise ValueError('oversize')
            im=Image.open(io.BytesIO(response.content))
            n=normalize(im,row['category']=='logiciels')
            i=len(r['assets']);base=f'{id}-{i}'
            ImageOps.exif_transpose(im).convert('RGBA').save(OUT/(base+'.png'))
            dest=OUT/(base+'.webp');n.save(dest,format='WEBP',lossless=True,method=4);mi.check_image(dest)
            r['assets'].append({'file':base,'url':response.url,'page':page,'pageTitle':title,'kind':kind,'original_sha256':mi.sha(OUT/(base+'.png')),'output_sha256':mi.sha(dest)})
        except Exception as e:r['errors'].append(str(e)[:160])
        if len(r['assets'])>=3:break
    return r
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as p:result=list(p.map(inspect,rows))
for offset in range(0,len(result),8):
    group=result[offset:offset+8];sheet=Image.new('RGB',(960,len(group)*156),'white');d=ImageDraw.Draw(sheet)
    for i,r in enumerate(group):
        y=i*156;d.text((8,y+5),r['id'],fill='black')
        for j,a in enumerate(r['assets']):
            x=j*320;im=Image.open(OUT/(a['file']+'.webp')).convert('RGBA');im.thumbnail((304,123))
            d.rectangle((x+5,y+22,x+315,y+150),fill='#eef1f2')
            sheet.paste(im,(x+160-im.width//2,y+24+(123-im.height)//2),im)
            d.text((x+8,y+137),str(j)+' '+a['kind'],fill='black')
    sheet.save(OUT/f'sheet-{offset//8+1}.jpg',quality=90)
(OUT/'manifest.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
for r in result:print('MERCHANT_REVIEW '+json.dumps(r,ensure_ascii=False),flush=True)
print('MERCHANT_SUMMARY '+json.dumps({'products':len(result),'with_assets':sum(bool(r['assets']) for r in result),'assets':sum(len(r['assets']) for r in result)}))
