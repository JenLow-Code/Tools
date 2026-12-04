"""Integrate only Focal candidate assets after explicit visual approval and hash verification."""
import json, pathlib, shutil, importlib.util
ROOT=pathlib.Path(__file__).resolve().parents[1]
ASSETS=ROOT/'merchant-review-focal'
spec=importlib.util.spec_from_file_location('mi',ROOT/'scripts/material_images.py')
mi=importlib.util.module_from_spec(spec);spec.loader.exec_module(mi)
def read(p):return json.loads((ROOT/p).read_text())
def write(p,v):(ROOT/p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
rows={r['id']:r for r in read('material-focal-alpha-evo-intake.json')}
approved=read('material-focal-alpha-evo-approved.json')['approved']
assert len(approved)==len(rows)==5 and {a['id'] for a in approved}==set(rows)
seed=read('src/seed.json'); prices=read('src/material-prices.json'); images=read('material-image-review.json')
ratings=read('src/material-reviews.json'); editorial=read('src/material-editorial.json')
registry_path=ROOT/'material-price-sources.json'; registry=read('material-price-sources.json') if registry_path.exists() else None
existing={p['id'] for p in seed['products']}
manifest={r['id']:r for r in json.loads((ASSETS/'manifest.json').read_text())}
for a in approved:
    id=a['id']; row=rows[id]
    assert id not in existing and id not in prices and id not in ratings
    assert a['review']=='approved' and a['reviewer'] and a['rightsNote']
    assert any(all(a.get(k)==candidate.get(k) for k in ('file','url','page','original_sha256','output_sha256')) for candidate in manifest[id]['assets']),id
    src=ASSETS/(a['file']+'.png'); img=ASSETS/(a['file']+'.webp')
    assert mi.sha(src)==a['original_sha256'] and mi.sha(img)==a['output_sha256'],id
    mi.check_image(img)
    original=f'/assets/products/{id}.png'; normalized=f'/assets/material-normalized/{id}.webp'
    shutil.copyfile(src,ROOT/'public'/original.lstrip('/')); shutil.copyfile(img,ROOT/'public'/normalized.lstrip('/'))
    price=dict(a['price'])
    price.update(currency='EUR',market='FR',brand=row['brand'],model=row['model'],sourceUrl=price['url'],checkedAt='2026-12-04',unit='single',delivery='unknown')
    prices[id]=price
    if registry is not None:registry[id]=[{'url':price['url'],'seller':price['seller'],'title':price['offerTitle'],'unit':'single','method':'review'}]
    source={'url':a['url'],'page':a['page']}; credit='Focal / Woodbrass' if 'woodbrass' in a['page'] else 'Focal' if 'focal.com' in a['page'] else 'Focal / '+a['page'].split('/')[2]
    fields={k:row[k] for k in ('id','brand','model','category','sub','description','usage','strengths','limitations','specs')}
    seed['products'].append(dict(**fields,manufacturerUrl=row['manufacturer'],sources=[{'label':'Focal — fiche fabricant','url':row['manufacturer']},{'label':'Fiche marchande — '+price['seller'],'url':price['url']},{'label':'Source du visuel','url':a['page']}],image=original,images=[original],imageCredit=credit,checkedAt='2026-12-04',imageSource=source,editorialRefs=[],materialImage=normalized,materialImageCredit=credit))
    images.append(dict(id=id,source=src.name,brand='Focal',model=row['model'],standard='material-v1',review='approved',reviewer=a['reviewer'],approvalNote=a['rightsNote'],source_catalogue=source,original_sha256=mi.sha(src),source_sha256=mi.sha(src),output_sha256=mi.sha(img),technical_check='passed',width=1200,height=984))
    ratings[id]=row['review']
    if row['editorial']:editorial[id]=row['editorial']
coverage=read('material-review-coverage.json')
coverage['asOf']='2026-12-04'
coverage['products']=[dict(id=p['id'],brand=p['brand'],model=p['model'],userRating=({'status':'sourced','source':ratings[p['id']]['url']} if p['id'] in ratings else {'status':'no_confirmed_rating'}),professionalTests=[x['url'] for x in editorial.get(p['id'],[])]) for p in seed['products']]
coverage.update(total=len(seed['products']),userRated=len(ratings),professionalReviewed=len(editorial),withEither=sum(p['userRating']['status']=='sourced' or bool(p['professionalTests']) for p in coverage['products']))
for name,value in [('src/seed.json',seed),('src/material-prices.json',prices),('material-image-review.json',images),('src/material-reviews.json',ratings),('src/material-editorial.json',editorial),('material-review-coverage.json',coverage)]:write(name,value)
if registry is not None:write('material-price-sources.json',registry)
print('FOCAL INTEGRATED',len(approved),'TOTAL',len(seed['products']))
