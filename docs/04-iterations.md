# Iteration log

Each iteration is: build or repair, run `./verify`, hand the result to the Dragon, log what it found. The stopping rule is in [02-success-criteria.md](02-success-criteria.md): stop when `./verify` passes and the Dragon has no open critical finding, or after five iterations.

## Iteration 0: research, criteria, review (2026-12-11)

- Read the primary sources for the 2026 results and for how the Claude Code team works ([01-research.md](01-research.md)).
- Main finding: no single 2026 theorem is yet a significant practical tool for a regular person. What the results show together is that finding was beyond people while checking stayed within reach. The project builds on that.
- Split the hypothesis into four claims. Three of them, and the word "significant" in the fourth, are facts about people.
- Wrote the success criteria before building, in prose and in AISP.
- Held the Council. It raised 24 objections; all were accepted ([03-council.md](03-council.md)). The largest change was to C3, which as first written measured only the worry the page is designed to ease and had no comparison group.
- Froze the criteria with the tag `criteria-frozen`.

## Iteration 1: build (2026-12-11)

**Built**

- `data/`: the counterexample's formulas and the construction of the order-668 grid, transcribed from the sources.
- `specs/facts.json`: 26 facts to compute, stated without their expected values.
- `kernel/kernel_a.py`, written by the main session, outside the repository until the second checker was finished.
- `kernel/kernel_b.mjs`, written by a separate agent that was given only the fact list, the data and an AISP brief. It was told not to read the first checker, the page, the ledger or the documents.
- `site/index.html`: the page, with its checking code in one block that does not touch the page.
- `proof/ledger.json` and `proof/sources.json`: 54 leaves and 17 fetched sources with hashes.
- `./verify`, `tools/page_core_test.mjs`, `tools/selftest.py`.

**What the checks found**

- The two checkers agreed on all 26 facts on the first comparison.
- The second checker's author reported 12 places where the fact list was ambiguous and said which reading it took. None changes a value. Two are worth knowing: "the three points are different" was read as the inputs, not the outputs; and the checker verifies a safety margin for rounding in Robin's inequality but does not prove that the margin is enough (see "Known soft spots").
- First run of the page's own code against the checkers: 32 of 33 tests passed. The failure was in the test, not the page: I had typed an expected divisor sum from memory and it was wrong. A separate computation in Python gave the right value, the page agreed with it, and the test now uses it. This is the project's own point in miniature: the unchecked number was the one I supplied.
- First run of `./verify`: A3 failed twice. One quoted sentence did not match its source because of how an accented letter was stored in the PDF; the verifier now normalises Unicode before comparing. Three numbers on the page were outside any tagged element; they are now tagged.
- I had drafted an exemption letting numbers in button captions and identifiers go untagged. That would have been a change to A3 after the freeze, so I removed the exemption and tagged those numbers instead. No amendment to the criteria has been made.
- Reading each source again in context changed five sentences on the page. Examples: one program I had called a kernel is a statement-matching tool; a quotation I had attributed to "a student" is now attributed by name; a description of what Alpöge did was closer to my paraphrase than to his words and now follows his words.
- `tools/selftest.py` breaks the project in 16 ways (a changed figure, an altered quotation, a weakened check, a removed disclosure, a `sorry` quietly marked as checked, and so on). `./verify` caught all 16.
- The page was opened in Chrome at desktop and phone widths. Every control was exercised: both Jacobian checks pass and fail as they should; all 222,778 row pairs check in a few milliseconds; a flipped cell is caught and located; the code recovers a row with 166 damaged cells; 5040 breaks Robin's limit and 10080 does not; the prime test answers for a 39-digit number. No sideways scrolling at 375 pixels.
- All 55 quoted sentences were confirmed a second time against freshly fetched copies of the sources.

**Interpretations made while building** (not changes to the criteria)

- Reading grade (A7) is computed over the page's prose. It leaves out formulas, the printed results of checks, form controls, and the list of credits, which are not sentences.
- A5's "tested range above 5040" is one million for the two checkers.
- Numbers below 100 are not required to be tagged (A3 says three or more digits).

**Known soft spots**

- A2 says "exact arithmetic". The Jacobian and grid facts are exact. Robin's inequality and the prime-count bound involve logarithms, which are computed in floating point. Both checkers confirm that no tested number comes within one part in a million of the limit, and floating-point error is about ten billion times smaller than that. This is an argument, not a computation.
- The Lean proof itself was not rebuilt here. This machine has about 2 GB of free memory and the check needs more than 80. The Riemann rung rests on published logs, cited with hashes, and the page says so.
- Statements about recent events rest on the sources fetched on 2026-12-11. Several are Wikipedia pages and one is a newsletter. Where a primary source existed, it was used.

**Search for earlier work of this kind**

Three web searches on 2026-12-11 (for an interactive page letting non-specialists check the order-668 matrix, the Jacobian counterexample or consequences of the Riemann proof; and for a ledger-and-verifier treatment of a claim about public trust) found none. That supports "no precedent found", which is weaker than "never done before". One search result pointed to a 2026 position paper from the University of Southampton arguing that formal verification is inadequate for building public trust in AI. I have not read it. It bears on H4 and on why C3 has to be measured.

**Tools and techniques not used, and why**

- The Workflow tool was not used: it needs the owner's explicit opt-in. Parallel agents were started one at a time instead.
- After the Council, I chose "Council complete" on the owner's behalf and did not start a Campaign Mode quest. The criteria and the Dragon cover what a quest would have added.
