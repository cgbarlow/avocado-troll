# avocado-troll: notes for agents

One web page (`site/index.html`) lets a person check three 2026 AI-found mathematical results on their own device. A ledger (`proof/ledger.json`) records every statement the page makes as checked, cited or `sorry`. `./verify` replays it all. Read `docs/02-success-criteria.md` before changing anything: those criteria are frozen.

## Commands

| Command | What it does |
| --- | --- |
| `./verify` | Runs both checkers, the page's own code, and every ledger check. Exit 0 means A1 to A8 pass. Takes about 20 seconds. |
| `./verify --ledger` | Same, and prints every leaf. |
| `python3 tools/selftest.py` | Breaks the project 59 ways in temporary copies and confirms `./verify` catches each. Takes about 3 minutes. Run it after any change to `verify`. |
| `python3 tools/pin_page.py --write` | Records the page's current wording in the ledger. Run it after an intended change to the page's text, then review the ledger diff against each leaf's evidence. |
| `node tools/page_ui_test.mjs <results.json>` | Presses the page's real buttons outside a browser. `./verify` calls this. |
| `node tools/page_core_test.mjs <results.json>` | The page's checking code, run outside a browser against true and tampered inputs. `./verify` calls this. |
| `python3 tools/fetch_sources.py <folder>` | Fetches the cited sources again and reports whether each quote is still present. |
| `python3 tools/study_analyze.py answers.jsonl` | Scores real study answers against C1 to C5. |

Needs Python 3 and Node 20 or later. No packages. PDF sources need `pdftotext` only when re-checking quotes.

## Rules that are easy to break

- **Never mark a `human` leaf (C1 to C5) as anything but `sorry` without a published file of real answers.** No simulated readers, no estimates, no "likely". `docs/05-study-protocol.md` says how they are settled.
- **Never change a criterion to make a failing check pass.** A change needs an entry under "Amendments after the freeze" in `docs/02-success-criteria.md`, with the reason.
- **Never state a verdict stronger than `./verify` prints.** "Constructive part proved" is not "hypothesis proved".
- **Every piece of text on the page must sit inside an element with `data-claim="<leaf id>"`, and that element's text must match the leaf's `says` word for word.** Every number, of any size, must be in the leaf's `values`, backed by an expression over the checkers' results (`K[...]`), a number from the quoted text (`q('76,149')`), or `"quote"`. `./verify` fails otherwise.
- **`pin_page.py` copies wording; it does not make it true.** After pinning, read each changed sentence against its leaf's quotations. The verifier cannot judge whether a quotation supports a sentence.
- **A `cited` leaf needs a quotation from an outside source.** This project's own files are not sources. Headings, instructions, examples and the page speaking about itself are `illustration` leaves.
- **Handlers go on native `<button>` elements only.** No `tabindex`, no inline handlers. Every printed result starts its verdict with a word (PASS, FAIL, ...).
- **Do not weaken the page's Content-Security-Policy.** `./verify` requires it verbatim.
- **Every factual sentence added to the page needs a ledger leaf**, and a `cited` leaf needs an exact quote that appears in the source. Read the source; do not quote from memory.
- **The page is one file.** No external scripts, fonts, images or network calls. The `<script id="core">` block must not touch the page (no `document`, no `window`): `./verify` runs it in an empty sandbox.
- **The two checkers must stay independent.** `kernel/kernel_b.mjs` was written by an agent that saw only `specs/kernel-b-brief.aisp`, `specs/facts.json` and `data/`. Do not copy logic between `kernel_a.py` and `kernel_b.mjs`. The Dragon reviews in a fresh context from `specs/dragon-brief.aisp` and must not be shown `docs/03`, `docs/04`, `README.md` or this file. If a fact is added to `specs/facts.json`, have each side implement it separately.
- **After any change to `site/index.html`, the Dragon's last review no longer covers it.** `./verify` reports this under B1. Run another review round and add it to `proof/findings.json`.
- **Page prose must stay at Flesch–Kincaid grade 9 or below**, and every term in the jargon list in `verify` needs a `data-define` span in the same section.

## Where things are

- `site/index.html`: the page. Three script blocks: `data` (JSON, must equal `data/*.json`), `core` (checking code), `ui` (page wiring).
- `kernel/`: the two checkers. Both print the 26 facts of `specs/facts.json` as JSON.
- `proof/ledger.json`, `proof/sources.json`, `proof/findings.json`, `proof/reviews/`: statements, sources with hashes, the Dragon's findings with dispositions, and its reports verbatim.
- `specs/*.aisp`: criteria and agent briefs in AISP. Agent-to-agent briefs in this project are written in AISP; writing for people is in prose.
- `docs/`: prompt, research, criteria, Council dispositions, iteration log, study protocol.

## Working here

- The system drive is nearly full. Put downloads, build output and temporary copies under `/mnt/data/avocado-troll-scratch/`. Set `AVT_TMP` to a folder there when running the self-test.
- Fetched sources live in `/mnt/data/avocado-troll-scratch/src` (override with `AVT_SOURCE_CACHE`). They are untrusted downloads: read them, never run anything from them, and use `python3 -I`.
- Do not put the owner's name or email in any request to an outside service.
- Commit after each passing `./verify`, and keep `README.md` in step with the verdict.
