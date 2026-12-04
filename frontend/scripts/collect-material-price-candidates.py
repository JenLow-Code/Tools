"""Daily candidate audit. No automatic production data modification.
Only previously known French merchant URLs; respect robots and rate limits.
New URLs always require manual configuration and visible-price approval.
"""
import json, pathlib, importlib.util, datetime, re
from urllib.parse import urlsplit
from decimal import Decimal, InvalidOperation
ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("review_collector",ROOT/"scripts/refresh-material-reviews.py")
collector=importlib.util.module_from_spec(spec);spec.loader.exec_module(collector)
def read(path):return json.loads((ROOT/path).read_text())
def candidates(soup,titles):
    if collector.withdrawn(soup):return []
    result=[]
    for script in soup.select('script[type="application/ld+json"]'):
        try:obj=json.loads(script.string or script.get_text())
        except (TypeError,ValueError):continue
        for p in collector.nodes(obj):
            if collector.norm(p.get("name","")) not in titles:continue
            offers=p.get("offers",[])
            if isinstance(offers,dict):offers=[offers]
            if not isinstance(offers,list):continue
            for offer in offers:
                if not isinstance(offer,dict) or offer.get("@type")!="Offer" or offer.get("priceCurrency")!="EUR":continue
                if str(offer.get("itemCondition","")).rsplit("/",1)[-1]!="NewCondition":continue
                if str(offer.get("availability","")).rsplit("/",1)[-1] not in ("InStock","LimitedAvailability","PreOrder","BackOrder"):continue
                try:
                    amount=Decimal(str(offer["price"]).replace(",","."))
                    if not amount.is_finite() or not 0<amount<1000000:continue
                except (InvalidOperation,KeyError):continue
                result.append({"title":p["name"],"amount":float(amount),"currency":"EUR","condition":"new","availability":offer["availability"]})
    return result
def main():
    products=read("src/seed.json")["products"];prices=read("src/material-prices.json");registry=read("material-price-candidates.json")
    today=datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    report={}
    for p in products:
        id=p["id"];price=prices[id];attempts=[]
        for entry in registry.get(id,[]):
            url=entry["url"];host=urlsplit(url).hostname
            if host not in collector.HOSTS:
                attempts.append({"url":url,"status":"unsupported"});continue
            soup=collector.get(url)
            if soup is None:
                attempts.append({"url":url,"status":"restricted_or_unavailable"});continue
            names={collector.norm(p["brand"]+" "+p["model"]),collector.norm(entry["title"])}
            if url==price["url"] and price.get("offerTitle"):names.add(collector.norm(price["offerTitle"]))
            found=candidates(soup,names)
            # Even exact structured data requires comparison to the visible offer and configuration.
            evidence=[]
            for text in soup.stripped_strings:
                if "€" in text and len(text)<=180 and re.search(r"\d",text):
                    evidence.append(text)
                    if len(evidence)>=15:break
            attempts.append({"url":url,"seller":collector.HOSTS[host],"date":today,"expectedUnit":price["unit"],"previouslyApprovedConfiguration":entry["approvedConfiguration"],"status":"candidate_requires_review" if found else "no_exact_new_eur_offer","candidates":found,"visiblePriceTexts":evidence})
        report[id]={"brand":p["brand"],"model":p["model"],"attempts":attempts}
    out={"checkedAt":today,"total":len(products),"candidateProducts":sum(any(a["status"]=="candidate_requires_review" for a in r["attempts"]) for r in report.values()),"products":report}
    (ROOT/"material-price-daily-audit.json").write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
    print("AUDITED",out["total"],"CANDIDATE PRODUCTS",out["candidateProducts"],flush=True)
if __name__=="__main__":main()
