#!/usr/bin/env python3
"""Fetches the cited sources again and reports whether each quoted sentence is still there.

    python3 tools/fetch_sources.py <empty-folder>

Pages change. A changed SHA-256 only means the page was edited since it was read on the retrieval date;
what matters is whether the quoted sentences are still present, and this prints that for each one.
To make ./verify re-check quotes against the copies you fetched, run it with AVT_SOURCE_CACHE=<folder>
(it will then also report any copy whose hash differs from the one recorded).

The fetched files are untrusted downloads: this script only reads them as text. PDF sources need pdftotext.
"""
import hashlib
import importlib.machinery
import importlib.util
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
loader = importlib.machinery.SourceFileLoader("verify_mod", os.path.join(ROOT, "verify"))
spec = importlib.util.spec_from_loader("verify_mod", loader)
V = importlib.util.module_from_spec(spec)
loader.exec_module(V)


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    dest = sys.argv[1]
    os.makedirs(dest, exist_ok=True)
    sources = json.loads(V.read("proof/sources.json"))
    ledger = json.loads(V.read("proof/ledger.json"))
    quotes = {}
    for leaf in ledger["leaves"]:
        for q in leaf.get("sources", []):
            quotes.setdefault(q["src"], []).append((leaf["id"], q["quote"]))
    missing = 0
    # the links the page offers (credits, and what to learn next): each is opened, and it is said whether it answered
    for url, why in sorted(ledger.get("links", {}).items()):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) research-client"})
            with urllib.request.urlopen(req, timeout=60) as resp:
                size = len(resp.read())
            print(f"  link answered ({size} bytes)  {url}")
        except Exception as e:  # noqa: BLE001
            print(f"  LINK DID NOT ANSWER  {url}: {e}   ({why})")
            missing += 1
    for s in sources:
        if "url" not in s:
            continue
        path = os.path.join(dest, s["file"])
        try:
            req = urllib.request.Request(s["url"], headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) research-client"})
            with urllib.request.urlopen(req, timeout=60) as resp, open(path, "wb") as fh:
                fh.write(resp.read())
        except Exception as e:  # noqa: BLE001
            print(f"  could not fetch  {s['id']}: {e}")
            missing += len(quotes.get(s["id"], []))
            continue
        with open(path, "rb") as fh:
            same = hashlib.sha256(fh.read()).hexdigest() == s["sha256"]
        body = V.source_text(path)
        found = [(lid, V.norm(q) in body) for lid, q in quotes.get(s["id"], [])]
        gone = [lid for lid, ok in found if not ok]
        missing += len(gone)
        print(f"  {s['id']:20} {'unchanged' if same else 'changed since ' + s['retrieved']:26} quotes found: {len(found) - len(gone)}/{len(found)}"
              + (f"   NOT FOUND for: {', '.join(gone)}" if gone else ""))
    print(f"\n{missing} quoted sentences could not be confirmed against the live sources.")
    return 1 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
