#!/usr/bin/env python3
"""Scores real study answers against the thresholds fixed in docs/02-success-criteria.md (C1 to C7).

Input: a JSON Lines file, one participant per line. Each line is the text a participant copied out of
the page (or the comparison form), with these fields added by whoever runs the study:

    "arm"               "page" or "news"         which version the person saw
    "sentence_correct"  true / false             page arm: is their one-sentence answer right? (rated by a person)
    "followup"          "yes" / "no" / null      answer two weeks later; null if not reached
    "guardian_consent"  true                     young visitors (group "young-12-16") only: a parent or guardian agreed and sent
                                                 the answers. A row without it is left out and counted as left out.
    "reached_room_six"  false                    young visitors only: add a row with this, the group and the consent for each one
                                                 who began and sent nothing. A row copied from the page counts as having reached it.

A young visitor's row holds no name, no age (the group is the age band) and no free text beyond the two one-sentence answers.
The answer to "why does it matter?" is read and reported by a person. This script never reads it.

    python3 tools/study_analyze.py answers.jsonl
    python3 tools/study_analyze.py --selftest      runs on made-up rows to test this script; not results

This script never changes the ledger. A sorry is discharged by a person, by hand, citing the data file.
"""
import json
import statistics
import sys

MIN_N, MIN_MATH = 30, 10
MIN_YOUNG, MIN_GALLERY = 10, 3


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

    # A change is from before to after. On the page, "before" counts only if the page recorded that all three first questions were
    # answered before any room was left (pre_first, in answers of version 6 on): a "before" given after the pictures is not one.
    def changes(group, first=False):
        g = [r for r in group if complete(r, keys) and r["pre_worry"] >= 3 and (not first or r.get("pre_first") is True)]
        return {"n": len(g),
                "worry": mean([r["post_worry"] - r["pre_worry"] for r in g]),
                "hope": mean([r["post_hope"] - r["pre_hope"] for r in g]),
                "overall": mean([r["post_overall"] - r["pre_overall"] for r in g])}
    p, c = changes(page, first=True), changes(news)
    late = sum(1 for r in page if complete(r, keys) and r.get("pre_first") is not True)
    adequate = p["n"] >= MIN_N and c["n"] >= MIN_N
    backfire = p["n"] >= MIN_N and (p["worry"] >= 0.25 or p["overall"] <= -0.25)
    met = (adequate and not backfire
           and p["worry"] <= -0.5 and p["hope"] >= 0.5 and p["overall"] >= 0.5
           and (c["worry"] - p["worry"]) >= 0.3 and (p["hope"] - c["hope"]) >= 0.3 and (p["overall"] - c["overall"]) >= 0.3)
    out["C3"] = {"page": p, "news": c, "adequate": adequate, "backfire": backfire, "met": met, "left_out_before_not_first": late}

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

    # C6: at least 10 visitors aged 12 to 16, each with a guardian's consent; 80% reach room six; 60% get one task right;
    # the median answer to "This made me want to learn more mathematics" is 4 or more
    young_all = [r for r in rows if r.get("group") == "young-12-16"]
    young = [r for r in young_all if r.get("guardian_consent") is True]
    reached = [r for r in young if r.get("reached_room_six", True) is not False]
    right = [r for r in reached if any(v is True for v in (r.get("tasks_right") or {}).values())]
    learn = [r["post_learn"] for r in reached if complete(r, ["post_learn"])]
    med6 = statistics.median(learn) if learn else None
    ok6 = len(young) >= MIN_YOUNG
    out["C6"] = {"n": len(young), "left_out_no_consent": len(young_all) - len(young), "reach_rate": len(reached) / len(young) if young else None,
                 "task_rate": len(right) / len(young) if young else None, "median_learn": med6, "adequate": ok6,
                 "met": ok6 and len(reached) / len(young) >= 0.8 and len(right) / len(young) >= 0.6 and med6 is not None and med6 >= 4}

    # C7: at least 3 people who choose what a gallery shows; the median answer to "I would show this to our visitors" is 4 or more
    show = [r["post_show"] for r in rows if r.get("group") == "gallery" and complete(r, ["post_show"])]
    med7 = statistics.median(show) if show else None
    out["C7"] = {"n": len(show), "median_show": med7, "adequate": len(show) >= MIN_GALLERY, "met": len(show) >= MIN_GALLERY and med7 >= 4}

    hypothesis = ("C1", "C2", "C3", "C4", "C5")
    out["vision"] = ("met" if out["C6"]["met"] and out["C7"]["met"] else
                     "not met" if any(out[c]["adequate"] and not out[c]["met"] for c in ("C6", "C7")) else "undecided: at least one sample is too small")
    if all(out[c]["met"] for c in hypothesis):
        out["verdict"] = "hypothesis supported (provided ./verify also reports the constructive part proved)"
    elif out["C3"]["backfire"] or any(out[c]["adequate"] and not out[c]["met"] for c in ("C1", "C2", "C3", "C4", "C5")):
        out["verdict"] = "hypothesis not supported"
    else:
        out["verdict"] = "undecided: at least one sample is too small"
    return out


