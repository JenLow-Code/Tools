"""Integrate the six visually reviewed merchant references into the Material catalogue."""
import json, pathlib, shutil, importlib.util
ROOT=pathlib.Path(__file__).resolve().parents[1]
ASSETS=ROOT/'merchant-review-remaining'
spec=importlib.util.spec_from_file_location('mi',ROOT/'scripts/material_images.py')
mi=importlib.util.module_from_spec(spec);spec.loader.exec_module(mi)
def read(p):return json.loads((ROOT/p).read_text())
def write(p,v):(ROOT/p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\\n')
seed=read('src/seed.json')
prices=read('src/material-prices.json')
reviews=read('material-image-review.json')
intake={r['id']:r for r in read('material-intake-40.json')['entries']}
editorial=read('material-remaining-editorial.json')
approval=read('material-remaining-approval.json')
approved=approval['approved']
assert len(approved)==6 and set(editorial)=={a['id'] for a in approved}
existing={p['id'] for p in seed['products']}
reviewed={r['id'] for r in reviews}
assert len(reviewed)==len(reviews) and reviewed==existing
for a in approved:
    id=a['id']; row=intake[id]; e=editorial[id]; product=e['product']; price=e['price']
    if id in existing:raise ValueError('Existing catalogue product would be overwritten: '+id)
    src=ASSETS/(a['file']+'.png'); img=ASSETS/(a['file']+'.webp')
    if mi.sha(src)!=a['original_sha256'] or mi.sha(img)!=a['output_sha256']:raise ValueError('Image bytes not reviewed: '+id)
    mi.check_image(img)
    original=f'/assets/products/{id}.png'
    normalized=f'/assets/material-normalized/{id}.webp'
    shutil.copyfile(src,ROOT/'public'/original.lstrip('/'))
    shutil.copyfile(img,ROOT/'public'/normalized.lstrip('/'))
    if price['brand'] if 'brand' in price else False:raise ValueError('Unexpected brand field in editorial price')
    price.update(brand=row['brand'],model=row['model'],sourceUrl=price['url'],currency='EUR',market='FR',checkedAt='2026-12-03',unit=row['unit'])
    prices[id]=price
    seller=price['seller']; seller_url=price['url']
    credit=row['brand']+' / '+seller
    seed['products'].append(dict(
        id=id,brand=row['brand'],model=row['model'],category=row['category'],
        sub=product['sub'],description=product['description'],usage=product['usage'],
        strengths=product['strengths'],limitations=product['limitations'],specs=product['specs'],
        manufacturerUrl=row['manufacturerUrl'],
        sources=[
            {'label':row['brand']+' — fiche fabricant','url':row['manufacturerUrl']},
            {'label':'Fiche marchande — '+seller,'url':seller_url},
            {'label':'Source du visuel','url':a['page']}
        ],
        image=original,images=[original],imageCredit=credit,checkedAt='2026-12-03',
        imageSource={'url':a['url'],'page':a['page']},editorialRefs=[],
        materialImage=normalized,materialImageCredit=credit
    ))
    reviews.append({
        'id':id,'source':src.name,'brand':row['brand'],'model':row['model'],
        'standard':'material-v1','review':'approved','reviewer':a['reviewer'],
        'approvalNote':'Exact product and clean view selected from the merchant gallery. '+a['rightsNote'],
        'source_catalogue':{'url':a['url'],'page':a['page']},
        'original_sha256':mi.sha(src),'source_sha256':mi.sha(src),
        'output_sha256':mi.sha(img),'technical_check':'passed','width':1200,'height':984
    })
write('src/seed.json',seed)
write('src/material-prices.json',prices)
write('material-image-review.json',reviews)
print('INTEGRATED '+json.dumps({'added':len(approved),'total':len(seed['products']),'remaining':40-len(approved)-34}))
