# avocado-troll

**Wild, and exact.** Four live pictures drawn from mathematics that people found with AI systems in 2026, with what each is for, and the means to check them yourself.

**Live: https://cgbarlow.github.io/avocado-troll/** (the file [`index.html`](index.html), which `./verify` requires to be [`site/index.html`](site/index.html) byte for byte). One file. No AI inside, nothing sent over the network, every check runs on your own device.

| Picture | Made from | Under it |
| --- | --- | --- |
| **Three Lights** | The counterexample to the Jacobian conjecture, open since 1939 (Levent Alpöge with Claude, July 2026) | Three different points that one recipe sends to the same place. Check it by hand; change a number and watch the check fail. |
| **Four Voices** | The Hadamard matrix of order 668 (Alpöge, Voinov and Reynolds-Haertle with Claude, August 2026) | Four ragged strings that stack to a level line. Send a picture through noise with and without the grid. Check all 222,778 pairs of rows. |
| **The Ceiling** | Robin's inequality, which holds if the Riemann hypothesis does (proof posted by Alpöge with Claude, November 2026) | A million numbers under a limit set in 1984. Have your device test every one. |
| **The Unread** | That proof: 17,374,215 lines of Lean | One light for each line. Machines accept every line. No mathematician has read it through, and not everyone accepts it. |

The idea the page teaches is one sentence: **ask a machine for an answer you can check.**

## Status

**What is live** is the gallery, part built: six rooms side by side, each filling the screen. The first four hold one live picture each, with a short glass label and a rail of controls over it. "Go deeper" slides to that room's words: the people who asked the question and who answered it, what the mathematics is for, and a check you run yourself. "Next" moves to the next room; so does a swipe. Nothing scrolls. Room five says what the page does not show, and "Next" walks all of it before the last room.

`./verify` passes every criterion a program decides (A1 to A8, W1 to W4, W6, W7), the honest marking of the claims about people, and every check of the gallery that exists. It still says **incomplete**, for two reasons it prints itself:

- **The third edition is part built.** Built and checked: the rooms, the labels, the screens of words, swiping and one-button use, the people behind each question, a question still open in each of the first three rooms, something to try with a pencil in each of those rooms, and a last room that gives the habit as something to do tomorrow, says where it runs out, and names what to learn next. One step down, every room tells the same things under the same names in the same order; that criterion (G4) was the first of the gallery's to pass in full. Two more now do: a change of room is seamless (G3), by test, by eye and by the clock; and the project is of practical use as far as a program can tell (G7), with a [guide for parents, teachers and galleries](docs/guide.md) and a licence. Owed: looks on a real phone and a real wall display; a run with a screen reader; a half-hour run; and two things only the reviewer can judge, whether each life is told fairly and whether each task takes thought. `./verify` lists what is owed under G1 to G8 and prints PART, never PASS, for a criterion that is only part built.
- **The independent review (B1) is open.** A third round ([report](proof/reviews/dragon-round-3.json)) found 5 critical, 14 major and 8 minor faults, among them that one style rule could hide every required limit while `./verify` still passed, and that a task marked a wrong answer right. Each is answered in [`proof/findings.json`](proof/findings.json) and the repairs are in, but a finding is closed only when a later round confirms it. That round was also cut short and says so. No review covers the page as it now is. Whether each person's story is told fairly is for that review: a program cannot judge it.

The gallery is written with a fourteen-year-old who likes mathematics in mind, and its aim is practical: a habit to use with any AI system, something learned, and something free for a parent, a teacher or a gallery to run. Its criteria were reviewed by the Council, changed by the owner's notes on the first prototype, and frozen before building ([third edition](docs/02-success-criteria.md)).

Nothing here shows yet that anyone is moved, taught or helped. Those are claims about people, each recorded as a `sorry` until real people answer.

Run `./verify` to see the current state for yourself. It needs Python 3 and Node 20 or later, no packages, and about 45 seconds. It fails, with exit 1, for any page that has not been looked at in a real browser since it last changed.

## What this project is

The [prompt](docs/00-prompt.md) asked for a proof of a hypothesis: that the mathematics solved with AI in 2026 could be used for something that helps people significantly, that regular people would appreciate and be amazed by, that would unify mathematicians who welcome AI with those who are upset by it, and that would calm people who fear AI and give them hope.

