#!/usr/bin/env python3
"""Checks that ./verify can fail.

Copies the project to a temporary folder, breaks one thing at a time, and confirms that ./verify
reports a failure in the expected criterion each time. A verifier that passes everything proves nothing.
Most of these faults were first used against the project by its independent reviewer.

    python3 tools/selftest.py            (about three minutes; set AVT_TMP to choose where copies go)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.environ.get("AVT_SOURCE_CACHE", "/mnt/data/avocado-troll-scratch/src")
PAGE, LEDGER = "site/index.html", "proof/ledger.json"


def edit(path, old, new):
    def apply(root):
        p = os.path.join(root, path)
        with open(p, encoding="utf-8") as fh:
            text = fh.read()
        if old not in text:
            raise AssertionError(f"selftest is out of date: {old[:50]!r} is not in {path}")
        with open(p, "w", encoding="utf-8") as fh:
            fh.write(text.replace(old, new, 1))
    return apply


def both(*steps):
    def apply(root):
        for s in steps:
            s(root)
    return apply


def ledger(change):
    def apply(root):
        p = os.path.join(root, LEDGER)
        with open(p, encoding="utf-8") as fh:
            data = json.load(fh)
        change(data, {l["id"]: l for l in data["leaves"]})
        with open(p, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False)
    return apply


def set_leaf(leaf_id, **fields):
    return ledger(lambda data, by: by[leaf_id].update(fields))


def says(leaf_id, old, new):
    def change(data, by):
        by[leaf_id]["says"] = [s.replace(old, new) for s in by[leaf_id]["says"]]
    return ledger(change)


def rekey(leaf_id, old, new):
    def change(data, by):
        by[leaf_id]["values"] = {(new if k == old else k): v for k, v in by[leaf_id]["values"].items()}
    return ledger(change)


def flip_sign(root):
    p = os.path.join(root, "data/hadamard668.json")
    with open(p, encoding="utf-8") as fh:
        data = json.load(fh)
    data["a"] = ("-" if data["a"][0] == "+" else "+") + data["a"][1:]
    with open(p, "w", encoding="utf-8") as fh:
        json.dump(data, fh)


def people_as_facts(data, by):
    for c in ("C1", "C2", "C3", "C4", "C5"):
        by[c].update(kind="fact", status="checked", check="A8")


def drop_c1(data, by):
    data["leaves"] = [l for l in data["leaves"] if l["id"] != "C1"]


def self_citation(root):
    p = os.path.join(root, "proof/sources.json")
    with open(p, encoding="utf-8") as fh:
        sources = json.load(fh)
    sources.append({"id": "own-notes", "title": "This project's own notes", "path": "docs/01-research.md"})
    with open(p, "w", encoding="utf-8") as fh:
        json.dump(sources, fh)
    ledger(lambda data, by: by["d_unverified"].update(sources=[{"src": "own-notes", "quote": "Finding"}]))(root)


HABIT_END = '<p class="habit" data-claim="habit.end">Ask a machine for an answer you can check.</p>'
HARD = " ".join(["Notwithstanding considerable epistemological uncertainty, institutional verification infrastructure necessitates multidisciplinary accountability, interoperability and proportionality considerations"] * 60) + "."
EASY = "You can use the same idea away from mathematics."
KERNEL_DEF = '<span data-define="kernel">kernel. A kernel knows the rules of logic and nothing else</span>'

CASES = [
    # ---- the page says something the ledger does not ----
    ("a figure on the page is changed (167 years to 168)", "A3", edit(PAGE, "had stood for 167 years", "had stood for 168 years")),
    ("a sentence with a figure is added outside any tag", "A3", edit(PAGE, HABIT_END, "<p>About 9,999 people do this.</p>" + HABIT_END)),
    ("a sentence with no figure is added outside any tag", "A3", edit(PAGE, HABIT_END, "<p>Experts agree that this always works.</p>" + HABIT_END)),
    ("a tag on the page names no leaf", "A3", edit(PAGE, 'data-claim="jac.open2"', 'data-claim="jac.nothing"')),
    ("the printed recipe is changed while the data stays right", "A3", edit(PAGE, "(1 + xy)(4 + 3xy)</span>", "(1 + xy)(5 + 3xy)</span>")),
    ("'the determinant is -2' becomes -3", "A3", edit(PAGE, "The determinant is −2 everywhere.", "The determinant is −3 everywhere.")),
    ("87 years becomes 97", "A3", edit(PAGE, "For 87 years", "For 97 years")),
    ("2.75 years becomes 9.75", "A3", edit(PAGE, "2.75 years", "9.75 years")),
    ("27 minutes 42 seconds becomes 7 minutes 2 seconds", "A3", edit(PAGE, "27 minutes and 42 seconds", "7 minutes and 2 seconds")),
    ("80 gigabytes becomes 8", "A3", edit(PAGE, "more than 80 gigabytes", "more than 8 gigabytes")),
    ("'eleven other sizes' becomes 'ninety'", "A3", edit(PAGE, "eleven other missing sizes", "ninety other missing sizes")),
    ("1.78 becomes 1.87", "A3", edit(PAGE, "about 1.78 times", "about 1.87 times")),
    ("'from 74' becomes 'from 14'", "A3", edit(PAGE, "from 74 up to one million", "from 14 up to one million")),
    ("a disclosure is reversed ('many mathematicians have read the proof')", "A3", edit(PAGE, "No mathematician has read the proof through.", "Many mathematicians have read the proof through.")),
    ("a disclosure is reversed ('studies show it works')", "A3", edit(PAGE, "Nobody knows yet whether a page like this changes how people feel about AI.", "Studies show that a page like this changes how people feel about AI.")),
    ("a quotation on the page is reversed ('no confidence')", "A3", edit(PAGE, '"full confidence"', '"no confidence"')),
    ("credit is reassigned on the page", "A3", edit(PAGE, "On 19 July 2026 Levent Alpöge posted the recipe above.", "On 19 July 2026 Shuhong Gao posted the recipe above, found alone and by hand.")),
    ("'10080 breaks it too' is added", "A3", edit(PAGE, "get close and still fall short.", "get close and still fall short. In fact 10080 breaks it too.")),
    # ---- the page and the ledger are changed together ----
    ("page and ledger both say 97 years (the checkers still compute 87)", "A3", both(edit(PAGE, "For 87 years", "For 97 years"), says("jac.story", "For 87 years", "For 97 years"), rekey("jac.story", "87", "97"))),
    ("page and ledger both change the line count (the quotation still says 17,374,215)", "A3", both(edit(PAGE, "It is 17,374,215 lines long", "It is 97,374,215 lines long"), says("rh.size", "17,374,215", "97,374,215"), rekey("rh.size", "17,374,215", "97,374,215"))),
    ("a quoted source sentence is altered in the ledger", "A3", edit(LEDGER, "No mathematician has read it through", "Every mathematician has read it through")),
    ("a leaf the page relies on is downgraded to sorry", "A3", set_leaf("had.flip", status="sorry")),
    ("a fact is marked checked on the strength of a made-up check", "A3", ledger(lambda data, by: (by["jac.open2"].pop("sources"), by["jac.open2"].update(status="checked", check="trust me")))),
    ("a fact cites the project's own notes", "A1", self_citation),
    # ---- data ----
    ("the grid data is corrupted (one sign in sequence a)", "A2", flip_sign),
    ("the recipe in the data file is changed", "A3", edit("data/jacobian.json", "(4+3*x*y)", "(5+3*x*y)")),
    # ---- self-contained ----
    ("the page calls the network", "A4", edit(PAGE, "var done = {", "fetch('https://example.com/x'); var done = {")),
    ("the page calls the network through a disguised name", "A4", edit(PAGE, "var done = {", "self['fet'+'ch']('https://api.example.com/v1/messages'); var done = {")),
    ("a second file is added to the artifact", "A4", lambda root: open(os.path.join(root, "site/extra.js"), "w").write("// extra")),
    ("a tracking image is added in capitals", "A4", edit(PAGE, "<footer", '<IMG SRC="https://example.com/pixel.gif" ALT=""><footer')),
    ("a video poster is loaded from elsewhere", "A4", edit(PAGE, "<footer", '<video poster="//example.com/p.png"></video><footer')),
    ("a link is given a tracking ping", "A4", edit(PAGE, '<a href="https://alpo.ge/remark.pdf">', '<a href="https://alpo.ge/remark.pdf" ping="https://example.com/ping">')),
    ("a style loads a remote image", "A4", edit(PAGE, "* { box-sizing: border-box; }", '* { box-sizing: border-box; } body { background-image: image-set("https://example.com/bg.png" 1x); }')),
    ("the page's own network ban is removed", "A4", edit(PAGE, '<meta http-equiv="Content-Security-Policy"', '<meta name="was-csp"')),
    # ---- the checks can fail ----
    ("the grid check in the page is weakened to accept anything", "A5", edit(PAGE, "if (2 * differ(P, i, j) !== n) { bad++;", "if (false) { bad++;")),
    ("the collision check stops comparing outputs", "A5", edit(PAGE, "var same = images.every(function (im) { return im.join(' ') === images[0].join(' '); });", "var same = true;")),
    ("the collision check compares only inputs A and B", "A5", edit(PAGE, "var same = images.every(function (im) { return im.join(' ') === images[0].join(' '); });", "var same = images[0].join(' ') === images[1].join(' ');")),
    ("the 'inputs differ' check looks only at the first two", "A5", edit(PAGE, "var distinct = new Set(keys).size === keys.length;", "var distinct = keys[0] !== keys[1];")),
    ("the grid button prints a stored result without checking", "A5", edit(PAGE, "res = Core.checkPairs(P), ms", "res = { pairs: 222778, bad: 0, first: [], perRow: [] }, ms")),
    ("every verdict on the page is forced to PASS", "A5", edit(PAGE, "function verdict(ok, text) {", "function verdict(ok, text) { ok = true;")),
    ("the Robin test can never report a number reaching the limit", "A5", edit(PAGE, "lines.push(r.breaks ? '<span class=\"fail\">REACHES THE LIMIT</span>  '", "lines.push(false ? '<span class=\"fail\">REACHES THE LIMIT</span>  '")),
    ("the prime test answers PRIME for everything", "A5", edit(PAGE, "r = Core.miller(n), ms", "r = { verdict: 'prime', top: 5 }, ms")),
    ("the million-number test prints a stored result", "A5", edit(PAGE, "s = Core.robinScan(N), ms", "s = { exceptions: [], countAbove: 0, maxAbove: [10080, 0.9858] }, ms")),
    ("a checking function is left in the page but no longer used by it", "A5", edit(PAGE, "var gap = Core.minDistance(Pclean),", "var gap = 334,")),
    # ---- honest about limits; plain and usable; carries over ----
    ("a required disclosure loses its tag", "A6", edit(PAGE, ' data-claim="d_unread"', "")),
    ("a required disclosure is refiled as an illustration", "A6", set_leaf("d_unread", kind="illustration", status="checked")),
    ("a jargon term loses its explanation", "A7", edit(PAGE, 'data-define="kernel"', "")),
    ("an explanation is hollowed out while the words stay", "A7", edit(PAGE, KERNEL_DEF, '<span data-define="kernel">kernel</span>. A kernel knows the rules of logic and nothing else')),
    ("the prose is made hard to read, in the page and the ledger", "A7", both(edit(PAGE, EASY, HARD), says("text.addsup", EASY, HARD))),
    ("a made-up control is added", "A7", edit(PAGE, "<footer", '<div id="fake" tabindex="0"></div><footer')),
    ("a handler is attached to something that is not a button", "A7", edit(PAGE, "$('jac-run').addEventListener('click', jacRun);", "$('jac-run').addEventListener('click', jacRun); $('jac-out').addEventListener('click', jacRun);")),
    ("a result is shown by colour alone", "A7", edit(PAGE, "lines.push(verdict(true, 'every pair of rows matches in exactly half its cells'));", "lines.push('<span class=\"pass\"></span>');")),
    ("the closing statement of the habit is removed", "A8", edit(PAGE, HABIT_END, "")),
    ("the closing statement of the habit is moved up into the first exhibit", "A8", both(edit(PAGE, HABIT_END, ""), edit(PAGE, '<p data-claim="jac.open2">', HABIT_END + '<p data-claim="jac.open2">'))),
    ("an everyday example is emptied, in the page and the ledger", "A8", both(
        edit(PAGE, "<strong>A travel plan.</strong> Ask for each leg with its times. Then add the times up yourself and look up one connection.", "x"),
        ledger(lambda data, by: by["ex.route"].update(says=["x"])))),
    # ---- the statements about people ----
    ("a sorry is quietly marked as checked", "C", set_leaf("C3", status="checked")),
    ("all five statements about people are refiled as checked facts", "C", ledger(people_as_facts)),
    ("a statement about people is deleted from the ledger", "C", ledger(drop_c1)),
    ("a sorry is marked measured with no answers file", "C", set_leaf("C2", status="measured", data="study/answers.jsonl", data_sha256="0" * 64)),
]
NEEDS_SOURCES = {"a quoted source sentence is altered in the ledger",
                 "page and ledger both change the line count (the quotation still says 17,374,215)"}


def run(root):
    out = subprocess.run([sys.executable, os.path.join(root, "verify"), "--json"], capture_output=True, text=True,
                         env={**os.environ, "AVT_SOURCE_CACHE": CACHE})
    return json.loads(out.stdout), out.returncode


def one(args):
    tmp, n, name, criterion, mutate = args
    root = os.path.join(tmp, f"case{n}")
    shutil.copytree(ROOT, root, ignore=shutil.ignore_patterns(".git", ".campaign", "node_modules", "__pycache__"))
    try:
        if mutate is not None:
            mutate(root)
        report, code = run(root)
    except Exception as e:  # noqa: BLE001
        return name, criterion, False, f"could not run: {e}"
    finally:
        shutil.rmtree(root, ignore_errors=True)
    failed = sorted({f["criterion"] for f in report["summary"]["failures"]} - {"B1"})
    if mutate is None:
        return name, criterion, not failed and code == 0, "failed: " + (", ".join(failed) or "nothing")
    caught = criterion in failed and code != 0 and report["summary"]["verdict"] == "incomplete"
    return name, criterion, caught, f"expected {criterion}; failed: {', '.join(failed) or 'nothing'}; exit {code}"


def main():
    have_sources = os.path.isdir(CACHE)
    cases = [c for c in CASES if have_sources or c[0] not in NEEDS_SOURCES]
    skipped = len(CASES) - len(cases)
    with tempfile.TemporaryDirectory(dir=os.environ.get("AVT_TMP")) as tmp:
        name, _, ok, detail = one((tmp, "base", "the project as it stands", "-", None))
        print(f"  {'passes' if ok else 'FAILS '}  {name}  ({detail})")
        if not ok:
            print("\nThe unbroken project does not pass, so the self-test means nothing. Fix that first.")
            return 1
        jobs = [(tmp, n, name, criterion, mutate) for n, (name, criterion, mutate) in enumerate(cases)]
        with ThreadPoolExecutor(max_workers=int(os.environ.get("AVT_JOBS", "6"))) as pool:
            results = list(pool.map(one, jobs))
    failures = 0
    for name, criterion, caught, detail in results:
        failures += not caught
        print(f"  {'caught' if caught else 'MISSED'}  {name}  ({detail})")
    print(f"\n{len(results) - failures} of {len(results)} deliberate faults were caught."
          + (f" {skipped} could not be tried here: they need the fetched sources." if skipped else ""))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
