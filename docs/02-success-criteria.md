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

### 3. How W6 is decided, made exact (2026-12-12)

Two things in amendment 1 could not be applied as written.

- **Where nothing was found.** "Every sentence in 'already in use' is a cited leaf" cannot hold for the one result with no use: nobody publishes a statement that a recipe is unused. For Three Lights that part says "Nothing. We looked for a use of this recipe and found none." It is the page reporting its own search, a pinned sentence, and it is the only uncited sentence allowed in an "in use today" part. The search itself is in the iteration log. `./verify` names that one leaf and refuses any other.
- **The demonstration sits in "in use today".** Its instructions and receipt are checked leaves, tested under A5, not cited ones. `./verify` allows a checked leaf in that part only inside the demonstration.

The middle part is headed "What the result changed" on the page, not "what 2026 changed". The accounts may not be folded into a closed panel. `./verify` decides W6 under its own name.

### 4. Words under the pictures, not over them (2026-12-12)

W1 speaks of "the words laid over the picture" and the pieces table of a "full-screen" picture. Neither is true of the page as built. After the Dragon's second review, `./verify` refuses every style that can lay one thing over another or move it (no positioning, no transforms, no layers), because each is a way to hide a sentence the ledger says is visible. I kept that rule and changed the layout: each picture is a full-width block, and its face is the block of words directly under it.

So in W1, "face" means the words directly under a picture, and the limits are unchanged: at most 80 words, under 30 for the closing image, at most 40 words before the first picture. The words counted before the first picture are those a visitor meets without opening anything: the page's name, its opening sentence and the one-line label of the study panel. This loosens nothing that is counted. It does give up the full-screen look, and the owner has not yet seen the result.

### 5. How W4 reads "cited" (2026-12-12)

W4 says a sentence that calls something new "must be a cited leaf". Some such sentences are `checked` leaves that also carry outside quotations (the credit lines: a checker decides the number, a source dates the result). `./verify` therefore requires that the leaf carries at least one outside quotation, whatever its status. One first-edition sentence, "So the new grid is a small gain, not a new tool for daily life", used the word with no quotation behind it. It now reads "So this grid is a small gain, not a tool that changes daily life."

### 6. The verdict names in `./verify` (2026-12-12)

`./verify` now prints the second edition's names. Exit 0 reads "pieces built and checked" and needs every A criterion, W1 to W4, W6, C and B1. W5 is printed, with the owner's latest recorded words from `proof/owner.json`, and is never decided by the program.

### 7. Why it matters (2026-12-12, by the owner's decision)

The owner asked whether anything in the project or its criteria helps a regular person see the importance and meaning of these demonstrations. The honest answer was "partly": the page gave ages, one sentence of standing for one result, and what each result is used for, and no criterion required more. Asked whether to add one, the owner answered "yes".

| | Criterion | How it is decided |
| --- | --- | --- |
| W7 | **Why it matters.** Each picture's account opens with why people cared about the question: who, for how long, what rode on it. The page carries one short passage on what it means that a machine found these answers and a person can check them, built from named people's published words, at least one of them a worry or a criticism, and saying where the comfort of checking stops. | `./verify` requires a first part, "Why people cared", in each account, every sentence a cited leaf, and the passage with every sentence cited except its headings and one sentence marked as the page's own view. It cannot judge whether a worry is fairly stated: that is for the Dragon. The study gains one question, "In one sentence, why does it matter?". It adds no threshold: the answers are read and reported, never scored, and C1 to C5 are unchanged. |

This adds a requirement and loosens none. Not yet built when this entry was written.

---

# Third edition (2026-12-12): the gallery

Everything above stays in force except where this section says otherwise. This edition was drafted after the owner saw the four pictures on one scrolling page, and it is put to the Council before anything in it is built. It is frozen under the tag `criteria-v3-frozen` once the Council's objections are answered.

## What changed, and who decided it

Two messages from the owner, in full but for one clause about the owner's family, which is left out of this public copy and marked.

> Ok based on everything so far my vision for this is getting clearer. what we are looking for is an interactive, full screen, guided experience, something you might expect to see in one of the top art and science galleries in the world in 2027. It will absolutely blow gallary patrons away, people will be talking about this for years to come. each of the visual experiments you've created will be one full screen experience, with a seamless transition from one to the next, when the user is ready. all of the rich detail and information and is available for the user to drill into and learn more if they wish. we can also learn more on human side of things, who the mathematicians are or were, what drove them, and the meaning behind their work. [a clause is left out of this public copy] we want to encourage the next generation and fill them with wonder and inspire them to learn. ensure the criteria reflects all this.

