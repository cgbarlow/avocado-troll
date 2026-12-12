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

## Dragon, round 1 (2026-12-11)

The Dragon ran in a fresh context with the criteria, the page, the ledger, the checkers and the fetched sources, and none of the reasoning behind them ([brief](../specs/dragon-brief.aisp), [verbatim report](../proof/reviews/dragon-round-1.json)). It returned 17 findings: 5 critical, 6 major, 6 minor. **B1 failed.**

What it found, in short:

- **One sentence on the page was false.** "The AI systems that found these proofs are not public" is wrong for the first exhibit, which was credited to a named, released version of Claude. The same false premise was in the frozen criteria.
- **The verifier checked that tags existed, not what the tagged text said.** The Dragon changed "87 years" to "97", reversed two disclosures, changed the printed recipe, and reassigned credit. `./verify` passed every time.
- **The verifier never ran the code that reads the inputs and prints PASS or FAIL.** A page whose grid button printed a stored result, or whose prime test always said "prime", passed. Four tested functions were not used by the page at all, so the list of Robin exceptions that A5 requires was never produced on the visitor's device.
- **The network scan could be dodged** with capital letters, a video poster, a CSS image or a disguised function name.
- **Tapping the grid was not a native control**, and the check for that could be dodged too.
- Majors: the prime-test heading implied that certainty about primes was new; "A machine found it" claimed more than the sources, which say people found the results with a machine's help; the page did not say that Alpöge works for the company that makes Claude; three leaves were "cited" to this project's own notes; and relabelling the five statements about people lowered the sorry count silently.

What survived its independent recomputation: the recipe (determinant −2 at 400 random points by its own method), the grid (rebuilt from the Wolfram code), Robin's inequality to one million, every figure of arithmetic, both checkers and their independence, and the authenticity of the sources.

I had written in iteration 1 that the verifier "caught all 16" deliberate faults. That was true and it measured the wrong thing: I chose the 16. The Dragon chose different ones.

## Iteration 2: repair (2026-12-12)

All 17 findings were accepted. Each disposition is in [`proof/findings.json`](../proof/findings.json).

**The page**

- The false sentence is replaced by three true ones, each with its own quotation.
- Headline: "Found with a machine. Checked by you." Summary: "Hard to find. Easy to check."
- A tenth disclosure, which no criterion requires: Alpöge works at Anthropic, and this page was written by Claude. Neither is a neutral party.
- The prime test no longer implies that certainty is new. The shorter version of the proof (about 76,000 lines, also unread) is mentioned. "Logarithm" and "divisor" are explained.
- The grid picture sits inside a native button, with row and column boxes for keyboard users.
- A new button makes the visitor's device test every number up to one million against Robin's limit. It takes about 30 milliseconds and prints the 26 exceptions.
- The page carries its own Content-Security-Policy, so the browser itself refuses any network request.

**The verifier**

- Every piece of text on the page must be inside a tagged element, and each tagged element's text must match the ledger word for word. The ledger now holds all 68 statements on the page. `tools/pin_page.py` records an intended wording change, so it shows up in the ledger's diff next to the evidence.
- Numbers of any size are checked, with a way to derive a number from a quotation (`q('76,149')` fails unless the quotation contains it).
- `tools/page_ui_test.mjs` runs the page's own scripts against a stand-in document and presses the real buttons: 40 checks. With the 41 checks of the checking functions, A5 now rests on 81.
- The five statements about people are fixed by name. Any status but `sorry` or `measured` (with a published answers file) makes the verdict "incomplete" and the exit code non-zero.
- `tools/selftest.py` now plants 59 faults, including every one the Dragon used and cases where the page and the ledger are changed together. All 59 are caught.

**The criteria**

Eight amendments, listed in [02-success-criteria.md](02-success-criteria.md). One corrects a false statement in disclosure 9. Seven tighten how a criterion is decided. None lets a failing check pass.

**What the verifier still cannot do**, and says so in its own header: judge whether a quotation supports the sentence that leans on it. A person or a reviewer has to read. The pinning makes sure that what they read is what the page says.

**Checked in a browser again:** all controls, including the new ones, with the Content-Security-Policy active. No console errors.

## The owner's reaction, and a second Council (2026-12-12)

The owner looked at the iteration-2 page and said: "I don't see how this helps humanity significantly, calms fears or gives hope to regular people. There is zero delight or wonder in what has been produced."

That is the first reaction from a real reader, and it is negative. The prompt says to iterate again if the result is not satisfactory, so it is not satisfactory, whatever `./verify` prints.

The owner asked the Council to review the criteria against the hypothesis. Its assessment is in [06-council-criteria-review.md](06-council-criteria-review.md). In short:

- The criteria do not meet the brief. They meet a narrower one, an honest and checkable page, and meet it well.
- Six of the eight machine-decided criteria serve honesty, which the hypothesis does not mention. Three of the hypothesis's six clauses (blows minds, unifies, gives hope) have no criterion aiming the work at them, only studies that nothing in the project will run.
- Narrowing "helps humanity significantly" to "teaches a checking habit" read the evidence correctly and then drew the smallest conclusion from it.
- The criteria dropped the prompt's own stop rule: the owner's satisfaction.

It recommends renaming the verdicts, adding the owner's reaction and a small first-readers round as gates, adding six design requirements that a reviewer can fail but never pass on a reader's behalf, and a second research pass. Nothing in A, B or C would be loosened. The criteria are unchanged until the owner decides.

## The owner's direction, a third Council, and a first prototype (2026-12-12)

The owner read the second Council's recommendations and replied: "better but this just sounds like you're improving the audit. i accept if we can't significantly help humanity. instead leads into creating wonder based on these findings. something visually strikign that's never been seen before."

So the direction changed, by the owner's decision. "Helps humanity significantly" is released. The goal is wonder, made from the 2026 findings, visual and new. Asked during the session whether that means pictures or full 3D, the answer given was full 3D, live.

Before the Council sat, three sketches were rendered from the project's own data ([07-council-wonder.md](07-council-wonder.md)). Two things were learned by drawing and not by reasoning:

- A flat cut through space that passes through the three points of the 2026 counterexample, with lines joining points the recipe sends to the same height, width or depth, is striking on its own. Nobody designed it.
- The obvious 3D idea, "one ball over there is three bubbles here", is wrong. The picture is thin curtains running off to infinity.

One more fact turned up and was checked in exact arithmetic at ten rational points: the three points are not alone. Every point (x, −3/(2x), 13/(2x²)) lands on the same place as (0, 0, −1/(4x²)). So there are three whole strands of matching points, and the three lights can travel along them together. This is not yet in either checker or in the ledger.

The Council recommended one piece, "Three Lights", with four criteria: five seconds; only the mathematics; true about being new; the owner looks at it.

A first live prototype is at [`prototypes/three-lights.html`](../prototypes/three-lights.html). It is one file with the same network ban as the checking page. The device's graphics chip draws a sheet of glass turning in a dark room, covered in the lines, with three lights travelling along their strands and a haze that glows wherever the recipe sends a point near the place the lights share. The drawing code is generated when the page opens from the same recipe text as `data/jacobian.json`. A closed drawer, "Is this real?", shows the recipe and works out exactly where the three lights go.

What it is not yet: checked by `./verify`, recorded in the ledger, tested on a phone, or searched for precedent. It makes no claim to be the first picture of this map. The criteria are unchanged until the owner has looked at it.

## Dragon, round 2 (2026-12-12)

The second review of the checking page came back after the direction had changed ([verbatim report](../proof/reviews/dragon-round-2.json), [dispositions](../proof/findings.json)). **B1 still fails.**

- Of the 17 first-round findings, the Dragon confirmed 11 repaired by its own tests and found 6 only partly repaired (D2, D3, D4, D5, D9, D10).
- It raised 20 new findings: 5 critical, 8 major, 7 minor.
- One critical is a false sentence on the page: "Every sentence on this page is recorded in a list." The text the buttons print, 62 phrases, is in no ledger leaf.
- The other four criticals are in `./verify`, not in the page. It reads markup and not what a visitor sees, so a hidden disclosure still passes. The network policy does not stop navigation or WebRTC. Four checks are never made to fail in test. Handlers set as properties are not seen.
- It found two of my own amendments wrong: amendment 4 overstated what the policy stops, and amendment 7 was a relaxation. Both are corrected in the criteria.
- What it found sound: all the mathematics, recomputed independently; both checkers and their independence; every quotation but three; the nine disclosures; and the printed verdict, which claims no more than is shown. The self-test's 59 of 59 held, and every new gap was a neighbour of a case it replays.

None of this is repaired. The owner has redirected the work, and this page is frozen at the reviewed version. The findings carry over to whatever becomes the evidence under the new piece. The lesson is the same as round 1's, one level up: I wrote tests for the attacks I had been shown.

## Three Lights goes curved (2026-12-12)

The owner's reaction to the first prototype: "yeah that's pretty cool. does it have to be a flat plane though or could it work in 3d?"

It does not have to be flat, and the flat glass was an arbitrary choice. The natural surface is every point the recipe sends to the same first number as the three lights. On the far side of the recipe that is one flat sheet. On our side it is three separate curved sheets, because the recipe's first formula is zero wherever xy = −1 and that curve splits space into three regions. Each sheet carries one light. On these sheets the pink and gold lines are the far sheet's squared paper, so they cross cleanly everywhere with no exception, which is exactly what the constant determinant says.

