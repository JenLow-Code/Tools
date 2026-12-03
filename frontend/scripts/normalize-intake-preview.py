"""Private normalization only: does not approve publication or alter runtime files."""
import importlib.util, json, pathlib, hashlib
from PIL import Image, ImageDraw, ImageOps
ROOT=pathlib.Path(__file__).resolve().parents[1]
P=ROOT/'intake-review-pack'
O=P/'normalized'
O.mkdir(exist_ok=True)
spec=importlib.util.spec_from_file_location('material_images',ROOT/'scripts/material_images.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
records=json.loads((P/'review.json').read_text())
session=None
for r in records:
    f=P/(r['id']+'.png')
    r['normalization']='no_source'
    if not f.exists():continue
    try:
        im=Image.open(f).convert('RGBA')
        if not r.get('alpha'):
            from rembg import remove,new_session
            if session is None:session=new_session('isnet-general-use')
            mask=remove(im.convert('RGB'),session=session,only_mask=True).convert('L')
            im.putalpha(mask)
        dest=O/(r['id']+'.webp')
        m.normalize(im).save(dest,format='WEBP',lossless=True,method=4)
        m.check_image(dest)
        r['normalization']='technical_pass_visual_and_rights_pending'
        r['sha256']=hashlib.sha256(dest.read_bytes()).hexdigest()
    except Exception as e:
        r['normalization']='blocked'
        r['normalizationError']=str(e)[:200]
    print('NORMALIZED '+json.dumps({'id':r['id'],'status':r['normalization'],'error':r.get('normalizationError')}),flush=True)
for offset in range(0,len(records),12):
    subset=records[offset:offset+12]
    sheet=Image.new('RGB',(1200,((len(subset)+3)//4)*260),'white');draw=ImageDraw.Draw(sheet)
    for i,r in enumerate(subset):
        x=i%4*300;y=i//4*260
        f=O/(r['id']+'.webp')
        draw.rectangle((x+8,y+8,x+292,y+215),fill='#eef1f2')
        if f.exists():
            im=Image.open(f).convert('RGBA');im.thumbnail((270,200))
            sheet.paste(im,(x+150-im.width//2,y+110-im.height//2),im)
        else:draw.text((x+20,y+100),'No normalized image',fill='black')
        draw.text((x+8,y+220),r['id'][:45],fill='black')
        draw.text((x+8,y+236),r['normalization'][:43],fill='black')
    sheet.save(P/f'normalized-contact-{offset//12+1}.jpg',quality=85)
(P/'normalized-review.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
print('NORMALIZATION_SUMMARY '+json.dumps({'total':len(records),'technical_pass':sum(r['normalization'].startswith('technical_pass') for r in records),'production_approved':0}),flush=True)