> i know we have pivoted twice but i don't want to lose the spirit of the original brief, ultimately we do want all of this to benefit humanity in a practical sense

Five decisions follow. All are the owner's.

1. **The form is a guided experience, not a document.** One room at a time, each filling the screen, the visitor moving on when ready.
2. **Depth is offered, never imposed.** Everything the first two editions put on the page stays, one step below the pictures.
3. **The people come in.** Who asked these questions, who answered them, what drove them, and what their work means.
4. **The visitor in mind is fourteen and likes mathematics.** The purpose is to fill the next generation with wonder and make them want to learn.
5. **Practical benefit is the aim again.** The second edition recorded "helps humanity significantly" as released. That is reversed: it is what all of this is for.

## What a visitor leaves with

A fourteen-year-old leaves having checked something no person could find, knowing who asked the question, and holding one thing to try next. Every room serves that sentence, and the last room delivers it.

## What can and cannot be decided here

"Blow gallery patrons away", "talked about for years" and "a top gallery would show it" are claims about people and about the future. No program decides them and this project will not say them of itself. They are written below as statements only people can settle, each a `sorry` until real people answer. The page never describes itself in those words.

The research finding still stands: none of the 2026 results is, today, a significant practical tool for a regular person. Decision 5 does not license the page to say otherwise. The practical benefit this edition aims at is of three kinds that a page can actually deliver, and that can be measured in people:

- **A habit.** Ask a machine for an answer you can check. It is useful with any AI system, tomorrow, outside mathematics.
- **Learning.** A young visitor leaves able to do something they could not do before, and wanting more.
- **Something free to use.** One file that a parent, a teacher or a gallery can run with no network, no account and no cost, with a guide.

Alongside those, the page keeps showing honestly what this mathematics is already used for (W6).

## The rooms

| Room | Picture | In the open | One step down |
| --- | --- | --- | --- |
| 1 | Three Lights | What you are looking at; why it mattered; who; an invitation to touch it | The people. Why people cared. What it is for. Try it yourself. Check it: the recipe by hand. How the picture is bent. Sources. |
| 2 | Four Voices | The same | The same, with the grid check and the picture sent through noise. |
| 3 | The Ceiling | The same, and that the proof is disputed | The same, with the limit, the scan to a million, the chart and the prime test. |
| 4 | The Unread | Under thirty words, and that the proof is disputed | What checking by machine is for. What it means that a machine found these. The people who checked, and the people who object. |
| 5 | What this does not show | Every required disclosure, in full | The ledger, the two checkers, the credits. |
| 6 | Now you | The habit; what to try next; where to learn more | For parents, teachers and galleries. The study questions. |

The order is fixed. The honest room comes before the last one, on the main path, so that nobody can leave by the front door without passing it, and the experience ends on the visitor. Rooms 5 and 6 need no new picture.

## Criteria added in this edition

### G. The gallery (decided by `./verify`, except where a row says otherwise)