Most of that hypothesis is a claim about how people will react. Nothing run from a terminal can prove such a claim, and this project does not pretend to. What it does is treat the hypothesis the way the 2026 proofs themselves were treated:

- The hypothesis is broken into small statements, kept in a [ledger](proof/ledger.json).
- Each statement is **checked** (a program decides it and anyone can rerun the program), **cited** (a named source says it, and the exact sentence and a hash of the fetched copy are recorded), or **sorry** (not established, and said so). `sorry` is the word Lean uses for a gap left in a proof.
- One command, `./verify`, replays everything and prints the count of sorries.
- The mathematics is checked by two programs, in two languages, written by two agents that did not see each other's work. They have to agree.

## What is and is not established

**Established, and checkable by you:**

- The three results are real, and every mathematical statement on the page has been recomputed by two independent checkers that agree on all 41 facts.
- Every sentence on the page is recorded word for word in the ledger. Of its 120 statements that are not about people, 40 are checked by program, 50 are cited to an outside source with the exact supporting sentence (182 quotations, each found in the fetched copy of its source), and 30 are headings, instructions and the page speaking about itself, recorded but not checked.
- The page's own code, run outside a browser, agrees with the checkers, and its real buttons print FAIL for every tampered input they were given (152 checks). The pictures are tested for what they ask to be drawn, not for how they look: looks are recorded by eye.
- The verifier itself can fail: deliberate faults are introduced one at a time, most of them first used against it by an independent reviewer, and it must catch each. On the scrolling page it caught 257 of 257. Against the gallery with its people it caught 279 of 285, and the misses were real: the page had grown so long that a hard passage no longer moved its reading grade. The grade is now measured room by room and passage by passage as well. The next full run caught 308 of 309; the miss was real too (a fourth example let an emptied one through) and is fixed. The run after that (323 cases) caught 320 of 320. The self-test now has 349 cases, 27 of them from the reviewer's third round, and forges every stamp so that a fault must be caught by a check and not by a record gone stale; its run against the page as it stands is not yet recorded here.
- The page carries a Content-Security-Policy that stops it loading anything. A reviewer showed this does not stop navigation or WebRTC, so it is a partial guarantee.

- The Riemann proof is disputed in print, and the page says so wherever it says the proof was checked.

**Not established (5 sorries, with two more to come in the third edition):**

| | Claim from the prompt | What would settle it |
| --- | --- | --- |
| C1 | Regular people can appreciate it | 30 or more non-mathematicians use the page; 80% complete two checks and say correctly what they checked |
| C2 | It blows their minds | Median surprise of 4 out of 5 |
| C3 | It calms people who fear AI and gives them hope | Worry falls and hope rises by half a point or more, beating a comparison group; a rise in worry counts against |
| C4 | It unifies mathematicians | 10 or more who welcome AI and 10 or more who are troubled by it both rate their agreement at 4 out of 5 or higher |
| C5 | It helps | Two weeks later, 30% say they have since asked an AI for an answer they could check |
| C6 | Young people are drawn in, learn and want more (third edition) | 10 or more visitors aged 12 to 16, with a guardian's consent: 80% reach the last room, 60% get one "Try it yourself" right, and the median wish to learn more is 4 of 5 |
| C7 | People who choose what galleries show would show it (third edition) | 3 or more such people; median 4 of 5 |

The thresholds were fixed before anything was built. [The study protocol](docs/05-study-protocol.md) has the messages to send, and `tools/study_analyze.py` scores the answers. The page carries the questionnaire and a "Copy my answers" button, so a study needs nothing but the page and a way to reply.

**Findings that cut against the hypothesis, kept in view:**

- No single 2026 theorem is yet a significant practical tool for a regular person ([research, section 2](docs/01-research.md)). The page says so. The use this project found for the solved mathematics is what the results show together: finding them was beyond people, and checking them was not.
- "Unify the global community of mathematicians" cannot be established by any study this project could specify. C4 tests something smaller and says so.
- No mathematician has read the Riemann proof through, two of the three results came from AI systems that are not public, and a checked proof is not an understood one. The person who announced all three results works for the company that makes the AI system, and that system wrote this page. These are stated on the page as facts.
- `./verify` can show that the page says what the ledger records and that each quotation is in its source. It cannot judge whether a quotation supports the sentence that leans on it. That takes a reader.

## How it was made

The prompt asked for the working methods described by the Claude Code team in late 2026. [The research notes](docs/01-research.md) list them with sources. The ones this project leans on:

