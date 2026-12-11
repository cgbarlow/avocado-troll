#!/usr/bin/env python3
"""Copies the page's tagged text into the ledger, so the two say the same thing word for word.

    python3 tools/pin_page.py            show what would change
    python3 tools/pin_page.py --write    update proof/ledger.json

./verify fails whenever the page and the ledger differ. This tool is how an intended change to the
page's wording is recorded. It changes only the "says" lists: a leaf's status, sources and values are
never touched, and a sentence tagged with a leaf that does not exist is reported, not created. The
change then shows up in the ledger's diff, where it can be reviewed against the leaf's evidence.
"""
import importlib.machinery
import importlib.util
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
loader = importlib.machinery.SourceFileLoader("verify_mod", os.path.join(ROOT, "verify"))
spec = importlib.util.spec_from_loader("verify_mod", loader)
V = importlib.util.module_from_spec(spec)
loader.exec_module(V)


def main():
    page = V.Page()
    page.feed(V.read("site/index.html"))
    path = os.path.join(ROOT, "proof/ledger.json")
    with open(path, encoding="utf-8") as fh:
        ledger = json.load(fh)
    leaves = {l["id"]: l for l in ledger["leaves"]}
    says = {}
    for claims, text, _ in page.tagged:
        for c in claims:
            if text not in says.setdefault(c, []):
                says[c].append(text)
    changed = 0
    for c in sorted(set(says) - set(leaves)):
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
    if "--write" in sys.argv and changed:
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(ledger, fh, indent=1, ensure_ascii=False)
            fh.write("\n")
    print(f"{changed} leaves differ from the page." + (" Ledger updated." if "--write" in sys.argv and changed else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