| | Criterion | How it is decided |
| --- | --- | --- |
| G1 | **One room fills the screen.** Each picture is one room. The room fills the window, whatever its size, and the picture fills the room edge to edge. The face is a label over one corner of the picture: at most three sentences and a line of credit, at most 60 words, under 30 for The Unread. The invitation to touch the picture is a control, not part of the face. Each picture has a description in words for a visitor who cannot see it. Nothing from another room is in view while a room is at rest. | `./verify` requires the room structure, one picture to a room, the sentence and word limits, a description on every picture, and that the only thing ever laid over anything is a room's label over that room's own picture (see "Layout and the verifier"). Whether a room fills a real screen is a look by eye, recorded in `proof/looks.json` at three sizes: a phone held upright, a laptop, and a wall display (see "Looks by eye"). |
| G2 | **The visitor leads.** Nothing moves on by itself. One native control goes on, one goes back, one starts again. The same works by swiping, by keyboard, with a screen reader and with a single button. The visitor can always tell where they are and how much is left. Going on never skips a room. | `./verify` requires the controls in every room and a test that presses through all rooms forward and back, and checks that every room is reached in order and that no room changes without a press. |
| G3 | **Seamless.** Going from one room to the next is one continuous movement. No blank screen, no reload, no jump: both pictures are drawn throughout. A visitor who asked for reduced motion gets a plain change. A change may carry something across, a line or a light, but it is choreography: it may not suggest a link between two results that no source states. | A test presses "go on" and requires draw calls for both pictures on every frame of the change, and no navigation. What it looks like is recorded as a moving capture in the iteration log for each iteration. |
| G4 | **Depth on request, and nothing lost.** From every room the visitor can go one step down into that room's layers, which have the same names in the same order in every room. The main path can be walked without going down. Every fact, check, button and disclosure of the first two editions is still on the page. | `./verify` requires the layers by name in each room, and that the main path's controls never depend on a layer. "Nothing lost" is decided against a list frozen from the scrolling page before the rebuild, `proof/carried.json`: every leaf, button and printed line on that list must still be there, or be removed by an amendment that names it. |
| G5 | **The people.** Each of rooms 1 to 4 tells, one step down, who asked the question, who worked on it and who answered it. Each person is real and named, with dates where known. What drove them is given only in their own published words or a named biographer's, quoted. No motive is invented. Living people get only what they have published or a named source reports. For the living, that means their role, where they work as a source states it, and their own published words: no description of their character. Where an AI system did part of the work the page says which part, as the sources say it. The people who object to a result are among the people: each objection is attributed, and is followed by the reply to it where one has been published. A person or a text known to this project only through someone else's account is described that way. Those who asked and worked on a question in the decades before 2026 get at least as many words as the 2026 announcement. Each such layer repeats that the person who announced all three results works for the company that makes the AI system. There are no portraits. | Every sentence in a "people" layer is a cited leaf. Each such layer names at least two people from before 2026, and `./verify` counts the words given to each side. It cannot judge whether a life is told fairly: the Dragon reads each against its sources. |
| G6 | **Written for a fourteen-year-old.** The words in the open read at Flesch–Kincaid grade 7 or below; one step down, grade 9 or below, as before. No term is used in the open without a plain definition in the same room. The page does not talk down: it does not call anything easy, simple or obvious. Each of rooms 1 to 3 has "Try it yourself": something to do in a few minutes with a pencil or on the page, whose answer the page checks, and which can come out wrong. It must take a real computation: an answer that can be had by pressing without thinking does not count. Each of rooms 1 to 3 also names one question that nobody has answered yet, as a cited leaf. Room 6 names what to learn next for each room, with a link to a free place to learn it. | `./verify` measures the grades, the definitions, the banned words, and tests each "Try it yourself" under A5: it must print FAIL for a wrong answer. Whether a task takes thought is for the Dragon. The links are listed in the ledger and fetched by `tools/fetch_sources.py`. |
| G7 | **Of practical use.** Room 6 gives the habit as something to do tomorrow, with one worked example from schoolwork: asking an AI system for an answer together with a way to check it. The same room says where the habit runs out: what to do when an answer cannot be checked. Each of rooms 1 to 4 keeps its account of what the mathematics is for (W6). The whole experience is one file that runs with no network. The repository carries a guide for parents, teachers and galleries: how to run it, how long it takes, what to ask afterwards. It carries a licence that lets anyone use and show it for free. | `./verify` requires room 6's parts, the W6 accounts, the existing self-containment checks (A4), that the guide exists and names no feature the page lacks, and that a licence file exists. Which licence is the owner's decision, and this criterion cannot pass until it is made. That anyone benefits is decided only by C5 and C6. |
| G8 | **Fit for a gallery.** It runs unattended on a wall display with touch or one button, and on a phone. A native control asks the browser for the full screen. It can be started again from any room. Where a device cannot keep up it draws less and says so (W3). The page may offer a gallery setting that returns to the first room after a long time untouched; it is off unless someone turns it on, and it is not required. | `./verify` requires the controls, and that nothing returns or advances by itself unless that setting is on. `proof/looks.json` records a run of at least thirty minutes in a real browser, with the device named and the memory in use at the start and the end. |

The page may add sound if it is made only from the data, is silent until the visitor asks, and holds up when heard. It is not required.

### Statements only people can settle, added in this edition

Each starts as a `sorry`. The thresholds are fixed now, before anything is built.

