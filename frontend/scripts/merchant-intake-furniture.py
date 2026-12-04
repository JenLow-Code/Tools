"""Fetch exact product-page gallery assets, never search thumbnails. Private review."""
import json, pathlib, re, io, concurrent.futures, importlib.util, hashlib, html, time
from urllib.parse import urljoin,urlsplit
import requests
from bs4 import BeautifulSoup
from PIL import Image,ImageOps,ImageDraw
import numpy as np
from scipy.ndimage import binary_propagation
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'merchant-review-furniture'; OUT.mkdir(exist_ok=True)
spec=importlib.util.spec_from_file_location('mi',ROOT/'scripts/material_images.py')
mi=importlib.util.module_from_spec(spec);spec.loader.exec_module(mi)
rows=json.loads((ROOT/'material-studio-furniture-intake.json').read_text())['entries']
approved_ids={p['id'] for p in json.loads((ROOT/'src/seed.json').read_text())['products']}
rows=[r for r in rows if r['id'] not in approved_ids]
assert len(rows)==27
source_plan=json.loads((ROOT/'material-studio-furniture-sources.json').read_text())
headers={'User-Agent':'JenLowTools editorial review/1.0','Accept-Language':'fr-FR,fr;q=0.9'}
override={
'neumann-u87-ai':['https://www.sonovente.com/neumann-u-87-ai-p9274.html','https://www.thomann.fr/neumann_u87_ai.htm'],
'steinberg-cubase-pro15':['https://www.sonovente.com/steinberg-download-cubase-pro-15-licence-p115094.html'],
'ableton-push3-controller':['https://www.thomann.fr/ableton_push_3.htm','https://www.ableton.com/fr/push/'],
'apple-logic-pro':['https://apps.apple.com/fr/app/logic-pro/id634148309'],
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
    time.sleep(0.75)
    r=requests.get(url,headers=headers,timeout=18)
    r.raise_for_status()
    return r
def page_images(url,row):
    r=get(url); soup=BeautifulSoup(r.content,'html.parser'); h=soup.h1.get_text(' ',strip=True) if soup.h1 else ''
    title=soup.title.get_text(' ',strip=True) if soup.title else ''
    if urlsplit(r.url).hostname not in {urlsplit(url).hostname,'www.thomann.fr','www.thomann.de'}:raise ValueError('redirect domain')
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
            if 'screenshot' in alt or 'capture' in alt or 'mzstatic.com' in str(tag) or any(t in (alt+' '+str(tag.get('src',''))).lower() for t in ('gui','arranger','interface','reaper','soothe3','playlist','producer','fl-studio','bitwig')):
                src=tag.get('src') or tag.get('srcset','').split(',')[-1].strip().split(' ')[0]
                if src:add(src)
    for tag in soup.select('meta[property="og:image"],meta[name="twitter:image"]'):add(tag.get('content'))
    # Only use gallery URLs on the exact direct product page; reject recommended products.
    for tag in soup.select('img'):
        alt=tag.get('alt','')
        if norm(row['brand']) in norm(alt) and norm(row['model']) in norm(alt):
            for attr in ('data-zoom-image','data-src','src'):
                add(tag.get(attr))
            for srcset in (tag.get('data-srcset',''),tag.get('srcset','')):
                if srcset:add(srcset.split(',')[-1].strip().split(' ')[0])
    for tag in soup.select('img'):
        alt=tag.get('alt','')
        if len(alt)>1 and (norm(row['model']) in norm(alt) or row['id']=='lynx-aurora-n-16' and 'aurora' in alt.lower() or row['id']=='apogee-symphony-i-o-mkii-2x6se' and 'symphony' in alt.lower()):
            add(tag.get('data-src') or tag.get('src'))
            srcset=tag.get('srcset','').split(',')[-1].strip().split(' ')[0]
            if srcset:add(srcset)
    return h or title,r.url,out[:18]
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

def load(name, file):
    s=importlib.util.spec_from_file_location(name,ROOT/'scripts'/file)
    m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
research=load('research','research-material-prices.py')
audit=load('audit','audit-material-sources.py')
def norm(v):
    return research.norm(str(v).replace('Ø','O').replace('ø','o').replace('+','plus'))
aliases={
 'solid-state-logic-the-bus-plus':['SSL THE BUS+','SSL Bus+'],
 'solid-state-logic-six':['SSL SiX'],
 'neumann-kh-310-ii':['Neumann KH 310 II'],
 'image-line-fl-studio-2026-producer-edition':['Image Line FL Studio Producer Edition'],
 'reason-studios-reason-14':['Reason 14'],
 'hedd-heddphone-d1':['HEDDphone D1'],
 'lake-people-g103-d-4':['Lake People G103-D-4','Lake People G103 D4'],
 'novation-49-sl-mkiii':['Novation 49 SL MK3','Novation 49SL MkIII'],
 'native-instruments-kontrol-s88-mk3':['Native Instruments Kontrol S88 MK3'],
 'rode-m5-matched-pair':['Rode M5 Matched Pair','Rode M5'],
 'lynx-aurora-n-16':['Lynx Aurora n 16'],
 'apogee-symphony-i-o-mkii-2x6se':['Apogee Symphony I/O MKII 2x6SE'],
 'prism-sound-dream-ada-128':['Prism Sound ADA-128'],
 'oeksound-soothe3':['oeksound soothe3'],
 'tascam-dr-40xp':['Tascam DR-40XP'],
 'elysia-channex-studio':['elysia channex studio']
}
official={
 'image-line-fl-studio-2026-producer-edition':['https://www.image-line.com/fl-studio/editions/producer-edition'],
 'cockos-reaper':['https://www.reaper.fm/purchase.php','https://www.reaper.fm/'],
 'neumann-kh-310-ii':['https://www.neumann.com/en/products/monitors/kh-310-ii'],
 'tascam-dr-40xp':['https://www.tascam.eu/fr/dr-40xp'],
 'apogee-symphony-i-o-mkii-2x6se':['https://knowledge.apogeedigital.com/how-do-i-get-a-symphony-i/o-mkii-dante-system-how-does-it-work']
}
def match(row,title):
    t=norm(title); m=norm(row['model'])
    reject={'universal-audio-volt-1':['gen2','176','bundle'],'warm-audio-wa-47':['wa47jr','wa47junior','wa47f'],'zoom-livetrak-l6':['l6max'],'novation-launchkey-mini-37-mk4':['mini25','white'],'nektar-impact-lx88-plus':['lx88mkii','lx88mk2'],'sound-devices-mixpre-10-ii':['bundle'],'solid-state-logic-six':['bigsix'],'ferrofish-pulse-16-dx':['pulse16mx']}
    if any(x in t for x in reject.get(row['id'],[])):return False
    if any(x in t for x in ('bstock','occasion','refurbished','crossgrade','upgrade','renewal','renouvellement','housse','flightcase','dustcover','cover','standalone','bundle','education','educational')):return False
    keys=[m]+[norm(q) for q in aliases.get(row['id'],[])]
    if row['id']=='cockos-reaper' and not ('cockos' in t or t=='reaper'):return False
    if row['id']=='apogee-symphony-i-o-mkii-2x6se':return 'symphony' in t and '2x6' in t and 'se' in t and ('chassis' in t or 'interface' in t)
    if row['id']=='lynx-aurora-n-16':return 'auroran16' in t
    if row['category']=='mobilier':
        brand=norm(row['brand'])
        if brand not in t:return False
        if row['id']=='wavebone-headquarter-wood':return 'headquarterwood' in t
        return m in t
    return any(k and k in t for k in keys)
def inspect(row):
    id=row['id'];r={'id':id,'model':row['brand']+' '+row['model'],'assets':[],'offers':[],'errors':[]}
    candidates=list(source_plan['direct'].get(id,[]))
    q=aliases.get(id,[r['model']])[0]
    for vendor,base in ([] if candidates else [('Soundium','https://soundium.fr'),('Woodbrass','https://woodbrass.com')]):
        try:
            candidates.extend(c for c in research.suggest(vendor,base,q) if match(row,c['title']))
        except Exception as e:r['errors'].append(vendor+': '+str(e)[:100])
    if not candidates:
        try:candidates.extend(c for c in research.thomann(q) if match(row,c['title']))
        except Exception as e:r['errors'].append('Thomann: '+str(e)[:100])
    seen=set();pages=[]
    for c in candidates:
        if c['url'] in seen:continue
        seen.add(c['url']);pages.append(c)
        if len(pages)>=3:break
    pool=list(source_plan.get('explicit',{}).get(id,[]))
    for c in pages:
        try:
            result=audit.audit((id,{'url':c['url'],'amount':None}))
            r['offers'].append({'seller':c['vendor'],'discoveryTitle':c['title'],'direct':result})
            if result.get('http')!=200 or not match(row,result.get('heading','')):continue
            title,final,imgs=page_images(c['url'],row)
            if not match(row,title):continue
            for u in imgs[:10]:pool.append((u,final,title,'merchant'))
        except Exception as e:r['errors'].append(str(e)[:150])
    for page in list(dict.fromkeys(source_plan['official'].get(id,[])+official.get(id,[]))):
        try:
            title,final,imgs=page_images(page,row)
            for u in imgs[:12]:pool.append((u,final,title,'manufacturer'))
        except Exception as e:r['errors'].append(str(e)[:150])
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
        except Exception as e:r['errors'].append(str(e)[:150])
        if len(r['assets'])>=2:break
    return r
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as p:result=list(p.map(inspect,rows))
for offset in range(0,len(result),6):
    group=result[offset:offset+6];sheet=Image.new('RGB',(1250,len(group)*156),'white');d=ImageDraw.Draw(sheet)
    for i,r in enumerate(group):
        y=i*156;d.text((8,y+5),r['id'],fill='black')
        for j,a in enumerate(r['assets']):
            x=j*250;im=Image.open(OUT/(a['file']+'.webp')).convert('RGBA');im.thumbnail((238,123))
            d.rectangle((x+5,y+22,x+245,y+150),fill='#eef1f2')
            sheet.paste(im,(x+125-im.width//2,y+24+(123-im.height)//2),im)
            d.text((x+8,y+137),str(j)+' '+a['kind'],fill='black')
    sheet.save(OUT/f'sheet-{offset//6+1}.jpg',quality=90)
(OUT/'manifest.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
for r in result:print('FURNITURE_REVIEW '+json.dumps(r,ensure_ascii=False),flush=True)
print('FURNITURE_SUMMARY '+json.dumps({'products':len(result),'with_assets':sum(bool(r['assets']) for r in result),'assets':sum(len(r['assets']) for r in result)}))
