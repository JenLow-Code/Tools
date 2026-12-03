"""Read-only follow-up for all staged entries; search prices are never used."""
import importlib.util, pathlib, json, re, concurrent.futures, unicodedata, time
ROOT=pathlib.Path(__file__).resolve().parents[1]
def load(name,file):
    spec=importlib.util.spec_from_file_location(name,ROOT/'scripts'/file)
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod
research=load('research','research-material-prices.py')
audit=load('audit','audit-material-sources.py')
entries=json.loads((ROOT/'material-intake-40.json').read_text())['entries']
first={x['id']:x for x in json.loads((ROOT/'material-intake-evidence-2026-12-03.json').read_text())['records']}
def norm(s):
    return re.sub(r'[^a-z0-9+]+','',unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode())
aliases={'ua-apollo-twin-x-gen2-duo':'Universal Audio Apollo Twin X Duo Gen2','krk-rokit-rp5-g5':'KRK RP5 G5','beyerdynamic-dt770-pro-x':'DT 770 PRO X','beyerdynamic-dt900-pro-x':'DT 900 PRO X','empirical-labs-el8-x':'Empirical Labs EL8X','ferrofish-pulse8-ae':'Ferrofish Pulse8 AE','lynx-hilo2':'Lynx Hilo 2 USB','ssl-big-six':'SSL Big Six','akai-mpk-mini-iv':'Akai MPK Mini IV','avid-pro-tools-studio':'Avid Pro Tools Studio perpetual','spl-phonitor-x':'SPL Phonitor x','steinberg-cubase-pro15':'Cubase Pro 15','focusrite-clarett-plus-octopre':'Focusrite Clarett+ OctoPre'}
def possible(row,title):
    t=norm(title);m=norm(row['model'].replace(' (contrôleur)',''))
    # Discovery only; never infer approval from these matches.
    if any(x in t for x in ['bstock','occasion','refurbished','used','crossgrade','upgrade','educational','student','renouvellement']):return False
    if row['id']=='ua-apollo-twin-x-gen2-duo':return 'apollotwinx' in t and 'duo' in t and ('gen2' in t or '2gen' in t) and 'quad' not in t and 'pro' not in t
    if row['id']=='krk-rokit-rp5-g5':return 'g5' in t and ('rp5' in t or 'rokit5' in t)
    if row['id']=='empirical-labs-el8-x':return 'el8x' in t
    if row['id']=='lynx-hilo2':return 'hilo2' in t and 'usb' in t
    if row['id']=='avid-pro-tools-studio':return 'protoolsstudio' in t and ('perpetu' in t or 'permanent' in t)
    if row['id']=='ableton-push3-controller':return False
    return m in t
def one(row):
    found=[];errors=[]
    if row['id'] in ['apple-logic-pro','ableton-push3-controller']:return {'id':row['id'],'offers':[],'errors':['Manufacturer/store-specific purchase flow; manual regional price review needed']}
    q=aliases.get(row['id'],row['brand']+' '+row['model'])
    for vendor,base in [('Woodbrass','https://woodbrass.com'),('Soundium','https://soundium.fr')]:
        try:
            candidates=research.suggest(vendor,base,q)
            valid=[c for c in candidates if possible(row,c['title'])]
            for c in valid[:1]:
                evidence=audit.audit((row['id'],{'url':c['url'],'amount':None}))
                found.append({'seller':vendor,'candidateTitle':c['title'],'direct':evidence})
                time.sleep(.6)
        except Exception as e:errors.append(vendor+': '+str(e)[:150])
        time.sleep(.4)
    return {'id':row['id'],'offers':found,'errors':errors}
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:rows=list(pool.map(one,entries))
    pathlib.Path('material-intake-alternatives.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
    for row in rows:print('INTAKE_ALT '+json.dumps(row,ensure_ascii=False),flush=True)
    print('ALT_SUMMARY '+json.dumps({'products':len(rows),'direct_pages':sum(len(r['offers']) for r in rows),'successful_pages':sum(o['direct'].get('http')==200 for r in rows for o in r['offers'])}),flush=True)