| | Claim | Measure | Threshold |
| --- | --- | --- | --- |
| C6 | Young people are drawn in, learn, and want more. | Visitors aged 12 to 16, each with a parent's or guardian's consent, go through unaided. The parent or guardian sends the answers. The answers hold an age band and never an age, no name, and no free text beyond the two one-sentence questions. | At least 10 visitors. At least 80% reach room 6. At least 60% get one "Try it yourself" right. The median answer to "This made me want to learn more mathematics" is 4 of 5 or more. |
| C7 | People who choose what galleries show would show it. | People who select or build exhibits for a public gallery, museum or science centre see it running full screen. | At least 3 such people. The median answer to "I would show this to our visitors" is 4 of 5 or more. |

"A top gallery in the world" and "talked about for years" are the owner's aim. This project has no way to test either, and says so here.

### Changes to earlier criteria

- **C5** is aimed at again. Its measure and threshold are unchanged.
- **W1** is unchanged in what it requires: the experience opens on Three Lights, with at most 40 words before it. The face limit is now G1's.
- **W5** gains a line. If the owner chooses to share a young reader's reaction, it is recorded in the owner's words, with no name and nothing that identifies the reader.
- **W6 and W7** move one step down, into the layers. Amendment 3's rule that an account may not be folded away is withdrawn, by decision 2. In its place: each face keeps, in the open, one sentence of why the question mattered, and where a result is disputed or its gain is small, one sentence saying so.
- **A6** is unchanged and still strict: every required disclosure is visible without opening anything. Room 5 is on the main path for that reason. For rooms that sit side by side, "without opening anything" means: reached by the go-on control alone, which cannot skip a room, and then in view or one scroll away. Each face also keeps its own caveat in the open, as W6 and W7 now require, for the visitor who leaves early.
- **A7**'s reading grade now applies to the words one step down. G6 sets the grade for the words in the open.
- **A8** is unchanged: the habit is stated in room 1 and again in room 6.
- **Amendment 4** (words under the pictures) is withdrawn. G1 replaces it.

## Layout and the verifier

After the Dragon's second review `./verify` refuses every style that can lay one thing over another, because each is a way to hide a sentence the ledger says is visible. A full-screen picture with a label on it needs exactly one such thing. So this edition allows one stacking and no other: inside a room, the label may sit over that room's own picture. The picture comes first, so it is underneath. The label has its own ground, a solid colour with nothing showing through, so its contrast can still be checked. A picture holds no words. Nothing may be stacked over a label, and nothing may be stacked anywhere else. `./verify` enforces each part of that sentence, the self-test breaks each part, and the Dragon is asked to attack it by name.

Rooms sit side by side and the visitor moves across. One step down is a set of full screens of words, turned a page at a time (see "The owner's notes on the first prototype"). So nothing is ever hidden behind a closed panel: a disclosure is reached by pressing on, never by opening.

## The owner's notes on the first prototype (2026-12-12)

The Council asked that the owner see rooms 1 and 2 before the edition was frozen. The owner saw a first prototype of all six rooms and said four things. Each changes the edition, and each is quoted in full.

**1. "also the whole experience is meant to be full screen. i don't want any scrolling in the app"**

- Nothing on the page scrolls. There is no scroll bar, and no wheel, drag or swipe moves the words. Every screen is exactly the size of the window.
- The experience is a map of full screens. Rooms lie side by side. Under each picture lie that room's layers, as full screens of words. A native control turns one screen at a time. The page works out how many screens the words need for the window it is in: more on a phone, fewer on a wall.
- The two rooms of words, "What this does not show" and "Now you", are the same kind of screens, and "go on" turns every one of them before it leaves the room. So every required disclosure is still met by a visitor who only ever presses "go on" (A6).
- This replaces "one step down is a scroll within the room" and G4's "one step down" is read this way.
- Decided by: `./verify` requires that no box on the page can be scrolled by the visitor, and that the test which presses "go on" meets every screen of rooms 5 and 6. Whether any word is cut off at the edge of a screen cannot be seen outside a browser. So a script in this repository, run in a real browser at each size G1 names, records for every statement on the page whether it was fully inside the window on some screen, and the result goes into `proof/looks.json`. `./verify` requires that record for the page as it stands and requires that it reports nothing cut off.

**2. "i don't like how the additional controls are hiden under a drop down"**

- Every control of a picture is in the open on that picture's screen: the sliders that turn, tilt and move it, and any buttons. No control and no words sit inside a panel that opens and closes. The page has no such panels at all.
- Decided by: `./verify` refuses any `details` element, and requires each picture's controls inside its room's first screen.

