"""Private staging artifact; does not change seed, prices, approvals or production assets."""
import concurrent.futures, html, importlib.util, io, json, pathlib, re
import requests
from PIL import Image, ImageDraw, ImageOps

ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'intake-review-pack'
OUT.mkdir(exist_ok=True)
spec=importlib.util.spec_from_file_location('audit',ROOT/'scripts/audit-material-sources.py')
audit=importlib.util.module_from_spec(spec);spec.loader.exec_module(audit)
entries=json.loads((ROOT/'material-intake-40.json').read_text())['entries']
sources={x['id']:x for x in json.loads((ROOT/'material-intake-image-candidates.json').read_text())}
headers={'User-Agent':'JenLowTools editorial review/1.0','Accept-Language':'fr-FR,fr;q=0.9'}
def review(row):
    key=row['id']; source=sources[key]; url=source['imageCandidate']
    result={'id':key,'model':row['brand']+' '+row['model'],'imageCandidate':url,'visualApproval':'pending','rights':'unconfirmed'}
    if url:
        try:
            with requests.get(url,headers=headers,timeout=18,stream=True) as r:
                r.raise_for_status()
                data=bytearray()
                for chunk in r.iter_content(65536):
                    data.extend(chunk)
                    if len(data)>20_000_000:raise ValueError('Image too large')
            im=ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGBA')
            result['size']=list(im.size)
            result['alpha']=im.getchannel('A').getextrema()[0]<10
            im.thumbnail((1000,1000))
            im.save(OUT/(key+'.png'))
            result['photo']='downloaded_for_review'
        except Exception as exc:result['photo']='blocked';result['error']=str(exc)[:200]
    else:result['photo']='no_candidate'
    if row.get('indexedDirectObservation'):
        obs=row['indexedDirectObservation']
        result['priceRecheck']=audit.audit((key,{'url':obs['url'],'amount':obs['amount']}))
    return result
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:results=list(pool.map(review,entries))
for offset in range(0,len(results),12):
    subset=results[offset:offset+12]; sheet=Image.new('RGB',(1200,((len(subset)+3)//4)*260),'white'); draw=ImageDraw.Draw(sheet)
    for i,row in enumerate(subset):
        x=i%4*300;y=i//4*260
        f=OUT/(row['id']+'.png')
        draw.rectangle((x+8,y+8,x+292,y+215),fill='#eef1f2')
        if f.exists():
            im=Image.open(f).convert('RGBA');im.thumbnail((270,200))
            sheet.paste(im,(x+150-im.width//2,y+110-im.height//2),im)
        else:draw.text((x+20,y+100),'No candidate',fill='black')
        draw.text((x+8,y+220),row['id'][:45],fill='black')
        draw.text((x+8,y+236),row['photo'],fill='black')
    sheet.save(OUT/f'contact-{offset//12+1}.jpg',quality=85)
(OUT/'review.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
for row in results:
    print('REVIEW_RESULT '+json.dumps(row,ensure_ascii=False),flush=True)
print('REVIEW_SUMMARY '+json.dumps({'products':len(results),'downloaded':sum(x['photo']=='downloaded_for_review' for x in results),'with_alpha':sum(x.get('alpha',False) for x in results),'rechecked_prices':sum('priceRecheck' in x for x in results),'production_approved':0}),flush=True)
