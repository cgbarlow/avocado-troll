#!/usr/bin/env python3
"""Checks that ./verify can fail.

Copies the project to a temporary folder, breaks one thing at a time, and confirms that ./verify
reports a failure in the expected criterion each time. A verifier that passes everything proves nothing.

    python3 tools/selftest.py
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def edit(path, old, new):
    def apply(root):
        p = os.path.join(root, path)
        with open(p, encoding="utf-8") as fh:
            text = fh.read()
        assert text.count(old) >= 1, f"selftest is out of date: {old[:40]!r} not in {path}"
        with open(p, "w", encoding="utf-8") as fh:
            fh.write(text.replace(old, new, 1))
    return apply


def set_leaf(leaf_id, key, value):
    def apply(root):
        p = os.path.join(root, "proof/ledger.json")
        with open(p, encoding="utf-8") as fh:
            ledger = json.load(fh)
        for leaf in ledger["leaves"]:
            if leaf["id"] == leaf_id:
                leaf[key] = value
        with open(p, "w", encoding="utf-8") as fh:
            json.dump(ledger, fh, ensure_ascii=False)
    return apply


CASES = [
    ("a figure on the page is changed (167 years to 168)", "A3", edit("site/index.html", "had stood for 167 years", "had stood for 168 years")),
    ("a new untagged figure is added to the page", "A3", edit("site/index.html", "You can use the same idea away from mathematics.", "You can use the same idea away from mathematics, as 9,999 people do.")),
    ("a tag on the page names no leaf", "A3", edit("site/index.html", 'data-claim="jac.open2"', 'data-claim="jac.nothing"')),
    ("a quoted source sentence is altered in the ledger", "A3", edit("proof/ledger.json", "No mathematician has read it through", "Every mathematician has read it through")),
    ("a leaf the page relies on is downgraded to sorry", "A3", set_leaf("had.flip", "status", "sorry")),
    ("the grid data is corrupted (one sign in sequence a)", "A2", lambda root: _flip_sign(root)),
    ("the recipe in the data file is changed", "A3", edit("data/jacobian.json", "(4+3*x*y)", "(5+3*x*y)")),
    ("the page loads something from the network", "A4", edit("site/index.html", "var done = {", "fetch('https://example.com/x'); var done = {")),
    ("a second file is added to the artifact", "A4", lambda root: open(os.path.join(root, "site/extra.js"), "w").write("// extra")),
    ("the page's grid check is weakened to accept anything", "A5", edit("site/index.html", "if (2 * differ(P, i, j) !== n) { bad++;", "if (false) { bad++;")),
    ("the page's collision check stops comparing outputs", "A5", edit("site/index.html", "var same = images.every(function (im) { return im.join(' ') === images[0].join(' '); });", "var same = true;")),
    ("a required disclosure is removed from the page", "A6", edit("site/index.html", 'data-claim="d_unread"', "")),
    ("a jargon term loses its explanation", "A7", edit("site/index.html", 'data-define="kernel"', "")),
    ("the prose is made hard to read", "A7", edit("site/index.html", "You can use the same idea away from mathematics.", " ".join(["Notwithstanding considerable epistemological uncertainty, institutional verification infrastructure necessitates multidisciplinary accountability, interoperability and proportionality considerations"] * 60) + ".")),
    ("the closing statement of the habit is removed", "A8", edit("site/index.html", '<p class="habit" data-claim="habit.end">Ask a machine for an answer you can check.</p>', "")),
    ("a sorry is quietly marked as checked", "C", set_leaf("C3", "status", "checked")),
]


def _flip_sign(root):
    p = os.path.join(root, "data/hadamard668.json")
    with open(p, encoding="utf-8") as fh:
        data = json.load(fh)
    data["a"] = ("-" if data["a"][0] == "+" else "+") + data["a"][1:]
    with open(p, "w", encoding="utf-8") as fh:
        json.dump(data, fh)


def run(root):
    out = subprocess.run([sys.executable, os.path.join(root, "verify"), "--json"], capture_output=True, text=True,
                         env={**os.environ, "AVT_SOURCE_CACHE": os.environ.get("AVT_SOURCE_CACHE", "/mnt/data/avocado-troll-scratch/src")})
    return json.loads(out.stdout)


def main():
    failures = 0
    with tempfile.TemporaryDirectory(dir=os.environ.get("AVT_TMP")) as tmp:
        for n, (name, criterion, mutate) in enumerate(CASES):
            root = os.path.join(tmp, f"case{n}")
            shutil.copytree(ROOT, root, ignore=shutil.ignore_patterns(".git", ".campaign", "node_modules"))
            mutate(root)
            report = run(root)
            failed = sorted({f["criterion"] for f in report["summary"]["failures"]})
            caught = criterion in failed
            if criterion == "C":  # a sorry marked checked must not improve the verdict
                caught = caught and report["summary"]["verdict"] != "needs human data to be evaluated" or "C" in failed
            failures += not caught
            print(f"  {'caught' if caught else 'MISSED'}  {name}  (expected {criterion}; failed: {', '.join(failed) or 'nothing'})")
            shutil.rmtree(root)
    print(f"\n{len(CASES) - failures} of {len(CASES)} deliberate faults were caught.")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