**3. "also better use of transparency to make it look more upmarket but still readable"**

- A room's label and its rail of controls may be glass: a ground the picture shows through, softened. This reverses the Council's change 3, which asked for a solid ground so that contrast could be checked. Contrast can still be checked, by a harder test: the words must keep a contrast of at least 4.5 to 1 against the ground as it would look over a picture that was pure white, and over one that was pure black. A program can work that out from the ground's colour and how see-through it is.
- So the one permitted stacking becomes two: a room's label, and its rail of controls, over that room's own picture. Nothing may be stacked over either, and nothing else may be stacked anywhere.
- Decided by: `./verify` computes the worst-case contrast for every piece of text on glass, and allows a see-through colour and a softening of what lies behind only on those two grounds. Whether it looks "upmarket" is the owner's to say, under W5.

**4. "how come three lights went back to a flat image instead of full 3d"**

- Three Lights used to open as a flat cut, seen head-on, and unfold after nine seconds. Full screen, that read as a flat image. Every picture must now be seen in depth from its first frame: from one side, already moving. Coming back to a room does not fold a picture up again.
- Decided by: the test that reads what each picture asks to be drawn requires, on the first frame, a view that is not head-on, and for Three Lights that the unfolding has begun within one second. That it reads as three dimensions is the owner's to say, under W5.

## The verdict rule, third edition

- **Built and checked**: every A, W1 to W4, W6, W7 and G1 to G8 passes as far as a program decides it, the looks by eye that G1, G3 and G8 call for are recorded for the page as it stands, one of them on a real phone, and B1 passes.
- **Satisfactory to the owner**: the above, and W5's latest entry is positive.
- **Hypothesis supported**: C1 to C5 meet their thresholds with real participants. C5 is required again.
- **Vision met**: the above, and C6 and C7 meet theirs.

The final report states which applies and never rounds up.

## Looks by eye

Some things a program cannot see: whether a room fills a screen, whether a change is seamless, whether the piece survives half an hour. Each such look is an entry in `proof/looks.json`: what was looked at, the device, the size, whether the device was real or a browser window set to that size, the date, a picture or a moving capture, and the hash of the page that was looked at. `./verify` requires the entries G1, G3 and G8 call for, for the page as it now stands, and requires that at least one is marked as a real phone before the verdict can be "built and checked". It does not judge what a look shows. A look at a window set to a size is recorded as that, never as the device.

## Order of work

1. The scrolling page with the four pictures is published now as the live version. It is what exists, and it passes every A and W check.
2. The Council's objections are logged with dispositions and this edition is frozen.
3. `proof/carried.json` is frozen from the scrolling page.
4. Rooms 1 and 2 are built full screen with one "go on" between them, and shown to the owner before any other work, because the owner responds to what they see.
5. Sources for the people, each read before it is quoted. The full build. `./verify`.
6. The Dragon's third round, in a fresh context, on the gallery build, with the stacking exception named in its brief. It is not spent on the scrolling page, which is about to be replaced.

## Publishing, as it now is

The owner has turned GitHub Pages on, serving the root of the `main` branch, and asked that the live version be `index.html` at the root. So:

- The root `index.html` is the published page. `./verify` requires it to be `site/index.html`, byte for byte (under A4). What is live is therefore always a page `./verify` has judged in that same commit.
- GitHub publishes every push by itself. No workflow can hold back a page, as the second edition asked. In its place: no commit is pushed to `main` on which `./verify` exits 1. A pre-push hook in the repository (`tools/pre-push`) runs `./verify` and refuses the push; it works only where it has been installed, and the workflow runs `./verify` on every push and marks a commit that fails.
- A page may be live while the independent review (B1) is open. The README says which review, if any, covers the live page.
- The page cannot name its own commit without changing the bytes that were checked. The commit is the one GitHub shows for the root file. This replaces the second edition's sentence that the published page names its commit.

## Council review of this edition

Eighteen objections, numbered 43 to 60 in [03-council.md](03-council.md). All accepted; one (57) as an option and not a requirement. The owner then saw the first prototype, and the four notes above were written in. One of them reverses part of objection 46, and says so. Frozen under the tag `criteria-v3-frozen`.

## Amendments to the third edition

Made 2026-12-12, while building. None was made to let a failing check pass: each settles how a frozen criterion is decided where the edition had left it open, or where two of its rules met.

