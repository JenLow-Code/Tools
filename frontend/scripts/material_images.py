"""JenLow Tools: prepare/review catalogue images without fabricating product pixels.
Run from frontend: python scripts/material_images.py prepare --source-dir public/assets/products --output-dir material-preview
The image review record binds a specific source file and output file by SHA-256.
A candidate is never implicitly approved. Software screenshots require a verified complete UI.
"""
import argparse, hashlib, json
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw
import numpy as np

WIDTH, HEIGHT, OCCUPANCY = 1200, 984, .76
STANDARD = 'material-v1'
ROOT = Path(__file__).resolve().parents[1]
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def normalize(image):
    image = image.convert('RGBA')
    alpha = image.getchannel('A')
    bbox = alpha.point(lambda a: 255 if a >= 24 else 0).getbbox()
    if not bbox:
        raise ValueError('Empty image/mask')
    l,t,r,b = bbox
    image = image.crop((max(0,l-2), max(0,t-2), min(image.width,r+2), min(image.height,b+2)))
    factor = min(WIDTH*OCCUPANCY/image.width, HEIGHT*OCCUPANCY/image.height)
    image = image.resize((max(1,round(image.width*factor)),max(1,round(image.height*factor))),Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',(WIDTH,HEIGHT))
    canvas.alpha_composite(image,((WIDTH-image.width)//2,(HEIGHT-image.height)//2))
    return canvas

def check_image(path):
    with Image.open(path) as im:
        if im.format != 'WEBP' or im.size != (WIDTH,HEIGHT) or 'A' not in im.getbands():
            raise ValueError('Expected WebP RGBA 1200x984')
        a=np.array(im.getchannel('A'))
        box=im.getchannel('A').point(lambda x:255 if x>=24 else 0).getbbox()
        if not box or not np.any(a<10):
            raise ValueError('Missing subject or genuine transparency')
        l,t,r,b=box
        if abs((l+r)/2-WIDTH/2)>WIDTH*.035 or abs((t+b)/2-HEIGHT/2)>HEIGHT*.035:
            raise ValueError('Subject off-centre')
        coverage=max((r-l)/WIDTH,(b-t)/HEIGHT)
        if not .70<=coverage<=.80:
            raise ValueError('Subject occupancy outside 70–80%')
        if np.any(a[0,:]) or np.any(a[-1,:]) or np.any(a[:,0]) or np.any(a[:,-1]):
            raise ValueError('Opaque outer border')

def load_catalogue(path):
    items=json.loads(path.read_text())['products']
    ids=[p['id'] for p in items]
    if len(set(ids))!=len(ids) or any(not x or Path(x).name!=x for x in ids):
        raise ValueError('Duplicate or invalid product ID')
    return items

def source_for(p,source_dir):
    name=Path(p.get('image','')).name
    if not name or not (source_dir/name).is_file():
        raise ValueError('Original image unavailable')
    return source_dir/name

def prepare(args):
    from rembg import remove,new_session
    out=args.output_dir
    out.mkdir(parents=True,exist_ok=True)
    records=[]; session=None
    existing={r['id']:r for r in json.loads(args.manifest.read_text())} if args.manifest.is_file() else {}
    for p in load_catalogue(args.catalogue):
        row={'id':p['id'],'brand':p['brand'],'model':p['model'],'standard':STANDARD,'review':'pending'}
        try:
            src=source_for(p,args.source_dir)
            row.update(source=str(src.name),source_sha256=sha(src),original_sha256=sha(src))
            previous=existing.get(p['id'],{})
            approved_file=ROOT/'public/assets/material-normalized'/(p['id']+'.webp')
            if previous.get('review')=='approved' and previous.get('brand')==p['brand'] and previous.get('model')==p['model'] and previous.get('original_sha256',previous.get('source_sha256'))==sha(src) and approved_file.is_file() and previous.get('output_sha256')==sha(approved_file):
                check_image(approved_file)
                dest=out/(p['id']+'.webp')
                if approved_file.resolve()!=dest.resolve(): dest.write_bytes(approved_file.read_bytes())
                records.append({**previous,'output':dest.name})
                print(p['id'],'approved image preserved',flush=True)
                continue
            with Image.open(src) as source:
                im=ImageOps.exif_transpose(source).convert('RGBA')
            a=np.asarray(im.getchannel('A'))
            if p['category']=='logiciels':
                row['method']='preserve UI; verify complete screenshot and external border manually'
            elif (a<10).mean()>.005:
                row['method']='preserve existing alpha; inspect for embedded opaque backgrounds'
            else:
                if session is None:session=new_session('isnet-general-use')
                mask=remove(im.convert('RGB'),session=session,only_mask=True).convert('L')
                im.putalpha(mask)
                row['method']='segmentation mask on original RGB pixels'
                if not .02<(np.asarray(mask)<10).mean()<.98:
                    row['warning']='Extreme mask; manual correction needed'
            dest=out/(p['id']+'.webp')
            normalize(im).save(dest,format='WEBP',lossless=True,method=4)
            check_image(dest)
            row.update(output=dest.name,output_sha256=sha(dest))
        except Exception as exc:
            row.update(error=str(exc),review='blocked')
        records.append(row)
        print(row,flush=True)
    (out/'manifest.json').write_text(json.dumps(records,indent=2,ensure_ascii=False))
    for j in range(0,len(records),16):
        group=records[j:j+16];sheet=Image.new('RGB',(1200,((len(group)+3)//4)*270),'white');d=ImageDraw.Draw(sheet)
        for i,row in enumerate(group):
            x=i%4*300;y=i//4*270
            f=out/row.get('output','')
            if f.is_file():
                im=Image.open(f).convert('RGBA');im.thumbnail((286,235));bg=Image.new('RGB',im.size,'#f1f3f4');bg.paste(im,(0,0),im);sheet.paste(bg,(x+7,y+6))
            d.text((x+7,y+243),row['id'][:43],fill='black')
            d.text((x+7,y+256),row['review'],fill='black')
        sheet.save(out/f'review-{j//16+1}.jpg',quality=90)
    if any('error' in r for r in records):raise SystemExit(1)

def validate(args):
    records=json.loads(args.manifest.read_text())
    by_id={x['id']:x for x in records}
    items=load_catalogue(args.catalogue)
    if len(by_id)!=len(records) or set(by_id)!={p['id'] for p in items}:
        raise SystemExit('Review manifest must match catalogue IDs exactly')
    errors=[]
    for p in items:
        try:
            row=by_id[p['id']]
            if row.get('standard')!=STANDARD or row.get('review')!='approved' or not row.get('reviewer'):
                raise ValueError('No documented visual approval')
            src=source_for(p,args.source_dir)
            f=args.output_dir/(p['id']+'.webp')
            if row.get('brand')!=p['brand'] or row.get('model')!=p['model'] or p.get('materialImage')!='/assets/material-normalized/'+p['id']+'.webp':
                raise ValueError('Product identity or material image path differs from approval')
            if row.get('original_sha256',row.get('source_sha256'))!=sha(src) or row['output_sha256']!=sha(f):
                raise ValueError('Source or output changed after review')
            check_image(f)
        except Exception as e:
            errors.append(f"{p['id']}: {e}")
    if errors:raise SystemExit('\n'.join(errors))
    print('All catalogue images pass the technical and recorded-review gate')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('command',choices=['prepare','validate'])
    parser.add_argument('--catalogue',type=Path,default=ROOT/'src/seed.json')
    parser.add_argument('--source-dir',type=Path,default=ROOT/'public/assets/products')
    parser.add_argument('--output-dir',type=Path,default=ROOT/'public/assets/material-normalized')
    parser.add_argument('--manifest',type=Path,default=ROOT/'material-image-review.json')
    args=parser.parse_args()
    {'prepare':prepare,'validate':validate}[args.command](args)
if __name__=='__main__':main()
