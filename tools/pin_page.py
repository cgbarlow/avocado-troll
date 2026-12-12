#!/usr/bin/env python3
"""Copies the page's wording into the ledger, so the two say the same thing word for word.

    python3 tools/pin_page.py            show what would change
    python3 tools/pin_page.py --write    update proof/ledger.json

./verify fails whenever the page and the ledger differ. This tool is how an intended change to the
page's wording is recorded. Three kinds of wording are copied:

    says     the text of every element that carries a leaf's id in data-claim, and the text of every
             attribute a visitor can read under it (title, description, aria-label, placeholder,
             alt, a prefilled value). An attribute is filed under the nearest element that has a
             data-claim, itself included.
    prints   the lines the page's scripts can print, from the "strings" table in the page's data
             block: {leaf id: {key: line}}.

It changes only the "says" and "prints" entries: a leaf's status, sources and values are never touched,
and wording filed under a leaf that does not exist is reported, not created. Link targets are not
copied: a new link must be added to the ledger's "links" by hand. The change then shows up in the
ledger's diff. Read each changed sentence there against its leaf's evidence: copying a sentence does
not make it true.
"""
import importlib.machinery
import importlib.util
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True   # loading verify as a module must not leave a compiled copy in the repository
loader = importlib.machinery.SourceFileLoader("verify_mod", os.path.join(ROOT, "verify"))
spec = importlib.util.spec_from_loader("verify_mod", loader)
V = importlib.util.module_from_spec(spec)
loader.exec_module(V)


def main():
    html = V.read("site/index.html")
    page = V.Page()
    page.feed(html)
    page.close()
    path = os.path.join(ROOT, "proof/ledger.json")
    with open(path, encoding="utf-8") as fh:
        ledger = json.load(fh)
    leaves = {l["id"]: l for l in ledger["leaves"]}
    says = {}
    for claims, text, _, _ in page.tagged:
        for c in claims:
            if text and text not in says.setdefault(c, []):
                says[c].append(text)
    for a in page.attr_texts:
        if not a["claims"]:
            print(f"  under no data-claim: {a['tag']}[{a['attr']}] “{a['text'][:60]}”   (tag the element or one that contains it)")
        for c in a["claims"]:
            if a["text"] not in says.setdefault(c, []):
                says[c].append(a["text"])
    prints = V.page_strings(html)
    if prints is None:
        print("  the page's data block has no readable \"strings\" table")
        prints = {}
    changed = 0
    for c in sorted((set(says) | set(prints)) - set(leaves)):
        print(f"  no such leaf: {c}   (add it to the ledger by hand, with its evidence)")
    for leaf in ledger["leaves"]:
        new, old = says.get(leaf["id"], []), leaf.get("says", [])
        if new != old:
            changed += 1
            for s in old:
                if s not in new:
                    print(f"  - {leaf['id']}: {s[:90]}")
            for s in new:
                if s not in old:
                    print(f"  + {leaf['id']}: {s[:90]}")
            if new:
                leaf["says"] = new
            else:
                leaf.pop("says", None)
        new, old = prints.get(leaf["id"], {}), leaf.get("prints", {})
        if new != old:
            changed += 1
            for k in sorted(set(old) | set(new)):
                if old.get(k) != new.get(k):
                    if k in old:
                        print(f"  - {leaf['id']} prints {k}: {old[k][:80]}")
                    if k in new:
                        print(f"  + {leaf['id']} prints {k}: {new[k][:80]}")
            if new:
                leaf["prints"] = new
            else:
                leaf.pop("prints", None)
    hrefs = [a.get("href") for t, a in page.tags if t == "a"]
    listed = ledger.get("links", {})
    for h in hrefs:
        if h not in listed:
            print(f"  link not in the ledger's list: {h}   (add it to \"links\" by hand, saying what it is)")
    for h in listed:
        if h not in hrefs:
            print(f"  link listed but no longer on the page: {h}")
    import hashlib
    with open(os.path.join(ROOT, "docs/guide.md"), "rb") as fh:
        guide = hashlib.sha256(fh.read()).hexdigest()
    if ledger.get("guide_sha256") != guide:               # the guide's wording is pinned as a whole: read its diff against the page
        print("  the guide (docs/guide.md) has changed since it was last recorded")
        ledger["guide_sha256"] = guide
        changed += 1
    if "--write" in sys.argv and changed:
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(ledger, fh, indent=1, ensure_ascii=False)
            fh.write("\n")
    print(f"{changed} wording entries differ from the page." + (" Ledger updated." if "--write" in sys.argv and changed else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