| Practice | Here |
| --- | --- |
| Give the model a way to verify its own work | `./verify` is the definition of done; nothing is reported that it does not print |
| State outcomes, constraints and verification, not steps | [Success criteria](docs/02-success-criteria.md) written and frozen before building |
| Reviewers with fresh context that know nothing of each other | The second checker was written blind from a brief; the Dragon reviewed with none of the builder's reasoning |
| Loops with a machine-checked exit | Build, verify, attack, log; stop only when the verifier passes and no critical finding is open |
| Keep agent-ready knowledge in the repository | [`CLAUDE.md`](CLAUDE.md) |

Also used, as the prompt suggested: the Campaign Mode **Council** reviewed each edition of the criteria before building and has raised 60 objections, all accepted ([dispositions](docs/03-council.md)); the Campaign Mode **Dragon** attacked the finished work, found five critical faults in its first round, and in its second confirmed eleven repairs, found six incomplete and raised five new critical faults in the verifier ([findings](proof/findings.json), [iteration log](docs/04-iterations.md)); and **AISP** was used for the success criteria and for every agent-to-agent brief ([`specs/`](specs/)).

Whether this has been done before: three searches found no earlier page that lets non-specialists check these results, and no earlier ledger-and-verifier treatment of a claim like this one. That is "no precedent found", not proof that there is none.

## Layout

| Path | What it is |
| --- | --- |
| [`site/index.html`](site/index.html) | The page. One file. |
| [`index.html`](index.html) | The published copy that GitHub Pages serves. Identical to the page, and `./verify` checks that it is. |
| [`proof/owner.json`](proof/owner.json) | The owner's reaction to each thing shown, word for word. |
| [`proof/looks.json`](proof/looks.json) | Looks taken in a real browser, each marked as a real device or a window set to a size. [`tools/look.js`](tools/look.js) takes one. |
| [`proof/carried.json`](proof/carried.json) | What the scrolling page held, so that `./verify` can require that the gallery lost none of it. |
| [`prototypes/`](prototypes/) | Pictures and forms tried before they were built in. Not checked by `./verify`. |
| [`verify`](verify) | Replays the ledger and prints the verdict. |
| [`proof/ledger.json`](proof/ledger.json) | Every statement, with its status and its evidence. |
| [`proof/sources.json`](proof/sources.json) | The sources, with retrieval date and SHA-256. |
| [`proof/findings.json`](proof/findings.json) | The Dragon's findings and what was done about each. |
| [`kernel/`](kernel/) | The two independent checkers (Python and Node). |
| [`data/`](data/) | The counterexample's formulas, the grid's construction, and the pictures' drawing programs. |
| [`tools/`](tools/) | The page-code and button tests, the verifier's self-test, the wording recorder, the source re-fetcher, the study scorer. |
| [`specs/`](specs/) | Criteria and agent briefs in AISP; the list of facts to compute. |
| [`docs/00-prompt.md`](docs/00-prompt.md) | The original prompt. |
| [`docs/01-research.md`](docs/01-research.md) | What was proved in 2026, what it can do, how the Claude Code team works. |
| [`docs/02-success-criteria.md`](docs/02-success-criteria.md) | The frozen criteria and the verdict rule. |
| [`docs/03-council.md`](docs/03-council.md) | The Council's objections and dispositions. |
| [`docs/04-iterations.md`](docs/04-iterations.md) | What happened in each iteration, including what went wrong. |
| [`docs/05-study-protocol.md`](docs/05-study-protocol.md) | How to settle the seven sorries with real people, with the rules for visitors aged 12 to 16. |

## Licence

The [Apache License, version 2.0](LICENSE), chosen by the owner. Anyone may use this, show it, copy it and change it, at no cost. The short passages the page quotes from other people are listed with their sources in `proof/sources.json` and remain theirs.

## Credit

The mathematics is the work of Levent Alpöge, Philippe Voinov, Saul Reynolds-Haertle and the Claude models they worked with; of Shuhong Gao and Ed Pegg, whose written-out versions were used; of Andrew Sutherland, Luke Sernau, the Lean FRO and the Mathlib Initiative, who checked and re-checked the Riemann proof; and of Keller, Riemann, Hadamard, Robin, Schoenfeld, Miller and Bach before them. This repository adds no mathematics. It was written by Claude (Anthropic) at the request of the repository's owner, which is one more reason to run the checks.
