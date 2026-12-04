"""Collect source metadata only; never publish or mutate the application database."""
import argparse
import datetime as dt
import email.utils
import json
import pathlib
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[1]
MAX_BYTES = 2_000_000

def canonical(url, allowed_host):
    parts = urllib.parse.urlsplit(url)
    if parts.scheme != "https" or parts.hostname != allowed_host or parts.username or parts.password or parts.port not in (None, 443):
        return None
    query = [(k, v) for k, v in urllib.parse.parse_qsl(parts.query) if not k.startswith("utm_") and k not in ("fbclid", "gclid")]
    return urllib.parse.urlunsplit(("https", allowed_host, parts.path or "/", urllib.parse.urlencode(sorted(query)), ""))

class SameHostRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not canonical(newurl, urllib.parse.urlsplit(req.full_url).hostname):
            raise ValueError("Cross-host or insecure redirect")
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def parse_rss(raw, source):
    if len(raw) > MAX_BYTES or b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper():
        raise ValueError("Unsafe or oversized feed")
    root = ET.fromstring(raw)
    host = urllib.parse.urlsplit(source["url"]).hostname
    results = {}
    for item in root.findall("./channel/item")[:100]:
        link = canonical((item.findtext("link") or "").strip(), host)
        title = (item.findtext("title") or "").strip()
        try:
            date = email.utils.parsedate_to_datetime(item.findtext("pubDate")).date().isoformat()
        except (ValueError, TypeError, AttributeError):
            continue
        if not link or not title or date > dt.datetime.now(dt.timezone.utc).date().isoformat():
            continue
        results[link] = {"titleOriginal": title[:300], "source": link, "sourceName": source["name"], "date": date, "status": "pending_review", "summary": None, "image": None}
    return list(results.values())

def collect(source):
    feed = source["feed"]
    host = urllib.parse.urlsplit(source["url"]).hostname
    if not canonical(feed, host):
        raise ValueError("Feed outside source host")
    request = urllib.request.Request(feed, headers={"User-Agent": "JenLowToolsEditorial/1.0", "Accept": "application/rss+xml, application/xml, text/xml"})
    with urllib.request.build_opener(SameHostRedirect()).open(request, timeout=15) as response:
        return parse_rss(response.read(MAX_BYTES + 1), source)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=pathlib.Path, required=True)
    args = parser.parse_args()
    registry = json.loads((ROOT / "editorial/pro-sources.json").read_text())
    candidates = {}
    errors = []
    for source in registry["sources"]:
        if source.get("mode") != "rss_candidate":
            continue
        try:
            for candidate in collect(source):
                candidates[candidate["source"]] = candidate
        except Exception as exc:
            errors.append({"source": source["name"], "error": str(exc)})
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps({"candidates": list(candidates.values()), "errors": errors}, ensure_ascii=False, indent=2) + "\n")
    return 1 if errors else 0

if __name__ == "__main__":
    raise SystemExit(main())
