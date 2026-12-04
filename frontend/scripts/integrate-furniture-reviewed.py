"""Integrate only explicitly selected and visually reviewed assets from the audit artifact."""
import json, pathlib, shutil, importlib.util
ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('mi',ROOT/'scripts/material_images.py')
mi=importlib.util.module_from_spec(spec);spec.loader.exec_module(mi)
def read(p):return json.loads((ROOT/p).read_text())
def write(p,v):(ROOT/p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
seed=read('src/seed.json'); prices=read('src/material-prices.json'); reviews=read('material-image-review.json')
intake={r['id']:r for r in read('material-studio-furniture-intake.json')['entries']}
meta=read('material-furniture-editorial.json')
approval=read('material-furniture-approved.json')
approved=approval['approved']
registry_path=ROOT/'material-price-sources.json'
registry=read('material-price-sources.json') if registry_path.exists() else None
existing={p['id'] for p in seed['products']}
assert set(meta)==set(intake)=={a['id'] for a in approved}
category=read('material-studio-furniture-intake.json')['category']
assert not any(c['id']==category['id'] for c in seed['categories'])
seed['categories'].append(category)
for a in approved:
    id=a['id']; row=intake[id]
    if id in existing:raise ValueError('Existing catalogue product would be overwritten: '+id)
    ASSETS=ROOT/('merchant-review-furniture' if a['artifactGroup']=='direct' else 'merchant-review-furniture-gallery')
    src=ASSETS/(a['file']+'.png'); img=ASSETS/(a['file']+'.webp')
    if mi.sha(src)!=a['original_sha256'] or mi.sha(img)!=a['output_sha256']:raise ValueError('Image bytes not reviewed: '+id)
    mi.check_image(img)
    original=f'/assets/products/{id}.png'
    normalized=f'/assets/material-normalized/{id}.webp'
    shutil.copyfile(src,ROOT/'public'/original.lstrip('/'))
    shutil.copyfile(img,ROOT/'public'/normalized.lstrip('/'))
    editorial=dict(meta[id]); price=editorial.pop('price'); manufacturer=editorial.pop('manufacturerUrl')
    host=a['page'].split('/')[2]
    credit=row['brand']+' / '+('Woodbrass' if 'woodbrass' in host else 'Soundium' if 'soundium' in host else host)
    credit=a.get('credit',credit)
    unit='pair' if id=='pmc-result6' else row['unit']
    price.update(currency='EUR',market='FR',brand=row['brand'],model=row['model'],sourceUrl=price['url'],checkedAt='2026-12-04',unit=unit,delivery='digital' if unit=='license' else 'unknown')
    prices[id]=price
    if registry is not None:
        registry[id]=[{'url':price['url'],'seller':price['seller'],'title':price['offerTitle'],'unit':unit,'method':'review'}]
    source={'url':a['url'],'page':a['page']}
    seed['products'].append(dict(id=id,brand=row['brand'],model=row['model'],category=row['category'],**editorial,manufacturerUrl=manufacturer,sources=[{'label':'Fiche marchande — '+price['seller'],'url':price['url']},{'label':'Source du visuel','url':a['page']}],image=original,images=[original],imageCredit=credit,checkedAt='2026-12-04',imageSource=source,editorialRefs=[],materialImage=normalized,materialImageCredit=credit))
    if a.get('licenseUrl'):
        seed['products'][-1]['sources'].append({'label':'Licence déclarée du visuel (CC BY-SA 4.0, image normalisée)','url':a['licenseUrl']})
        source['license']=a['licenseUrl']
    reviews.append({'id':id,'source':src.name,'brand':row['brand'],'model':row['model'],'standard':'material-v1','review':'approved','reviewer':a['reviewer'],'approvalNote':'Exact model and clean view selected after visual inspection of normalized contact sheets. '+a['rightsNote'],'source_catalogue':source,'original_sha256':mi.sha(src),'source_sha256':mi.sha(src),'output_sha256':mi.sha(img),'technical_check':'passed','width':1200,'height':984})
write('src/seed.json',seed);write('src/material-prices.json',prices);write('material-image-review.json',reviews)
if registry is not None:write('material-price-sources.json',registry)
print('INTEGRATED '+json.dumps({'added':len(approved),'total':len(seed['products']),'remaining':len(set(intake)-{p['id'] for p in seed['products']})}))
