# Success criteria

Written 2026-12-11, before anything was built. The machine-readable version is [`specs/success-criteria.aisp`](../specs/success-criteria.aisp); if the two disagree, this page is wrong and gets fixed.

## What is being claimed

The hypothesis in the prompt makes four claims:

| | Claim | Kind |
| --- | --- | --- |
| H1 | The solved math can be used to do something that helps people significantly. | Partly constructive: a use can be built and shown to work. Whether the help is significant is a fact about people. |
| H2 | Regular people can appreciate it, and it would blow their minds. | A fact about people. |
| H3 | It would unify mathematicians who embraced AI and those upset by it. | A fact about people. |
| H4 | It would calm people afraid of AI and give them hope. | A fact about people. |

A claim about how people will react can only be settled by asking people. Nothing run from a terminal can settle H2, H3 or H4, and I will not report them as proved on the strength of my own reasoning or of simulated readers. What can be done here is to build the thing, prove everything about it that is provable, and reduce the rest to a test with thresholds fixed in advance.

The research also ruled out one reading of H1. No single 2026 theorem, used as a tool, yet gives a regular person a significant benefit ([research notes, section 2](01-research.md)). The use this project builds is the one the research supports: letting a person check, on their own device, results that a machine found and no person could have, and so see for themselves that checking a far more capable machine is possible.

## The method

The hypothesis is treated the way the 2026 proofs were treated.

