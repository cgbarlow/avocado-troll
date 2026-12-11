#!/usr/bin/env python3
"""Scores real study answers against the thresholds fixed in docs/02-success-criteria.md (C1 to C5).

Input: a JSON Lines file, one participant per line. Each line is the text a participant copied out of
the page (or the comparison form), with these fields added by whoever runs the study:

    "arm"               "page" or "news"         which version the person saw
    "sentence_correct"  true / false             page arm: is their one-sentence answer right? (rated by a person)
    "followup"          "yes" / "no" / null      answer two weeks later; null if not reached

    python3 tools/study_analyze.py answers.jsonl
    python3 tools/study_analyze.py --selftest      runs on made-up rows to test this script; not results

This script never changes the ledger. A sorry is discharged by a person, by hand, citing the data file.
"""
import json
import statistics
import sys

MIN_N, MIN_MATH = 30, 10


def mean(xs):
    return sum(xs) / len(xs) if xs else None


def complete(row, keys):
    return all(isinstance(row.get(k), (int, float)) for k in keys)


def analyse(rows):
    out = {}
    readers = [r for r in rows if r.get("group") == "reader"]
    page = [r for r in readers if r.get("arm") == "page"]
    news = [r for r in readers if r.get("arm") == "news"]

    # C1: at least 30; at least 80% complete two of three checks and give a correct sentence
    def did_two(r):
        return sum(bool(v) for v in (r.get("checks_completed") or {}).values()) >= 2
    c1 = [r for r in page if r.get("sentence_correct") is not None]
    rate = mean([1.0 if (did_two(r) and r["sentence_correct"]) else 0.0 for r in c1])
    out["C1"] = {"n": len(c1), "rate": rate, "adequate": len(c1) >= MIN_N,
                 "met": len(c1) >= MIN_N and rate >= 0.8}

    # C2: median surprise of 4 or more
    s = [r["post_surprise"] for r in page if complete(r, ["post_surprise"])]
    med = statistics.median(s) if s else None
    out["C2"] = {"n": len(s), "median": med, "adequate": len(s) >= MIN_N, "met": len(s) >= MIN_N and med >= 4}

    # C3: among those who began at 3 or more on worry
    keys = ["pre_worry", "pre_hope", "pre_overall", "post_worry", "post_hope", "post_overall"]

    def changes(group):
        g = [r for r in group if complete(r, keys) and r["pre_worry"] >= 3]
        return {"n": len(g),
                "worry": mean([r["post_worry"] - r["pre_worry"] for r in g]),
                "hope": mean([r["post_hope"] - r["pre_hope"] for r in g]),
                "overall": mean([r["post_overall"] - r["pre_overall"] for r in g])}
    p, c = changes(page), changes(news)
    adequate = p["n"] >= MIN_N and c["n"] >= MIN_N
    backfire = p["n"] >= MIN_N and (p["worry"] >= 0.25 or p["overall"] <= -0.25)
    met = (adequate and not backfire
           and p["worry"] <= -0.5 and p["hope"] >= 0.5 and p["overall"] >= 0.5
           and (c["worry"] - p["worry"]) >= 0.3 and (p["hope"] - c["hope"]) >= 0.3 and (p["overall"] - c["overall"]) >= 0.3)
    out["C3"] = {"page": p, "news": c, "adequate": adequate, "backfire": backfire, "met": met}

    # C4: two groups of mathematicians
    def group(name):
        g = [r for r in rows if r.get("group") == name and r.get("arm", "page") == "page" and complete(r, ["post_agree", "post_share"])]
        return {"n": len(g), "agree": mean([r["post_agree"] for r in g]), "share": mean([r["post_share"] for r in g])}
    w, t = group("math-welcoming"), group("math-troubled")
    adequate4 = w["n"] >= MIN_MATH and t["n"] >= MIN_MATH
    met4 = (adequate4 and w["agree"] >= 4 and t["agree"] >= 4
            and abs(w["agree"] - t["agree"]) < 1 and abs(w["share"] - t["share"]) < 1)
    out["C4"] = {"welcoming": w, "troubled": t, "adequate": adequate4, "met": met4}

    # C5: at least 30% yes among those reached two weeks later
    f = [r["followup"] for r in page if r.get("followup") in ("yes", "no")]
    yes = mean([1.0 if x == "yes" else 0.0 for x in f])
    out["C5"] = {"n": len(f), "yes_rate": yes, "adequate": len(f) >= MIN_N, "met": len(f) >= MIN_N and yes >= 0.3}

    if all(out[c]["met"] for c in out):
        out["verdict"] = "hypothesis supported (provided ./verify also reports the constructive part proved)"
    elif out["C3"]["backfire"] or any(out[c]["adequate"] and not out[c]["met"] for c in ("C1", "C2", "C3", "C4", "C5")):
        out["verdict"] = "hypothesis not supported"
    else:
        out["verdict"] = "undecided: at least one sample is too small"
    return out


def selftest():
    def reader(arm, pw, ph, po, qw, qh, qo, sur=4, ok=True, fu="yes"):
        return {"group": "reader", "arm": arm, "pre_worry": pw, "pre_hope": ph, "pre_overall": po, "post_worry": qw,
                "post_hope": qh, "post_overall": qo, "post_surprise": sur, "sentence_correct": ok, "followup": fu,
                "checks_completed": {"rung1": True, "rung2": True, "rung3": False}}
    maths = [{"group": g, "post_agree": 4, "post_share": 4} for g in ("math-welcoming", "math-troubled") for _ in range(10)]
    good = [reader("page", 4, 2, 2, 3, 3, 3) for _ in range(30)] + [reader("news", 4, 2, 2, 4, 2, 2) for _ in range(30)] + maths
    assert analyse(good)["verdict"].startswith("hypothesis supported"), analyse(good)
    worse = [reader("page", 4, 3, 3, 5, 3, 3) for _ in range(30)] + [reader("news", 4, 2, 2, 4, 2, 2) for _ in range(30)] + maths
    r = analyse(worse)
    assert r["C3"]["backfire"] and r["verdict"] == "hypothesis not supported", r
    few = good[:12] + maths
    assert analyse(few)["verdict"].startswith("undecided"), analyse(few)
    no_gain_over_news = [reader("page", 4, 2, 2, 3, 3, 3) for _ in range(30)] + [reader("news", 4, 2, 2, 3, 3, 3) for _ in range(30)] + maths
    assert analyse(no_gain_over_news)["C3"]["met"] is False
    split = good[:60] + [{"group": "math-welcoming", "post_agree": 5, "post_share": 5}] * 10 + [{"group": "math-troubled", "post_agree": 2, "post_share": 2}] * 10
    assert analyse(split)["C4"]["met"] is False
    print("SELF-TEST ON MADE-UP ROWS. THESE ARE NOT RESULTS. The scoring rules behave as written: 5 of 5 cases.")


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    if sys.argv[1] == "--selftest":
        selftest()
        return 0
    with open(sys.argv[1], encoding="utf-8") as fh:
        rows = [json.loads(line) for line in fh if line.strip()]
    print(json.dumps(analyse(rows), indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
