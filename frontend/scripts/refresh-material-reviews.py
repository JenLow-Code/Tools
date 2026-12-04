"""Refresh exact product aggregate ratings on permitted public merchant pages.
Retain sourced observations if refresh is unavailable; explicitly withdrawn pages require review. No review text stored.
Writes a candidate snapshot for review; never modifies the production branch.
"""
import json, pathlib, re, time, unicodedata, datetime, urllib.robotparser, os
from urllib.parse import urlsplit
import requests
from bs4 import BeautifulSoup
ROOT=pathlib.Path(__file__).resolve().parents[1]
UA="JenLowToolsReviewResearch/1.0 (+https://jenlow.net)"
HOSTS={"www.thomann.fr":"Thomann","www.thomann.de":"Thomann","woodbrass.com":"Woodbrass","www.woodbrass.com":"Woodbrass","soundium.fr":"Soundium","www.soundium.fr":"Soundium","www.sonovente.com":"SonoVente","www.gear4music.fr":"Gear4music","www.gear4music.com":"Gear4music","www.sweetwater.com":"Sweetwater"}
session=requests.Session()
session.headers.update({"User-Agent":UA,"Accept-Language":"fr-FR,fr;q=0.9"})
robots={}; blocked=set(); last={}
def norm(s):
    return re.sub(r'[^a-z0-9+]+','',unicodedata.normalize('NFKD',str(s).lower()).encode('ascii','ignore').decode())
def read(name):return json.loads((ROOT/'src'/name).read_text())
def allowed(url):
    u=urlsplit(url); host=u.hostname
    if u.scheme!="https" or host not in HOSTS or u.port not in (None,443) or u.username or HOSTS[host] in blocked:return False
    if host not in robots:
        try:
            r=session.get("https://"+host+"/robots.txt",timeout=12,allow_redirects=False)
            if r.status_code!=200:
                robots[host]=None
                if r.status_code in (401,403,429,503):blocked.add(HOSTS[host])
            else:
                parser=urllib.robotparser.RobotFileParser();parser.parse(r.text.splitlines());robots[host]=parser
        except requests.RequestException:robots[host]=None
    parser=robots[host]
    return bool(parser and parser.can_fetch(UA,url))
def get(url):
    if not allowed(url):return None
    host=urlsplit(url).hostname
    parser=robots[host]; delay=max(2,parser.crawl_delay(UA) or parser.crawl_delay("*") or 0)
    if delay>30:return None
    time.sleep(max(0,delay-(time.monotonic()-last.get(host,0))))
    try:
        r=session.get(url,timeout=15,allow_redirects=False)
        if r.status_code in (401,403,429,503):blocked.add(HOSTS[host])
        if r.status_code!=200:return None
        return BeautifulSoup(r.text,"html.parser")
    except requests.RequestException:return None
    finally:last[host]=time.monotonic()
def nodes(obj):
    if isinstance(obj,list):
        for v in obj:yield from nodes(v)
    elif isinstance(obj,dict):
        typ=obj.get("@type",[])
        if "Product" in ([typ] if isinstance(typ,str) else typ):yield obj
        for k in ("@graph","mainEntity"):
            if k in obj:yield from nodes(obj[k])
def withdrawn(soup):
    headings=" ".join(x.get_text(" ",strip=True) for x in soup.select("h1, h2"))
    return bool(re.search(r"\b(?:no longer available|no longer in our catalogue|nicht mehr lieferbar|nicht mehr im sortiment|n[’']est plus disponible|n[’']est plus dans notre catalogue)\b",headings,re.I))
def parse(soup,expected):
    if withdrawn(soup):return None
    candidates=[]
    for script in soup.select('script[type="application/ld+json"]'):
        try: data=json.loads(script.string or script.get_text())
        except (ValueError,TypeError):continue
        for p in nodes(data):
            if norm(p.get("name","")) not in expected:continue
            a=p.get("aggregateRating")
            if not isinstance(a,dict):continue
            try:
                rating=float(str(a["ratingValue"]).replace(",",".")); count=float(a.get("ratingCount",a.get("reviewCount")))
                if float(a.get("bestRating",5))!=5 or not 1<=rating<=5 or not 0<count<=10000000 or not count.is_integer():continue
                candidates.append((rating,int(count)))
            except (KeyError,TypeError,ValueError):continue
    if len(set(candidates))==1:return candidates[0]
    return None
def main():
    seed=read("seed.json")["products"]; prices=read("material-prices.json"); old=read("material-reviews.json"); result=dict(old)
    audit={}
    for p in seed:
        id=p["id"]; previous=old.get(id); offer=prices.get(id,{})
        # Check existing review page and exact price source separately; never guess a product URL.
        sources=list(dict.fromkeys(u for u in [(previous or {}).get("url"),offer.get("url"),*[x.get("url") for x in p.get("sources",[]) if "marchande" in x.get("label","").lower()]] if u))
        attempts=[]
        verified=None
        previous_withdrawn=False
        for source in sources:
            host=urlsplit(source).hostname
            if host not in HOSTS:
                attempts.append({"url":source,"status":"unsupported_source"});continue
            names={norm(p["brand"]+" "+p["model"])}
            if offer.get("url")==source and offer.get("offerTitle"):names.add(norm(offer["offerTitle"]))
            if previous and previous.get("url")==source:
                names.update(norm(x) for x in {"focusrite-scarlett-2i2-4th":["Focusrite Scarlett 2i2 4th Generation"],"shure-sm7b":["Shure SM 7 B"],"focusrite-isa-one":["Focusrite ISA One Analog"]}.get(id,[]))
            soup=get(source)
            retired=bool(soup and withdrawn(soup))
            if retired and previous and source==previous.get("url"):previous_withdrawn=True
            parsed=parse(soup,names) if soup and not retired else None
            attempts.append({"url":source,"status":"withdrawn" if retired else ("rating_found" if parsed else ("no_verified_aggregate" if soup else "unavailable_or_restricted"))})
            if parsed:
                rating,count=parsed
                verified={"rating":rating,"count":count,"seller":HOSTS[host],"url":source,"checkedAt":datetime.datetime.now(datetime.timezone.utc).date().isoformat(),"method":"direct"}
                print("REFRESHED",id,rating,count,flush=True)
                break
        audit[id]={"status":"rating_found" if verified else "not_verified","attempts":attempts}
        if verified:
            result[id]=verified
        elif previous:
            audit[id]["previousObservation"]=previous
            if previous_withdrawn:
                audit[id]["status"]="withdrawn_without_replacement"
                result.pop(id,None)
            # Only explicit withdrawal removes a candidate; blocked/failed access retains the previous observation.
    print("DIRECT VERIFIED",sum(v.get("status")=="rating_found" for v in audit.values()),"/",len(seed),"AUDITED",len(audit),flush=True)
    (ROOT/"src/material-reviews.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n")
    (ROOT/"material-review-audit.json").write_text(json.dumps(audit,ensure_ascii=False,indent=2)+"\n")
    print("COVERAGE",len(result),"/",len(seed),"blocked hosts:",sorted(blocked),flush=True)
if __name__=="__main__":main()