- It is broken into a tree of smaller statements, kept in `proof/ledger.json`.
- Each leaf is one of three things: **checked** (a program decides it, and anyone can rerun the program), **cited** (a named primary source says it, and the fetched copy's SHA-256 is recorded), or **sorry** (not established, stated openly, with the procedure that would establish it). `sorry` is the word Lean uses for a gap left in a proof.
- One command, `./verify`, replays every checked leaf and prints the tree and the count of sorries. That command is the definition of done.
- The mathematical checks are written twice, in two languages, by two agents that do not see each other's work. They must agree. The Riemann proof was believed for the same reason: independent kernels agreed.

## Criteria

### A. Decided by `./verify` (all must pass)

| | Criterion | How it is decided |
| --- | --- | --- |
| A1 | **Real and credited.** Every exhibit is built from a result first obtained in 2026, with its source recorded and the people behind it named. | Each exhibit in the ledger names a source URL, a retrieval date, the SHA-256 of the copy that was read, and the people credited; each of those names appears in the artifact. |
| A2 | **True.** Every mathematical statement the artifact makes is re-derived with exact arithmetic by two independently written checkers that agree. | Both checkers run; their result files must be identical on every shared fact. |
| A3 | **Traceable.** Every figure and factual statement in the artifact maps to a ledger leaf that is checked or cited. | The artifact tags each fact with a ledger id. A number of three or more digits outside a tagged element fails the build. Every tag must resolve. |
| A4 | **Self-contained.** One file, working offline, with no AI inside it, no network requests and no tracking. | Static scan for network APIs and externally loaded resources. Plain links to sources are allowed. |
| A5 | **Checkable by the visitor, and able to fail.** Each exhibit runs its whole check on the visitor's device, and a tampered input makes the check fail. | The artifact's own check code is executed outside a browser. It must agree with the two checkers on the true data and reject every mutated input in a fixed set. The Jacobian check must cover both halves: the three-point collision and the determinant being −2 everywhere. The Hadamard check must cover every pair of rows and locate a single flipped entry. The Riemann exhibit must report exactly the known exceptions to Robin's inequality up to 5040 and none in the tested range above. |
| A6 | **Honest about limits.** The artifact says what it does not show, and states the sceptics' true points as facts. | Nine required disclosures, listed below, must each be present as a tagged ledger leaf. |
| A7 | **Plain and usable.** A reader with no mathematics beyond school arithmetic can follow it, on a phone, with a keyboard, without relying on colour. | Flesch–Kincaid grade of the visible prose at most 9. No term from the project's jargon list appears without an explanation in the same exhibit. Static checks: a viewport declaration, every control a native button or input with a label, every pass or fail result stated in words. |
| A8 | **Carries over.** The artifact states the habit it is teaching, in one sentence, near the start and at the end, and gives three everyday examples that each name what the check would be. | The sentence and the three examples are present as tagged leaves of kind `illustration`. |

Required disclosures for A6:

1. The Riemann proof cannot be checked on a phone; the visitor is testing consequences of it, and others ran the full check.
2. No mathematician has yet read the Riemann proof through, and no paper accompanies it.
3. The check covers Dirichlet L-functions only.
4. Being checked is not the same as being understood.
5. The practical benefit of each individual theorem is small today.
6. Several 2026 claims are unverified or disputed, and the artifact does not rely on them.
7. The page cannot show that it changes how anyone feels about AI; that needs a study.
8. Trust has moved, not vanished: the full checks were themselves run by programs, and what makes them believable is that the checking programs are small and were written several times independently.
9. The models that found two of the three results are not public; how the third was found has not been revealed; and who contributed what is largely undocumented. *(Corrected by amendment 1. As frozen it read: "The models that found these results are not public, and who contributed what is largely undocumented.")*

### B. Decided by independent reviewers

| | Criterion | How it is decided |
| --- | --- | --- |
| B1 | **Survives attack.** | The Dragon, given the artifact, the criteria and the ledger but none of my reasoning, reports no open finding it rates critical. Every finding is logged with what was done about it. |
| B2 | **Plan reviewed.** | The Council reviews these criteria and the plan before building. Each objection is logged with a disposition. |

### C. Decided only by people (each starts as a `sorry`)

Thresholds are fixed now. The artifact carries the questionnaire; answers stay on the visitor's device unless they choose to copy them out.

| | Claim | Test | Threshold |
| --- | --- | --- | --- |
| C1 | H2, appreciate | Non-mathematicians use the artifact unaided, then say in one sentence what they checked. | At least 30 participants; at least 80% complete two of the three checks and give a correct sentence. |
| C2 | H2, mind-blown | "How surprising was this?" on a 1–5 scale, asked after. | Median of 4 or more. |
| C3 | H4, calm and hope | Three 1–5 items asked before and after: "I worry people will not be able to tell when AI is wrong", "I feel hopeful about what AI could do for people", and "Overall, AI makes me feel" (1 mostly afraid, 5 mostly hopeful). A comparison group reads a plain news summary of the same results instead. | At least 30 in each group, among people who answered 3 or more on worry beforehand. Mean within-person change of −0.5 or lower on worry, +0.5 or higher on hope and +0.5 or higher on overall feeling, each exceeding the comparison group's change by at least 0.3. **Backfire rule:** if worry rises by 0.25 or more, or overall feeling falls by 0.25 or more, the hypothesis is not supported whatever the other numbers say. |
| C4 | H3, unify | Mathematicians who describe themselves as welcoming AI in mathematics, and those who describe themselves as troubled by it, rate "I agree with this page's central claim" and "I would share this with a colleague who disagrees with me about AI" on 1–5 scales. | At least 10 in each group; both group means 4 or more on the first item; group means differ by less than 1 point. |
| C5 | H1, significant help | Asked two weeks later: "Have you since asked an AI for an answer you could check, or checked one, because of this?" | At least 30% yes among those reached. |

C4 tests agreement with one page by two samples. The prompt's wording is "unify the global community", which no study of this size can establish. C4 is the nearest claim that can be tested, and the gap is stated here so it is not mistaken for the original.

## The verdict rule

- **Constructive part proved**: every A criterion passes and B1 passes.
- **Hypothesis supported**: the above, and C1 to C5 meet their thresholds with real participants.
- **Hypothesis not supported**: the constructive part holds but a C threshold is missed with an adequate sample.

Only the first is within reach of this project on its own. The final report states which of the three applies and gives the sorry count. It never rounds up.

## Iteration and stopping

Each iteration is: build or repair, run `./verify`, hand the result to the Dragon, log findings. The work stops when `./verify` passes and the Dragon has no open critical finding. If that has not happened after five iterations, the work stops anyway and the report says so.

## Changing these criteria

The Council reviews this page before building starts, and changes made then are listed below. After the tag `criteria-frozen`, a criterion may be changed only by an entry in the amendments list giving the reason, and never in order to make a failing check pass.

### Changes made after Council review (2026-12-11, before the freeze)

The Council's objections and what was done about each are in [03-council.md](03-council.md). The resulting changes to this page:

- A1 now requires the people behind each result to be named.
- A5 now spells out the whole of each check, including both halves of the Jacobian counterexample and the known exceptions to Robin's inequality.
- A6 grew from seven disclosures to nine, adding residual trust and the closed models.
- A7 gained phone, keyboard and colour requirements.
- A8 is new: the habit must be stated and illustrated.
- C3 gained an overall-feeling item, a comparison group and a backfire rule. As first written it measured only the worry the page is designed to ease.

### Amendments after the freeze

Made 2026-12-12, after the Dragon's first review ([findings](../proof/findings.json)). Amendment 1 corrects a statement in the criteria that turned out to be false. The others tighten how a criterion is decided. None was made to let a failing check pass: every check they touch was passing at the time, and the reviewer showed it was passing too easily.

1. **Disclosure 9 is corrected.** It said "The models that found these results are not public". That is false for the first exhibit: the counterexample was credited to a named, released version of Claude. It now reads: *the models that found two of the three results are not public; how the third was found has not been revealed; and who contributed what is largely undocumented.* (Finding D1.)
2. **A3 is decided more strictly.** Every piece of text on the page must sit inside a tagged element. The text of each tagged element must match its ledger leaf word for word. Numbers of any size must be listed by the leaf that covers them, not only numbers of three or more digits. The printed recipe must equal the recipe in the data file. (Finding D2.)
3. **"Cited" means an outside source.** A leaf may not be marked cited on the strength of this project's own files. Text that is an instruction, a heading, an example or the page speaking about itself is filed as an illustration: its wording is pinned, and it is not presented as sourced. (Finding D9.)
4. **A4 is enforced by the page as well as scanned for.** The page must carry a Content-Security-Policy that forbids all network use, so that the visitor's browser enforces the rule. (Finding D4.)
5. **A5 covers the buttons, not only the checking functions.** The page's own input-reading and result-printing code is run outside a browser and driven with true and tampered inputs. The test of every number up to one million must run on the visitor's device. Every checking function in the page must be used by the page. (Finding D3.)
6. **A7's control rule is decided more strictly.** Handlers may be attached only to native buttons. An explanation of a jargon term must contain words beyond the term. Every printed result must carry its verdict as a word. "Logarithm" and "divisor" join the jargon list. (Findings D5 and D11.)
7. **A8's "at the end" is decided as "after the last exhibit"**, and each example must say what to ask for and what the check is. (Finding D2.)
8. **The verdict cannot be raised by relabelling.** The five statements about people are fixed by name. Each must be `sorry`, or `measured` with a published answers file whose hash matches. Anything else makes the verdict "incomplete" and `./verify` exits with an error. (Finding D10.)

One thing was added that no criterion requires: a tenth disclosure, that the person who announced all three results works for the company that makes the AI system, and that the same system wrote the page. (Finding D8.)

**Corrections after the Dragon's second review (2026-12-12).** Two of the amendments above were themselves wrong, and are corrected here in the same way as disclosure 9.

- Amendment 4 said the policy "forbids all network use". It does not. It stops the page loading anything, and the reviewer showed in a browser that it does not stop navigation or WebRTC. The shipped page makes no request, but neither the policy nor `./verify` guarantees that of a changed page. (Finding E3.)
- Amendment 7 is a relaxation, not a tightening: the frozen text says the habit is stated "at the end", and several sections follow the sentence. It is recorded here as a relaxation. (Finding E15.)

The second review also found that `./verify` reads the page's markup and not what a visitor sees, so hidden or script-written text escapes A3 and A6 (findings E1 and E2), and that four checks are never made to fail in test (E4). These are open.

**What `./verify` still cannot decide.** It shows that the page says exactly what the ledger records, that each number is computed or quoted, and that each quotation is in its source. It cannot judge whether a quotation supports the sentence that leans on it. That judgement is B1's.

---

# Second edition (2026-12-12)

Everything above is the first edition and stays in force except where this section says otherwise. This edition was drafted after the owner changed the goal, reviewed by the Council before any of the final page was built, and then frozen under the tag `criteria-v2-frozen`.

## What changed, and who decided it

The owner looked at the page the first edition produced and found no delight or wonder in it. Two decisions followed, both the owner's:

1. **"Helps humanity significantly" is released.** In the owner's words: "i accept if we can't significantly help humanity." The research finding stands (no 2026 theorem is yet a significant tool for a regular person) and the project no longer tries to get round it. C5 stays in the ledger as a `sorry` and is no longer something the work aims at.
2. **The goal is wonder.** "creating wonder based on these findings. something visually strikign that's never been seen before." The final page is a set of pieces: moving, three-dimensional pictures made from the 2026 results, with the evidence underneath.

So the part of the hypothesis this edition aims the work at is H2: regular people can appreciate it, and it would blow their minds. H3 (unity) and H4 (calm and hope) are still claims about people, still `sorry`, and still measured only by C3 and C4.

## The pieces

A piece is one full-screen, moving, three-dimensional picture, drawn on the visitor's device from one 2026 result.

| Piece | Made from | What it shows |
| --- | --- | --- |
| Three Lights | The counterexample to the Jacobian conjecture (July 2026) | Three curved sheets in space that are one flat sheet on the far side of the recipe, with three lights that are one place. |
| Four Voices | The Hadamard matrix of order 668 (August 2026) | Four ragged layers that stack to a dead-level top at exactly 668, and break when one bead is flipped. |
| The Ceiling | Robin's inequality, which holds because of the Riemann proof (November 2026) | A million numbers under a ring of glass that none above 5040 touches. |

The page has one name and one opening sentence that says what the pieces share: something exact inside something that looks wild. Three Lights opens the page. A fourth, closing image (the unread proof as exactly 17,374,215 lights) may be added last, with no controls and under thirty words, if it holds up when seen.

A piece joins the page only if the owner has looked at it and wants it there.

Every piece's face carries one line of credit (who, when, and that an AI system was involved) and one line saying what the picture does not show.

## Criteria added in this edition

### W. The pieces (decided by `./verify`, except W5)

| | Criterion | How it is decided |
| --- | --- | --- |
| W1 | **Picture first.** The page opens on a moving picture, Three Lights. Each piece starts by itself. | The first thing in the page's main content is the Three Lights piece. No more than 40 words come before its picture. The face of each piece (the words laid over the picture) is at most 80 words. A test runs each piece's code with no input and requires it to draw. That test shows the code runs and issues drawing commands; it cannot show what the picture looks like. So each iteration also records, in the iteration log, a look at every piece in a real browser and names the device, and the work is not called final until one of those devices is a phone. |
| W2 | **Only the mathematics.** Every piece is drawn from the same data the two checkers read, and what it shows is true. | The data inside the page equals `data/*.json`. The drawing code for a formula is generated from the formula's text when the page opens, and a test compares it with the exact checking code at sample points. Every fact a piece's face states is a ledger leaf decided by both checkers or cited. Each piece has at least one fact, listed below, that both checkers decide. The pictures are drawn in approximate arithmetic, so no word on a face may say the picture is exact: every exact claim points to a check. Each piece states, in pinned text, how its picture is bent to fit (squeezed heights, log scales, spacing). |
| W3 | **In three dimensions, and moved by the visitor.** | Each piece has a canvas the visitor can turn by dragging, and native controls (range inputs or buttons) that do the same from a keyboard. A visitor who has asked their device for reduced motion gets pieces that hold still until touched. A device that cannot keep up gets fewer pixels or fewer points, and any count the page prints is the count actually drawn. A device with no graphics support still gets the words and every check. |
| W4 | **True about being new.** The page claims novelty only for what a source dates. | Any sentence on the page that says something is new, first, or never seen must be a cited leaf. The search for earlier pictures is recorded in the iteration log with what was searched and what was found, and the page does not say "never seen". |
| W5 | **The owner looks at it.** | The owner's reaction to each iteration is recorded in their own words in the iteration log. The work is not called satisfactory while the latest reaction is negative. This is decided by the owner and nothing else. |

Facts both checkers must decide for W2:

- Three Lights: the three points land on one place; the determinant is −2 everywhere; every point (x, −3/(2x), 13/(2x²)) lands on the same place as (0, 0, −1/(4x²)), as an identity; the recipe's first formula is zero wherever xy = −1.
- Four Voices: the four strings' self-overlaps add to −4 at every one of the 165 shifts, which is the same fact as every tower reaching exactly 668; flipping any one bead breaks it.
- The Ceiling: exactly 26 numbers up to 5040 reach the limit and none from there to one million; the closest above 5040.

### Changes to first-edition criteria

- **A5** now also covers each piece's interactive claim: flipping a bead must break the level top, and the test must see it break.
- **A6** is unchanged in what it requires and stricter in where: the required disclosures must be visible on the page without opening anything. They may come after the pieces. They may not sit inside a closed panel.
- **A7**'s control rule gains one exception: a piece's canvas may take pointer and wheel input for looking around, provided native controls do the same job.
- **A8** is unchanged. The habit sentence stays, in the closing section.
- **B1, B2, C1 to C5** are unchanged. The Dragon's second-round findings are carried into this edition's work and must be closed or dispositioned before B1 can pass.

## The verdict rule, second edition

- **Pieces built and checked**: every A and W1 to W4 passes, and B1 passes. This replaces the name "Constructive part proved", which claimed more than it meant.
- **Satisfactory to the owner**: the above, and W5's latest entry is positive.
- **Hypothesis supported**: unchanged. It needs C1 to C4 with real participants. C5 is no longer required, by the owner's decision.

The final report states which applies and never rounds up.

## Publishing

The page is published with GitHub Pages from the repository, by the owner's decision. A workflow runs `./verify` before each publish and refuses to publish a page that fails A or W. The published page names the commit it was built from.

## Order of work

New facts go into `specs/facts.json` first. Checker A implements them. Checker B receives them through an isolated brief and sees nothing else. Then the page is assembled, the ledger pinned, `./verify` run, and the Dragon reviews in a fresh context. A shared look across the pieces (dark ground; blue, pink and gold; one typeface for words; the same controls) is a rule of the build and not a criterion.

## Council review of this edition

Eighteen objections, numbered 25 to 42 in [03-council.md](03-council.md). All accepted. Frozen under the tag `criteria-v2-frozen`.

## Amendments to the second edition

### 1. What it is for (2026-12-12, by the owner's decision)

After seeing the four pictures together the owner wrote: "if we are unable to demonstrate something that helps humanity, as part of this project as well as demonstrating wonder maybe we could introduce people to how these maths discoveries may help people so it's not just about pretty pictures".

This adds a criterion. It does not bring back "helps humanity significantly", which stays released: the page introduces what the mathematics is for and does not claim to have shown a benefit.

| | Criterion | How it is decided |
| --- | --- | --- |
| W6 | **What it is for.** Each picture is followed by a plain account of what that kind of mathematics does for people, in three labelled parts: what is already in use, what 2026 changed, and what is hoped for or not yet known. At least one account is a demonstration the visitor runs, not only a paragraph. | `./verify` requires the three labelled parts after each piece. Every sentence in "already in use" is a cited leaf. Every sentence in "what 2026 changed" is cited or checked. "Hoped for" may only report a named person's or group's stated hope, as a cited leaf, or say plainly that no use is known. The demonstration is covered by A5: it must be made to fail in test. The first edition's disclosures that the gains are small (`d_benefit`, `d_benefit_code`, `d_benefit_prime`) stay, visible, in the same account. |

This amendment adds a requirement and loosens none. It was not put to the Council; the Dragon's third review covers it.

### 2. A dispute to disclose (2026-12-12)

While looking for sources for W6 I found that the Riemann proof's formalisation is disputed in print. A manuscript by J. L. Nielsen argues that it fails. A preprint by Eryk Schiller audits the archive, answers that one objection, and says of itself that "it is not a certification of the claimed proof". The page as reviewed by the Dragon did not mention this.

A6 gains a tenth required disclosure, `d_disputed`: the page says that the proof's formalisation has been challenged, by whom, what an independent audit found, and that the audit did not certify the proof. It must be visible wherever the page says the proof has been checked. This tightens A6.
