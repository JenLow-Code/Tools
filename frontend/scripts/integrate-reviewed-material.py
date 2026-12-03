"""Integrate only explicitly selected and visually reviewed assets from the audit artifact."""
import json, pathlib, shutil, importlib.util
ROOT=pathlib.Path(__file__).resolve().parents[1]
ASSETS=ROOT/'merchant-review'
spec=importlib.util.spec_from_file_location('mi',ROOT/'scripts/material_images.py')
mi=importlib.util.module_from_spec(spec);spec.loader.exec_module(mi)
def read(p):return json.loads((ROOT/p).read_text())
def write(p,v):(ROOT/p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
seed=read('src/seed.json'); prices=read('src/material-prices.json'); reviews=read('material-image-review.json')
intake={r['id']:r for r in read('material-intake-40.json')['entries']}
meta=read('material-merchant-editorial.json')
approval=read('material-merchant-approval.json')
approved=approval['approved']
registry_path=ROOT/'material-price-sources.json'
registry=read('material-price-sources.json') if registry_path.exists() else None
existing={p['id'] for p in seed['products']}
assert set(meta)=={a['id'] for a in approved}
for a in approved:
    id=a['id']; row=intake[id]
    if id in existing:raise ValueError('Existing catalogue product would be overwritten: '+id)
    src=ASSETS/(a['file']+'.png'); img=ASSETS/(a['file']+'.webp')
    if mi.sha(src)!=a['original_sha256'] or mi.sha(img)!=a['output_sha256']:raise ValueError('Image bytes not reviewed: '+id)
    mi.check_image(img)
    original=f'/assets/products/{id}.png'
    normalized=f'/assets/material-normalized/{id}.webp'
    shutil.copyfile(src,ROOT/'public'/original.lstrip('/'))
    shutil.copyfile(img,ROOT/'public'/normalized.lstrip('/'))
    imageCredit=row['brand']+(' / '+('Woodbrass' if 'woodbrass.com' in a['page'] else 'Milk Audio Store' if 'milkaudiostore' in a['page'] else 'Apple App Store' if 'apps.apple.com' in a['page'] else 'WRD Tunes' if 'wrdtunes' in a['page'] else 'revendeur') if a['kind']=='merchant' else '')
    o=row.get('directObservation')
    if id=='apple-logic-pro':
        o={'amount':229.99,'seller':'Apple App Store France','url':'https://apps.apple.com/fr/app/logic-pro/id634148309','availability':'listed','verification':'Official Apple France and exact Mac App Store indexed product page display 229.99 EUR; direct stock not applicable.','indexed':True}
    if o:
        status='listed' if o.get('availability')!='available' or id in ('lynx-hilo2','yamaha-dm3') else 'available'
        price={'amount':o['amount'],'seller':o['seller'],'url':o['url'],'status':status,'reviewMethod':'direct_page_indexed' if o.get('indexed') else 'direct_page_audit','evidence':o.get('verification','Direct exact-product page price observation, 2026-12-03')}
    else:
        o=row.get('indexedDirectObservation')
        price={'amount':None,'seller':o['seller'],'url':o['url'],'status':'unverified','reviewMethod':'unconfirmed','evidence':'Price displayed but French TTC and availability not independently confirmed.'}
    price.update(currency='EUR',market='FR',brand=row['brand'],model=row['model'],sourceUrl=price['url'],checkedAt='2026-12-03',unit=row['unit'],delivery='digital' if row['category']=='logiciels' else 'unknown',offerTitle=a['pageTitle'])
    prices[id]=price
    if registry is not None:
        registry[id]=[{'url':price['url'],'seller':price['seller'],'title':a['pageTitle'],'unit':row['unit'],'method':'review'}]
    source={'url':a['url'],'page':a['page']}
    seed['products'].append(dict(id=id,brand=row['brand'],model=row['model'],category=row['category'],**meta[id],manufacturerUrl=row['manufacturerUrl'],sources=[{'label':row['brand']+' — fiche fabricant','url':row['manufacturerUrl']},{'label':'Fiche marchande — '+price['seller'],'url':price['url']},{'label':'Source du visuel','url':a['page']}],image=original,images=[original],imageCredit=imageCredit,checkedAt='2026-12-03',imageSource=source,editorialRefs=[],materialImage=normalized,materialImageCredit=imageCredit))
    reviews.append({'id':id,'source':src.name,'brand':row['brand'],'model':row['model'],'standard':'material-v1','review':'approved','reviewer':a['reviewer'],'approvalNote':'Exact model and clean view selected from merchant contact sheets. '+a['rightsNote'],'source_catalogue':source,'original_sha256':mi.sha(src),'source_sha256':mi.sha(src),'output_sha256':mi.sha(img),'technical_check':'passed','width':1200,'height':984})
write('src/seed.json',seed);write('src/material-prices.json',prices);write('material-image-review.json',reviews)
if registry is not None:write('material-price-sources.json',registry)
print('INTEGRATED '+json.dumps({'added':len(approved),'total':len(seed['products']),'remaining':len(intake)-len(approved)}))