1. **Swiping needs the row of rooms to listen for a touch.** G2 requires that going on, going back and going deeper work by swiping. Amendment 6 to the first edition allowed handlers only on native controls, and on a picture only where a slider does the same job. So one more place may listen, and only this one: the row of rooms (`main`), for a pointer going down, coming up and being called off. In return: a swipe may do only what a named button does, by calling the same function; a touch that starts on a picture or on any control is not a swipe, and nor is a short one, a slanting one or any drag of a mouse; and a test proves each of those. To tell what was touched, the code may read the tag name of the touched thing and nothing else about it. `./verify` still refuses every other use of an event's target, and the self-test breaks each part of this.
2. **How G1's limit on the label is counted.** "At most three sentences and a line of credit, at most 60 words" is counted like this. Every word on the label counts toward the 60, the heading included. The heading and the line of credit are not counted as sentences. The line that says what is not shown is counted as one. Where a result is disputed, the line of credit carries that, so that the three sentences stay for the picture.
3. **G2's "by keyboard" is met by the native buttons**, which the Tab key reaches and Enter presses, and by this: every press that moves the visitor leaves the next thing to press in hand, so that one button walks the whole experience and then starts it again. Arrow keys are not added. They would need a listener on the whole page, and nothing in G2 asks for more than the buttons give.
4. **A7's reading grade is also measured room by room and passage by passage.** A7 holds the page's prose to grade 9. Measured over the whole page alone, that stopped catching a hard passage once the page grew: the self-test put 840 hard words in and the grade barely moved. So `./verify` now also requires that no room reads above grade 9, and that no single passage of 25 words or more reads above grade 16. This makes the test stricter. The criterion is unchanged.
5. **G6's "words in the open" are the four labels, and all of rooms five and six.** Each label is graded on its own, its heading and each line as a sentence, against grade 7. Rooms five and six have no picture and nothing one step down, so every word in them is in the open, and each room is held to grade 7.
6. **G4's "same names in the same order in every room"** is read as these five layers: the picture, in words; the people; what it is for; try it yourself; check it yourself. Room four has the first three only. Its proof cannot be tried or checked on a visitor's device, which the rooms table already allows for and the room says. Each check keeps its earlier name after the new one, because required disclosures speak of "the third rung".
7. **G1's look "at three sizes" is decided from the record.** `./verify` cannot open a browser. It reads `proof/looks.json` and counts a walk only if it is of the page as it stands, hash for hash. A record of an earlier page is reported as owed and is not a failure. A record of this page that shows something cut off, scrolling, a walk that stopped early, or a window set to a size passed off as a device, fails G1. What stays owed under G1 is a real phone and a real wall display.
8. **Where W7 lives in the gallery, and how C6 is counted.** The third edition moved W7 one step down. Its first part, "Why people cared", is the opening of each room's people, under that heading: the statements from before 2026, each cited, naming who, with years. Its passage on what it means that a machine found these answers is the second part of room four's people, under "What it means that a machine found it": every sentence cited, one of them marked in the ledger as a worry and one as saying where the comfort of checking stops. `./verify` now prints W7. For C6, "reach room 6" is counted so: a row copied from the page reached it, because the questions are only there, and whoever runs the study adds a row for each young visitor who began and sent nothing. A young visitor's row counts only if it carries the guardian's consent. C6 and C7 are now leaves in the ledger, each a `sorry`. None of this loosens a threshold.
9. **A page nobody has looked at fails.** This tightens amendment 7. The reviewer's third round showed that one style rule can leave every required limit with no height while every check a program can make outside a browser still passes (finding F3-1). Only a look in a browser shows that. So a record of an earlier page is no longer "owed": `./verify` fails, with exit 1, until `tools/look.js` has walked the page as it stands. The sizes the record must hold are now five: a small phone, a phone upright, a phone held sideways, a laptop and a wall. A walk must have looked at no fewer things than the page has tagged. Two more guards stand behind the looks. Every style rule that sets rows, columns, flexing or breaks must be one of the rules listed in `verify` (`LAYOUT_PINNED`). The code that moves the visitor is pinned by its hash (`ROOMS_CODE_SHA256`), and nothing outside it may scroll, take the keyboard or set a part of the page aside. `tools/repin.py` fills both pins after an intended change; the diff of `verify` is then read line by line. The self-test forges these stamps in every case, so that a fault must be caught by a check and not by a stamp gone stale.
10. **On a small screen a paragraph may run on to the next screen.** G1 says no word is cut off. At 320 by 568, and on a phone held sideways, a long paragraph kept whole is taller than the screen, so it was cut off (F3-15). On windows up to 640 wide or up to 480 high, paragraphs and list items may now break between lines. `tools/look.js` judges text line by line: every line must be wholly on some screen. Headings, controls, pictures and printed lines are still judged whole.
11. **The line of credit also carries a small or absent gain.** This extends amendment 2. The edition asks each label to say in the open where a result is disputed or its gain is small. A label already holds what the picture is, why it mattered and what is not shown, which is the three sentences G1 allows. So the caveat rides on the line of credit: "No use for it is known." in room one, "The gain is small." in room two. Rooms three and four carry the dispute there already. `./verify` requires each (F3-14).
12. **The study's first questions come first, by a study link.** C3 measures a change from before to after. In the gallery the "before" questions sat in the last room (F3-10). A link that ends in `#study` now opens the page on those questions, on a screen of their own, with no picture seen on the way; "Start again" then leads to room one. To do this the page reads its own address in one line, which `verify` requires word for word and allows once (`STUDY_LINK`). Nothing is kept or sent. The answers the page copies out (version 6) say whether all three were answered before any room was left (`pre_first`), and `tools/study_analyze.py` counts a "before" only then.
13. **Parts of the page out of view are set aside from the Tab key.** G2 says no room changes without a press. The Tab key could carry a visitor into another room, or on to screen 7 of room five (F3-16). The rooms' code now marks other rooms, the half of the current room that is out of view, and controls on other screens of words as inert. This is done by the script, never in the markup, where `verify` still refuses it. It hides nothing from the eye; a test requires that what is in view is never set aside.
14. **"Go on" is "Next".** The owner asked for this on 2026-12-12: "instead of 'go on' replace with text 'next'". The buttons that move to the next room say "Next"; the button that turns a screen of words still says "Next page".
15. **Two things the edition's own text got wrong, found by the reviewer (F3-24).** The pre-push hook it named did not exist; `tools/pre-push` now does, and says how to install it. And the owner said five things about the first prototype, not four. The fifth, "i may have been running an older version it looks 3d now", takes back the premise of the note about Three Lights being flat. That note asked for nothing that is not also in G1, so nothing else changes.
16. **A walk must also find the page at rest.** Taking the looks for this round found a fault that no check outside a browser could see. On a wide screen the last screen of a room's words never came to rest: the page measured its padding column afresh each time it settled, which made the row of screens shorter for an instant, so the screen slipped back about half its width and slid into place again, without end. That breaks G8, and the earlier walks had missed it because they waited a fixed time and happened to look between slips. The page now changes the padding only when the count of columns calls for it. `tools/look.js` now waits after each press until everything that slides sits on a whole screen, reports any press that never got there, and leaves each room's last screen alone for two and a half seconds to see whether it moves. `./verify` counts toward G8 only walks that report both, and report nothing.
17. **The licence is the Apache License, version 2.0.** G7 could not pass until the owner chose one. Asked which, the owner wrote on 2026-12-12: "Licence is Apache." The file `LICENSE` holds its text, word for word, and `./verify` pins it by its hash and requires the guide to name it. It lets anyone use, show, copy and change the work at no cost. The short passages the page quotes from other people are not the project's to license and remain theirs.
18. **No moving capture is kept as a file.** G3 asked that what a change of room looks like be "recorded as a moving capture in the iteration log for each iteration". Asked whether a short GIF should be kept for this, the owner wrote: "I don't need the gif." In its place, for each page that is published: a look by eye at a change of room, recorded in `proof/looks.json` with the hash of that page, and in every walk the time of the slowest move from press to rest, which must not pass three seconds. `./verify` requires both. The test that requires both pictures to be drawn on every frame of a change stands as it was.
19. **One button may be switched off.** The owner asked for a small blemish to be fixed: on the very last screen of the last room "Next page" was shown and did nothing. It is now switched off there, by the rooms' code, and looks it. Nothing is hidden by this. A test requires that no other button is ever switched off and that this one is on again one screen back, and `./verify` lets nothing outside the rooms' code switch a button off. The second blemish, the empty top edge of a box at the foot of a screen with its contents on the next, is mended by laying those boxes out as plain blocks; that changes two of the layout rules pinned in `verify`.