The prototype now opens on the flat cut and unfolds into the three sheets, with a slider to move between them by hand. The device walks along each line of sight and catches every crossing of the surface, up to five deep, so sheets show through one another. It ran at about 116 frames a second in Chrome on the development machine, and it lowers its own resolution on a device that cannot keep up. Still untested on a phone, still outside `./verify`.

![Three curved sheets with crossing lines of light](img/three-lights-curved.jpg)

## Back through the process (2026-12-12)

The owner's reaction to the curved prototype: "it looks good. now lets put all this back through the original process with the council, criteria, dragon etc. this is 1 good prototype that needs to be built for our final page. are their any others we could add? keep going - don't stop. we will publish the repo on github pages". And, on zooming out: "when i zoom out its very small, maybe it would look better if it keeps going?" The room now grows as the camera pulls back.

What has been done so far, in the order the second edition of the criteria fixes:

1. **Repairs.** A separate agent is repairing `./verify` against the Dragon's second-round findings, from [`specs/hardening-brief.aisp`](../specs/hardening-brief.aisp).
2. **Two more prototypes.** [`prototypes/four-voices.html`](../prototypes/four-voices.html) is made from the grid of 668: a ring of 166 towers, each four coloured blocks of ragged height, every tower ending at the same level. One flipped bead breaks the level. [`prototypes/the-ceiling.html`](../prototypes/the-ceiling.html) is made from Robin's inequality: a million numbers as lights under a ring that none above 5040 touches. Both were looked at in Chrome on a desktop (Linux, 2832 by 1526). Neither has been seen on a phone. The owner has been sent both and has not yet reacted.
3. **Second edition of the criteria**, appended to [02-success-criteria.md](02-success-criteria.md): W1 to W5 for the pieces, the owner's release of "helps humanity significantly", new verdict names.
4. **Fourth Council**, on the second edition. Eighteen objections, all accepted ([03-council.md](03-council.md), numbers 25 to 42). Frozen as `criteria-v2-frozen`.
5. **New facts.** Fifteen facts were added for the pieces (the three strands as an identity, the wall where xy = −1, the level of 668 and what one flipped bead does to it, the factors of 17,374,215). Checker A decides them. Checker B's author was given them in a folder holding only the brief, the fact list, the data and its own earlier file.

### The search for earlier pictures (W4)

Searched on 2026-12-12 for earlier pictures of the July counterexample. Queries: "Alpöge Jacobian conjecture counterexample dimension 3 visualization 3D picture three points collide" and "Jacobian conjecture counterexample 2026 interactive visualization level surface WebGL animation".

**Found: one.** Semon Rezchikov published an interactive page, "The Jacobian Conjecture Counterexample via High School Mathematics" (jacobiancounterexample.net, which redirects to rezchikov.me). It calls itself "a visualization, and proof-by-picture" of the counterexample. It draws a parabola, its tangent lines and a second parabola in a plane, with draggable points and a "Map mode". It explains *why* the map works, which Three Lights does not attempt.

**Not found:** a picture of the level surface as three sheets, or of three points travelling to one place. Terence Tao's post of 21 July has no pictures in the parts read; about half of that post and its comments were read only in summary, so this is not a complete search.

What follows for the page: it does not say "never seen", "first picture" or anything like it. It says only what a source dates: that the map was published in July 2026. Rezchikov's page is a candidate for a link from the page, as the place to go for the reason behind the picture.

## Not just pretty pictures (2026-12-12)

Four prototypes were put in front of the owner: Three Lights, Four Voices, The Ceiling, and a closing image, The Unread ([`prototypes/all-pieces.html`](../prototypes/all-pieces.html), [`prototypes/the-unread.html`](../prototypes/the-unread.html)). All were looked at in Chrome on a desktop (Linux, 2832 by 1526) and in a 390-pixel-wide frame on the same desktop. None has been seen on a real phone.

![Four Voices](img/four-voices.jpg)
![The Ceiling](img/the-ceiling.jpg)
![The Unread](img/unread-horizon.jpg)

The owner's reaction: "Also getting back to the original prompt, if we are unable to demonstrate something that helps humanity, as part of this project as well as demonstrating wonder maybe we could introduce people to how these maths discoveries may help people so it's not just about pretty pictures".

That became criterion W6 (see the amendments to the second edition). What the source search for it found:

- **The grid.** Solid ground. The same kind of code "was used to transmit photos of Mars back to Earth from the NASA space probe Mariner 9", and under the name Walsh code it "is used to define individual communication channels" in mobile networks (Wikipedia, "Hadamard code"). The page can show this: send a picture through noise with and without the grid.
- **The primes.** Solid ground for what primes do (RSA is "widely used for secure data transmission") and for the one thing 2026 changed (Miller's test "is deterministic, and its correctness relies on the generalized Riemann hypothesis"). The gain is small and the page already says so.
- **The recipe.** No use found. One preprint's title mentions "Economic Stabilization"; I read the abstract and the word is technical ("economic in the number of added dimensions"), nothing to do with economies. The page will say that no use is known.
- **The method.** Machine-checked proof already guards software (seL4, "a machine-checked proof of functional correctness"), and a 2026 report states the point that matters for fear of AI: "Every proof is checked by the Lean kernel, so AI output cannot compromise soundness."

It also found something the page was missing. **The Riemann proof's formalisation is disputed in print.** J. L. Nielsen's manuscript says the archive "does not contain a proof of the Riemann Hypothesis" (as quoted in Eryk Schiller's audit, arXiv:2611.37492). Schiller's audit finds that the objection does "not, by themselves, invalidate a theorem accepted by a sound verification chain", and adds that "it is not a certification of the claimed proof". I have not read Nielsen's manuscript itself; no address for it was given. This becomes a tenth required disclosure. It also changes one sentence planned for The Ceiling: "the proof that none ever will" is too flat while the proof is contested.

Two slips of mine caught before they reached the page: I had written that the 668 grid was "missing for 167 years" (that is the Riemann hypothesis's age), and that The Ceiling shows 26 lights reaching "the ring" when the picture has five rings.

## The final page, assembled (2026-12-12)

The page is now four pictures, each with its face and an account of what that mathematics is for, and the evidence from the first edition underneath. It is named "Wild, and exact".

**What a visitor meets, in order.** The name and one sentence (27 words), a one-line study panel (12 words), then Three Lights. Under each picture: its face, a line the page works out (the level of the towers; how many lights are drawn and how many reach the rings), sliders that do what dragging does, and "What is it for?" in three parts. Then the closing image, an account of what checking by machine is for, and the three rungs of evidence as before.

**The demonstration (W6).** Under Four Voices the visitor sends a small picture (64 by 40 dots, 32 shades) through noise twice: plainly, five cells a dot, and with the grid, where each pair of dots picks one of the grid's 1,336 rows and opposites. The receipt counts dots that arrived wrong. Tried in Node with the page's own code and a seeded generator before it went on the page:

| Cells flipped in every hundred | Wrong, sent plainly (of 2,560) | Wrong, sent with the grid |
| --- | --- | --- |
| 0 | 0 | 0 |
| 10 | 1,037 | 0 |
| 25 | 1,943 | 0 |
| 33 | 2,198 | 0 |
| 38 | 2,311 | 7 |
| 42 | 2,379 | 491 |
| 45 | 2,417 | 1,845 |
| 50 | 2,468 | 2,493 |

The guarantee is 166 flipped cells in a row of 668. At 33 in a hundred the worst row took 267 flips and still decoded, so the page says plainly that past 166 "there is no promise" and invites the visitor to raise the noise until it gives way. The price is on the page too: 668 cells for a message that fits in 11. The demonstration is fair in one respect I checked and unfair in one I state: both copies meet the same share of flipped cells, and the grid copy spends about 67 times as many cells. The page does not call this a benefit shown; it shows what this kind of code does.

**What the hardened verifier forced.** The repair after the Dragon's second review made `./verify` refuse anything that can hide a sentence. Four things in the prototypes did not survive that, and I changed the page, not the rules:

- *Words over the pictures.* The prototypes laid each face over its picture. No positioning, layers or transforms are allowed now. Each picture is a full-width block and its face is the block of words under it (amendment 4 to the second edition).
- *Drawing programs in their own script blocks.* Only three script blocks are allowed. The drawing programs moved into the data block as `data/pictures.json`, and a test requires the page's copy to equal the file.
- *`window`, reading text from the page, sentences in strings.* The picture code was rewritten without them. Every word under a picture comes from the page's one table of printed lines, as every receipt does.
- *The word `location`.* Banned outright, because it is how a page navigates. WebGL has two calls with that word in their names, `getUniformLocation` and `getAttribLocation`, and there is no drawing without them. The ban now excepts exactly those two property names. The self-test has a case that reads the page's address beside a drawing call and requires it to be caught.

**What moved.** `habit.start` now follows the first picture inside the header, so the page still opens on the picture and A8 still finds the habit before the rungs. The first edition's opening ("Found with a machine. Tested by you.") is now the heading of the evidence section.

**Wording tightened against the sources before pinning.** "A question from 1939 got its answer" became "got an answer, for recipes with three or more inputs". The demonstration's promise past 166 flips ("very often") became "Past that there is no promise." "Early report" became "It is one report, accepted at one workshop." The face of The Ceiling had "The proof that none ever will"; while the proof is contested it reads "posted a proof that none ever will … Not everyone accepts it." Two sentences that were the page speaking about itself sat inside "What the result changed", which must be cited or checked; they moved out of the labelled parts.

**The dispute.** `d_disputed` appears in three places: under The Ceiling, under the closing image, and in the evidence, in every section that says the proof was checked. `./verify` enforces that. I have not read Nielsen's manuscript, only Schiller's account of it, and the page attributes accordingly.

**A disclosure from the second checker's author.** The isolated agent that added the fifteen new facts to `kernel_b.mjs` reported that, after its values were final, it listed the shared scratch folder and saw the names and sizes of files there, including `a.json` and `b.json` (the two checkers' outputs). It opened none, and did not change `kernel_b.mjs` afterwards. I record it because the independence of the two checkers is a rule of this project. Its values matched checker A's on first comparison.

**Looked at in a real browser.** Chrome on a Linux desktop, window 1416 by 763 CSS pixels at two device pixels each, and a 390-pixel-wide frame in the same browser. All four pictures drew. Four Voices printed "Every tower: exactly 668." The Ceiling printed "Drawing 999,998 of 999,998 numbers. 26 reach the rings. The last is 5040." The demonstration at its opening setting printed a PASS with the worst row at 235 flips. No console errors. In the narrow frame the three small pictures of the demonstration wrapped unevenly, two and one; they now stay three across.

**Not yet done, and so not final.** No real phone has shown this page. The owner has not seen it. The Dragon has not reviewed it.

## The gallery, step A: the form (2026-12-12)

The owner saw a first prototype of the third edition and said four things: Three Lights looked flat, the extra controls were hidden under a drop-down, the whole experience must be full screen with no scrolling, and it should use transparency to look more upmarket while staying readable. Each is written into the criteria ("The owner's notes on the first prototype") and each is now built into the page itself, not only a prototype.

What a visitor meets now:

- Six rooms side by side, one filling the screen. The first four each hold one live picture, edge to edge. A label of glass sits over one corner and a rail of glass under it holds every control: the sliders, the buttons, "Go deeper", "Go on".
- Nothing scrolls. "Go deeper" slides down to that room's words, laid out as full screens that a button turns. The page works out how many screens the words need: 22 in all on a laptop, 44 on a phone, 15 on a wall display.
- Room five is the honest room: what it adds up to, what the page does not show, the limits of the Riemann proof, and the credits. "Go on" walks every screen of it before the last room. The limits of the Riemann proof used to sit in the third check; they were moved here so that a visitor who never goes deeper still meets them.
- Three Lights is seen from one side and unfolds at once. It used to open as a flat cut, seen head-on, for nine seconds.
- The page has no panel that opens and closes any more. The study's first questions, which sat in one, are now in the last room.

What the verifier had to learn, and what it asks in return:

| Allowed, by name | Why it is safe | What is required in return |
| --- | --- | --- |
| A picture under its own room's label and rail | A canvas holds no words | The only three things on a room's first screen are the picture, the label and the rail, in that order |
| A see-through ground on the label and the rail | It is glass, not a hiding place | Every colour of text that is not on a ground of its own keeps a contrast of 4.5 to 1 on that glass over a white picture and over a black one |
| `overflow: hidden` on the row of rooms, a room, and a room's words | These are whole screens, reached by a button | No other box may cut anything off, and no box at all may be scrolled by the visitor; a test presses its way to every room and every screen |
| A request for the full screen | The owner asked for it (G8) | Only from a native button, and only for the whole page |

The verdict has a new state. Eight criteria of the third edition are owed in whole or in part, and `./verify` lists what is owed under each. While any is owed it says "incomplete", exit 2, however many checks pass. It never prints PASS for a criterion that is only part built: it prints PART.

`proof/carried.json` is the list of what the scrolling page held: 120 leaves, 22 buttons, 77 boxes, 95 printed lines. All are still on the page, and `./verify` checks that.

Looks, all in Chrome on a Linux desktop, in frames set to a size, not on the devices: `tools/look.js` pressed its way through every screen at 1416 by 707, 390 by 780 and 1920 by 1080 and found no word, control or picture cut off. The first run found one: the grid in the second check was taller than a screen. It is now kept to a size that fits. A frame of 3840 by 2160 drew too slowly on this machine for the look to mean anything. No real phone and no wall display has shown it.

Not yet done: the self-test has not been run against the new verifier (its cases were written for the scrolling page and many will need new anchors); the label still runs to 80 words, not 60; on a phone the label and rail cover much of the picture; the people, "Try it yourself", the open questions, what to learn next, the guide and the licence are not built; the Dragon has not seen any of it.

## The gallery, steps B and C: shorter labels, swiping, the people (2026-12-12)

**The label.** Each picture's label is now at most three sentences and a line of credit, 60 words in all, down from about 80. Each still says what you are looking at, why it mattered, who found it, and what is not shown. Where a result is disputed, the line of credit says so. Each picture now has a description in words, one step down, for a visitor who cannot see it, and the picture names it as its description.

**Moving.** A swipe does what the buttons do: sideways for the next room or screen, up into a room's words, down to its picture. A drag on a picture still turns the picture. Every press leaves the next thing to press in hand, so one button is enough to walk all six rooms and start again. A test puts the row of rooms part-way between two rooms and requires that both pictures, and no third, are drawn on every frame.

**The pictures aim at what the glass leaves clear.** The label and rail lie over the picture. The middle of each picture now sits in the middle of the part they do not cover. On a phone-sized frame that is the difference between a picture hidden behind its label and a picture above it. The glass is also smaller on a phone.

**The people.** One step down, each of the four rooms now tells who asked its question, who worked on it and who answered: about forty statements, each a cited leaf with its quotations. A researcher agent, briefed in AISP (`specs/people-brief.aisp`), gathered 198 quotations from 95 fetched sources and confirmed each by program; the page uses about a hundred of them from 42 new sources, and `./verify` confirms each again (285 quotations in all). What `./verify` requires of each room's people: every statement cited; at least two people named from before 2026; at least as many words on them as on the 2026 announcement; the plain statement that the person who announced all three results works for the company that makes the AI system; and no image of anyone. Motives are given only in a person's own words or a named account: Abhyankar's wife on when he fell in love with mathematics, Ramanujan's letter, Riemann on putting the proof aside, Hilbert on what he would ask after a thousand years. The people who object are there with what they said and, where one was published, the reply: Tymoczko and Bernhart in 1979, Granville, Radziwill and Sarnak in 2026. Rooms one to three each end on a question nobody has answered yet.

What a program cannot judge is whether a life is told fairly. That is for the reviewer, who has not yet read any of this.

**Checks.** `./verify`: every A and W criterion and C pass; G1 16 checks, G2 10, G3 1, G4 4, G5 21, G6 3, G8 1, each still marked PART because something of each is owed; exit 2. `tools/look.js` in Chrome, in frames set to three sizes: 26 screens on a laptop-sized frame, 57 on a phone-sized one, 18 on a wall-sized one, nothing cut off. The self-test, run against the gallery's first form, caught 248 of 257 faults; the other nine could not run because the text they edit had moved. Those nine now have new anchors and 28 cases were added for the gallery; that run is recorded in the next entry.

**Not yet done.** "Try it yourself" in rooms one to three. What to learn next. The habit with an example from schoolwork. The guide. A licence, which is the owner's to choose. Looks on a real phone and a real wall display. The Dragon's third review.

## The gallery, steps D to I: something to try, the last room, the guide, the looks on record, a sharper reading grade, the layers by name (2026-12-12)

**Something to try.** Each of the first three rooms now sets a task for a pencil, one step down, before that room's check. Room one: put one of the three inputs into the first line of the recipe and type what comes out. Room two: three rows of four pluses and minuses are given, any two differing in exactly two places; find a fourth. Room three: add up every number that divides sixty. The page works each answer out from its own data (the recipe and inputs it already checks, and its own divisor sums), then marks what was typed. A wrong answer is marked FAIL, and says what was typed or which row it clashes with. The tests do each sum their own way: for room two they try all sixteen rows of four signs and require that exactly two pass.

**The last room** now opens with the habit as something to do ("Ask a machine for an answer you can check. Then check it."), one worked example from homework (an equation: ask how to check, then put the answer back in), where the habit runs out (questions with no such check, and what to do with them), and one place to learn more for each of the four rooms and one for the people. Each link was opened on the day and answered, and `tools/fetch_sources.py` now opens them again when asked. The study questions follow, as before.

**The guide.** `docs/guide.md` is for a parent, a teacher or a gallery: what the page is, how to run it on a laptop, a wall and a phone, how long it takes, five questions to ask afterwards, and what it does not claim. `./verify` requires that every button the guide names in quotation marks is on the page. The guide says plainly that no licence has been chosen yet.

**The looks on record are now read.** `./verify` reads `proof/looks.json`. A walk counts only if it is of the page as it stands, hash for hash. If the walks on record are of an earlier page, that is owed, the verdict says so, and no look is counted. If a walk of this page found something cut off, or scrolling, or stopped early, or if a window set to a size is recorded as a device, G1 fails.

The first look at the last room found a fault: at the laptop size the heading "One habit to take with you" touched the top edge of its screen and was reported cut off. It was given room above it and the looks were taken again, and once more after the last change to the page: 28 screens at the laptop size, 63 at the phone size, 20 at the wall size, 697 things looked at, nothing cut off. All three are frames set to a size in Chrome on a Linux desktop, and are recorded as that.

**The self-test found the verifier had gone soft, and it was fixed.** The run against steps B and C caught 279 of 285 faults. Two of the six misses were cases whose text had moved. Four were real:

- Three cases put a very hard passage into the page: in a paragraph, in a spoken label, in a printed line. None was caught. The reading grade was measured over the whole page, and the people added in step C made the page so long that 840 hard words moved its grade very little. The grade is now also measured room by room (no room above 9) and passage by passage (no passage of 25 words or more above grade 16). All three are caught again, and so is a new case that hides just forty hard words among a room's people.
- One case made the opening paragraph long. In the gallery that paragraph sits one step down, after the picture, so a long one is no longer the fault W1 guards against. The case now moves the paragraph above the first picture, which is, and it is caught.

The hardest passage on the page as it stands is one sentence about a doctoral student and a student newspaper, at grade 16.0: on the limit. It should be made plainer at the next change to the people.

**The words in the open are graded on their own.** Each label is measured apart, heading and lines as sentences, against grade 7 (they read between 3.1 and 5.8). Rooms five and six have no picture and no step down, so all their words are in the open, and each is held to grade 7 as well (5.1 and 3.3).

**The layers by name.** One step down, every picture room now tells the same things under the same names in the same order: the picture, in words; the people; what it is for; try it yourself; check it yourself. Each room's check keeps its old name after the new one ("Check it yourself: rung one of three"), because the page's limits still speak of "the third rung". Room four has the first three layers only: nobody can try or check its proof on a phone, and the room says so. `./verify` requires each layer once, by name, in order. With that, G4 is the first of the gallery's criteria to pass in full.

**Checks.** `./verify`: every A and W criterion and C pass; G4 passes (8 checks); G1 17 checks, G2 10, G3 1, G5 21, G6 15, G7 2, G8 1, each still PART; exit 2. The self-test now has 312 cases and can run a chosen few while a case is being written (`AVT_ONLY`), which it then reports as a subset and not as a run. The full run against this page is recorded in the next entry.

**Not yet done.** A licence, which is the owner's to choose. A real phone and a real wall display. A run with a screen reader, a moving capture of a change of room, and a half-hour run. A way to start again from every room: only the last has one. The Dragon's third review, which must also read the people against their sources and say whether each task takes thought.

## The gallery, step J: start again from every room (2026-12-12)

G8 asks that the experience can be started again from any room. Only the last room had a button for it. Rooms two to five now each have "Start again" in the open, beside the room's place. It does what the last room's button does: every room goes back to its picture and its first screen, and the first room shows. A test walks to each room, leaves a room's words open on the way, presses the button, and requires all of that.

On a phone-sized frame the new button adds one row to the rail. Looked at by eye in room two: the picture is still drawn above the label and is not covered.

The hardest sentence on the page, at grade 16.0, was one about a doctoral student quoted on trust and understanding. It is now two sentences, and its leaf carries two more quotations from the same article, for who he is and what he works with.

Looks, taken again on this page: 28 screens at the laptop size, 64 at the phone size, 20 at the wall size, 705 things looked at, nothing cut off. `./verify`: exit 2; G8 now has 3 checks and owes only the half-hour run. The self-test has 315 cases.

## The self-test against steps D to I, and step K: why it matters, and the questions for young visitors and galleries (2026-12-12)

**The self-test** ran in full against the page and verifier of steps D to I (commit `c0d5eb8`): 308 of 309 faults caught, 3 of 3 controls. The one miss was real. The case empties one of the three everyday examples; the check counted examples and asked for three, and the last room's new example from homework made four, so an emptied one went through. The check now requires every example on the page to say what to ask for and what the check is, and at least three of them. The case is caught again.

**A gap in the verdict, found by reading the third edition against the verifier.** The edition's "built and checked" needs W7, and "vision met" needs C6 and C7. The verifier checked neither and listed neither as owed, so it could one day have printed more than was true. Both are now in it.

- **W7, why it matters.** Each room's people now open under the heading "Why people cared": the statements from before 2026, who asked, when, and what they said of it. The rest sits under "In 2026". In room four the second part is headed "What it means that a machine found it", and is the passage W7 asks for: every sentence cited, one marked in the ledger as a worry (the aim of mathematics "is really the question 'why?'") and one as where the comfort of checking stops (trust is not understanding). `./verify` prints W7, 7 checks. Whether each worry is fairly put is for the reviewer.
- **The study** gains two choices of who is answering (a visitor aged 12 to 16 whose parent or guardian has agreed; a person who chooses what a gallery shows), two questions with the wording the criteria fix, the question "In one sentence, why does it matter?", and a record of which tasks the page marked right. C6 and C7 are in the ledger as `sorry`. The scorer scores them and has its own cases on made-up rows; it never reads the answer to "why does it matter?". A young visitor's row counts only with the guardian's consent.
- **The protocol** (`docs/05-study-protocol.md`) says how C6 is to be run with children: the parent or guardian decides and sends the answers; no name, age, school or place; two sentences of free text at most, read before they are filed.

Nothing has been run. No answer exists.

Looks, taken again on this page: 29 screens at the laptop size, 64 at the phone size, 20 at the wall size, 737 things looked at, nothing cut off. `./verify`: exit 2; W7 passes, C 9 checks. The self-test has 323 cases; its run against this page is recorded in the next entry.

## Step L: the Dragon's third round, and the owner's two notes (2026-12-12)

**The self-test against step K** (commit `d193ce5`, 323 cases): 320 of 320 faults caught, 3 of 3 controls.

**The third review** is in `proof/reviews/dragon-round-3.json`, word for word: 5 critical findings, 14 major, 8 minor, on the page of step J. It was cut short by a usage limit and says what it did not reach; its harness also showed it a file its brief forbids. Both are recorded in `proof/findings.json` under "weigh". Each finding has an answer there. A finding stays open until a later round confirms the repair.

What the critical findings were, and what changed:

- **One style rule could hide every required limit, and `./verify` still passed** (F3-1). The only thing that could see it, a look in a browser, was "owed" when stale, and owed is exit 2. Now a page that has not been looked at since it changed fails, with exit 1. Behind that, every rule that sets rows, columns, flexing or breaks must be one of those listed in `verify`.
- **"Next" could skip room five on a narrow window** (F3-2), and **the page could move on by itself after eight minutes** (F3-3), and both passed. The code that moves the visitor is now pinned by its hash, nothing outside it may scroll or take the keyboard, the walk is pressed at six widths, and the page is left alone for 40,000 frames in six places.
- **A task could mark a wrong answer right** (F3-4), and on the shipped page room three marked "16,8" right while right answers typed in ordinary ways were called wrong (F3-5). Answers are now read however they are typed; one the page cannot read is "NOT MARKED", not FAIL; and each task is tested over hundreds of generated answers.

Among the rest: two of the three tasks could be answered by pressing a button in the same room, so rooms one and three have new tasks (find a second input that the first line sends to -1/4; count the numbers that divide 120). A post by Alpöge about his own code had been set down as if it answered Granville; it no longer is. The short prime test was called "certain" beside "if the proof stands"; every such sentence and the printed line now carry the condition, and `./verify` requires it. The study's "before" questions were in the last room; a link ending in `#study` now opens the page on them, and the answers say whether they came first. The Tab key could carry a visitor into another room; parts out of view are now set aside from it. The labels of rooms one and two say in the open that no use is known and that the gain is small.

**The owner, the same day:** "instead of 'go on' replace with text 'next'", which is done, and "don't automatically move between screens on timer". The second was said of a test of ours: a half-hour run in the owner's browser that pressed the focused button every twenty seconds, which to anyone watching is the page moving by itself. The run was stopped. Seventeen of its twenty-one samples were taken with the tab hidden, so nothing from it is recorded, and the half-hour run (G8) is still owed. `CLAUDE.md` now says not to run such a test in a tab the owner is watching.

**Amendments 9 to 15** of the third edition record each change of rule, with its reason.

**The self-test** now forges the stamps in every case (the looks' hash, the two pins, the guide's hash), so that a fault must be caught by a check that reads the page and not by a stamp gone stale. It has 27 new cases from this round: 346 faults and 3 controls in all. `AVT_DRY=1` tries every case's change against the files without running it, to find cases that are out of date.

**What the looks found.** The page was walked in a real browser at seven sizes. Two of the first walks reported words cut off, and neither report was what it seemed.

- At 360 by 640 the look tool had scanned while a screen was still sliding. It waited a fixed time after each press, and one slide took longer.
- At 1920 by 1080 the cause was the page. On a wide screen the last screen of a room's words never came to rest. Each time the page settled it measured its padding column afresh, which made the row of screens shorter for an instant; the browser pulled the screen back about 900 pixels, and the page slid it into place again. This went on without end, about once every 1.3 seconds. Earlier walks at this size had passed because they happened to look between slips, and the test that leaves the page alone for 40,000 frames passed because its stand-in lays nothing out. So the page did move by itself, in one place, and nothing here had seen it.

The page now changes the padding only when the count of columns calls for it. The look tool waits after each press until everything that slides sits on a whole screen, reports any press that never got there, and leaves each room's last screen alone for two and a half seconds to see whether it moves. `./verify` requires that of every walk (amendment 16).

The walks on record, all with the tool as it now is: 116 screens at 320 by 568, 87 at 360 by 640, 64 at 390 by 780, 94 at 780 by 390, 34 at 768 by 1024, 29 at 1416 by 707, 21 at 1920 by 1080. At each, 739 things looked at, nothing cut off, every press ended at rest, nothing moved when left alone. All are frames set to a size on one desktop, and are recorded as that. By hand, in the laptop-sized frame: the real Tab key stayed on the screen in view in three places in room one, and a link ending in `#study` opened on the four first questions with no picture in view.

Two blemishes were seen and left: "Next page" is still shown on the very last screen, where it does nothing; and at the laptop size the empty top edge of a box sits at the foot of one screen with its contents on the next.

`./verify`: exit 2. B1 is open, as it must be until a round confirms the repairs. The full self-test against this page is recorded in the next entry.
