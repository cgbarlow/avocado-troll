---
created: 2026-12-11
council-type: standalone
---

# Council Report

Subject: the plan and success criteria for avocado-troll, reviewed before building.

## Animal Perspectives

### Bear — Vision & Direction
- The brief asks for significant help; the plan delivers a page. The page is worth building only if a person leaves with a habit usable the next day: ask a machine for an answer that can be checked. State it at the top and the end, with everyday examples.
- The three exhibits are a ladder: check by hand (Jacobian), your device checks while you watch (Hadamard), you cannot check so who did and why believe them (Riemann). Build in that order.
- The finding that no single theorem is yet a useful tool is the strongest thing in the repo and should stay prominent.

### Cat — Risk & Scope
- C3 measures only the worry the page is designed to soothe. Measure overall feeling too, and state in advance that a rise in worry counts against the hypothesis.
- No control group. Add a comparison group reading a plain news summary.
- The Jacobian check has two halves: the collision and the determinant being −2 everywhere. Checking only the collision verifies half a counterexample.
- "People did not have to trust the machine" is too neat. Trust moved to small programs written several times over; the checks themselves ran on machines.
- The Hadamard data comes from a third party's notebook. The check proves it is a Hadamard matrix; that it is the authors' matrix is a citation.

### Owl — Process & Structure
- `./verify` must be runnable by a stranger: Python and Node, no packages, and CI on every push.
- The page's checking code must run outside a browser, in one block that touches no page elements, so `verify` executes exactly what the visitor runs.
- Commit the brief the second checker's author received, as evidence of independence.
- Missing: iteration log, Council disposition log, Dragon findings log, study protocol.

### Puppy — Opportunities & Momentum
- 5040 is the last number that breaks Robin's inequality. Let people watch it fail, then never win above it.
- Let them flip one square of the 668 grid and watch the check go red and name the row.
- Scale is the jaw-drop: years to read seventeen million lines, under half an hour to check them.
- One file that works on a phone can be sent to anyone, which is the only way real answers to the C questions will arrive.

### Rabbit — Resources & Stakeholders
- The people who decide C1 to C5 are absent. The only route to them is the repo's owner; give them something ready to send and a way to bring answers back.
- No Lean here and little free memory: the Riemann rung rests on published logs, to be cited with hashes.
- Name the people whose work is used.
- Phones, colour-blind readers and keyboard users must be able to do every check.

### Wolf — Cohesion & Balance
- The plan favours calming the public over the upset mathematician. Their points are true and belong on the page as content.
- The human is missing: who chose the target, what they still have to do, what they feel they lost.
- The Riemann rung risks becoming a wall of text.
- The ledger serves the page; the README should lead with the artifact.

## Consensus

Common themes: a ladder of trust; every check able to fail in front of the visitor; the sceptics' true points and the humans' role stated as facts; an explicit take-home habit.

Tensions: jaw-drop against hype (resolved by letting scale and failure speak without adjectives); significant help against small tools (the help is the habit, and its significance stays a `sorry`); honesty about what is not understood against calm (a calm that depends on omission is not worth measuring).

Assessment: the plan is the strongest honest reading available and the criteria are sound in shape, but C3 is self-serving as written and the unifying claim is under-built. Both are fixable before the freeze.

## Recommended Next Steps

1. Amend the criteria before freezing: C3 gains an overall-feeling item, a comparison group and a backfire rule; A5 names both halves of the Jacobian check; A6 gains disclosures on residual trust and on unreleased models and credit; add a criterion for the take-home habit.
2. Build the page as a three-rung ladder with visible failure at each rung.
3. Keep the checking code in one page-independent block; add CI; commit the second checker's brief.
4. Add the iteration, disposition, findings and study-protocol documents.
5. Freeze, then build.