def selftest():
    def reader(arm, pw, ph, po, qw, qh, qo, sur=4, ok=True, fu="yes"):
        return {"group": "reader", "arm": arm, "pre_first": arm == "page", "pre_worry": pw, "pre_hope": ph, "pre_overall": po, "post_worry": qw,
                "post_hope": qh, "post_overall": qo, "post_surprise": sur, "sentence_correct": ok, "followup": fu,
                "checks_completed": {"rung1": True, "rung2": True, "rung3": False}}
    maths = [{"group": g, "post_agree": 4, "post_share": 4} for g in ("math-welcoming", "math-troubled") for _ in range(10)]
    good = [reader("page", 4, 2, 2, 3, 3, 3) for _ in range(30)] + [reader("news", 4, 2, 2, 4, 2, 2) for _ in range(30)] + maths
    assert analyse(good)["verdict"].startswith("hypothesis supported"), analyse(good)
    worse = [reader("page", 4, 3, 3, 5, 3, 3) for _ in range(30)] + [reader("news", 4, 2, 2, 4, 2, 2) for _ in range(30)] + maths
    r = analyse(worse)
    assert r["C3"]["backfire"] and r["verdict"] == "hypothesis not supported", r
    after_the_pictures = [dict(r, pre_first=False) if r.get("arm") == "page" else r for r in good]
    r = analyse(after_the_pictures)
    assert r["C3"]["page"]["n"] == 0 and r["C3"]["left_out_before_not_first"] == 30 and r["C3"]["met"] is False and r["verdict"].startswith("undecided"), r
    few = good[:12] + maths
    assert analyse(few)["verdict"].startswith("undecided"), analyse(few)
    no_gain_over_news = [reader("page", 4, 2, 2, 3, 3, 3) for _ in range(30)] + [reader("news", 4, 2, 2, 3, 3, 3) for _ in range(30)] + maths
    assert analyse(no_gain_over_news)["C3"]["met"] is False
    split = good[:60] + [{"group": "math-welcoming", "post_agree": 5, "post_share": 5}] * 10 + [{"group": "math-troubled", "post_agree": 2, "post_share": 2}] * 10
    assert analyse(split)["C4"]["met"] is False
    def young(learn=5, right=True, consent=True, reached=True):
        row = {"group": "young-12-16", "post_learn": learn, "tasks_right": {"lights": right, "voices": False, "ceiling": False}}
        if consent:
            row["guardian_consent"] = True
        return row if reached else {"group": "young-12-16", "guardian_consent": True, "reached_room_six": False}
    gallery = [{"group": "gallery", "post_show": 4}] * 3
    r = analyse(good + [young()] * 10 + gallery)
    assert r["C6"]["met"] and r["C7"]["met"] and r["vision"] == "met" and r["verdict"].startswith("hypothesis supported"), r
    assert analyse([young()] * 9 + gallery)["vision"].startswith("undecided")
    assert analyse([young(consent=False)] * 10)["C6"] == dict(analyse([])["C6"], left_out_no_consent=10)
    assert analyse([young()] * 7 + [young(reached=False)] * 3)["C6"]["met"] is False        # 70% reached room six
    assert analyse([young()] * 5 + [young(right=False)] * 5)["C6"]["met"] is False           # 50% got a task right
    assert analyse([young(learn=3)] * 10)["C6"]["met"] is False
    assert analyse([{"group": "gallery", "post_show": 3}] * 3)["vision"] == "not met"
    assert analyse(good)["verdict"].startswith("hypothesis supported") and analyse(good)["vision"].startswith("undecided")
    print("SELF-TEST ON MADE-UP ROWS. THESE ARE NOT RESULTS. The scoring rules behave as written: 14 of 14 cases.")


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
