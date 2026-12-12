# avocado-troll: notes for agents

One web page (`site/index.html`, published as `index.html` at the root) shows four live pictures drawn from three 2026 AI-found mathematical results, says what each is for, and lets a person check them on their own device. A ledger (`proof/ledger.json`) records every statement the page makes as checked, cited or `sorry`. `./verify` replays it all. Read `docs/02-success-criteria.md` before changing anything: those criteria are frozen. It has three editions; the third ("the gallery") governs what is built next, and the owner's notes at its end override the Council where they say so.

## Commands

| Command | What it does |
| --- | --- |
| `./verify` | Runs both checkers, the page's own code, and every ledger check. Exit 0 means every A and W criterion a program decides, and both B criteria, pass. Exit 2 means only the review (B1) is open. Exit 1 means something is wrong: never push that. Takes about 45 seconds. |
| `./verify --ledger` | Same, and prints every leaf. |
| `python3 tools/selftest.py` | Breaks the project about 350 ways in temporary copies and confirms `./verify` catches each. Takes about 25 minutes; set `AVT_JOBS` to run cases side by side. `AVT_ONLY="words|more words"` runs only the cases whose names contain them, for use while writing a case: it says it was a subset, and is never the run to report. `AVT_DRY=1` only tries each case's change against the files, to find cases that are out of date. Run it after any change to `verify`. |
| `python3 tools/repin.py` | Fills verify's two pins after an intended change to the code that moves the visitor or to a layout rule. Read the diff of `verify` afterwards, take the looks again, and run the self-test. |
| `python3 tools/pin_page.py --write` | Records the page's current wording in the ledger. Run it after an intended change to the page's text, then review the ledger diff against each leaf's evidence. |
| `node tools/page_ui_test.mjs <results.json>` | Presses the page's real buttons outside a browser. `./verify` calls this. |
| `node tools/page_core_test.mjs <results.json>` | The page's checking code, run outside a browser against true and tampered inputs. `./verify` calls this. |
| `python3 tools/fetch_sources.py <folder>` | Fetches the cited sources again and reports whether each quote is still present. |
| `python3 tools/study_analyze.py answers.jsonl` | Scores real study answers against C1 to C7. |

Needs Python 3 and Node 20 or later. No packages. PDF sources need `pdftotext` only when re-checking quotes.

## Rules that are easy to break

- **Never mark a `human` leaf (C1 to C7) as anything but `sorry` without a published file of real answers.** No simulated readers, no estimates, no "likely". `docs/05-study-protocol.md` says how they are settled.
- **Never change a criterion to make a failing check pass.** A change needs an entry under "Amendments after the freeze" in `docs/02-success-criteria.md`, with the reason.
- **Never state a verdict stronger than `./verify` prints.** "Constructive part proved" is not "hypothesis proved".
- **Every piece of text on the page must sit inside an element with `data-claim="<leaf id>"`, and that element's text must match the leaf's `says` word for word.** Every number, of any size, must be in the leaf's `values`, backed by an expression over the checkers' results (`K[...]`), a number from the quoted text (`q('76,149')`), or `"quote"`. `./verify` fails otherwise.
- **`pin_page.py` copies wording; it does not make it true.** After pinning, read each changed sentence against its leaf's quotations. The verifier cannot judge whether a quotation supports a sentence.
- **A `cited` leaf needs a quotation from an outside source.** This project's own files are not sources. Headings, instructions, examples and the page speaking about itself are `illustration` leaves.
- **Handlers go on native `<button>` elements only.** No `tabindex`, no inline handlers. The one exception is the swipe listener on `main` (third edition, amendment 1): it may only call what a button calls. Every printed result starts its verdict with a word (PASS, FAIL, ...).
- **Nothing moves by itself, and never test it in a tab the owner is watching.** The code that moves the visitor is pinned by hash in `verify`; nothing outside it may scroll, take the keyboard or set a part aside. A test that presses buttons on a timer looks, to someone watching, like the page doing it: run such a test in a frame of its own (`frame.html` in the scratch folder), and say so first.
- **A study link ends in `#study`.** One line of the page reads the address, word for word and once (`STUDY_LINK` in `verify`). Add no other.
- **Do not weaken the page's Content-Security-Policy.** `./verify` requires it verbatim.
- **Every factual sentence added to the page needs a ledger leaf**, and a `cited` leaf needs an exact quote that appears in the source. Read the source; do not quote from memory.
- **The published copy must equal the page.** After any change to `site/index.html` run `cp site/index.html index.html`. `./verify` fails if they differ. GitHub Pages serves the root of `main` with no gate, so never push a commit on which `./verify` exits 1.
- **A sentence about a person is a cited leaf with `era` (`before` or `2026`) and, for people from before 2026, `people`.** No motive without the person's own words or a named account. Living people: role, workplace as a source states it, their published words. No images of anyone. `specs/people-brief.aisp` is the brief for gathering more; its notes are in `/mnt/data/avocado-troll-scratch/people/NOTES.md`.
- **After any change to the page, take the looks again**: serve the page, run `tools/look.js` in a real browser at a phone, a laptop and a wall size, and record the result in `proof/looks.json` with the page's hash. Also record one look by eye at a change of room on that page (the entry's `what` must say "change of room"): the owner does not want a GIF kept, so this and each walk's slowest move stand in for the moving capture. The sizes are a small phone (320 by 568), a phone upright and sideways, a laptop and a wall. `./verify` counts a walk only if its hash is the page's; until then it **fails with exit 1**, so looks come before any commit that changes the page. Mark a window set to a size as that, never as the device.
- **Pictures are tested for what they ask to be drawn, not for how they look.** A look by eye is recorded, with the device and whether it was real or a window set to a size. Never record an emulated look as a device.
- **`proof/owner.json` holds the owner's words verbatim.** Add each reaction as given; never paraphrase, never infer approval.
- **Nothing that identifies the owner's family goes in the repository** or in any request to an outside service.
- **The page is one file.** No external scripts, fonts, images or network calls. The `<script id="core">` block must not touch the page (no `document`, no `window`): `./verify` runs it in an empty sandbox.
- **The two checkers must stay independent.** `kernel/kernel_b.mjs` was written by an agent that saw only `specs/kernel-b-brief.aisp`, `specs/facts.json` and `data/`. Do not copy logic between `kernel_a.py` and `kernel_b.mjs`. The Dragon reviews in a fresh context from `specs/dragon-brief.aisp` and must not be shown `docs/03`, `docs/04`, `README.md` or this file. If a fact is added to `specs/facts.json`, have each side implement it separately.
- **After any change to `site/index.html`, the Dragon's last review no longer covers it.** `./verify` reports this under B1. Run another review round and add it to `proof/findings.json`.
- **Page prose must stay at Flesch–Kincaid grade 9 or below**, in every room, with no passage of 25 words or more above grade 16; each label, and each of rooms five and six, at grade 7 or below; and every term in the jargon list in `verify` needs a `data-define` span in the same section.

## Where things are

- `site/index.html`: the page. Three script blocks: `data` (JSON, must equal `data/*.json`), `core` (checking code), `ui` (page wiring and the pictures). `data/pictures.json` holds the pictures' drawing programs.
- `index.html`, `.nojekyll`: the published copy for GitHub Pages.
- `proof/carried.json` (frozen: what the scrolling page held), `proof/looks.json` (looks in a real browser), `tools/look.js` (takes one: run it in the page).
- `docs/guide.md`: the guide for parents, teachers and galleries. Every button it names in quotation marks must be on the page; `./verify` checks.
- The gallery's layout rests on a few named exceptions in `verify` (`CSS_ALLOWED`, `GLASS_GROUNDS`). Do not add one without an amendment. `G_OWED` in `verify` lists what of the third edition is not built: remove an entry only when a check that decides it exists and passes.
- `prototypes/`: forms tried before they are built in. Not checked. `prototypes/gallery.html` is the current form of the third edition.
- `kernel/`: the two checkers. Both print the 41 facts of `specs/facts.json` as JSON.
- `proof/ledger.json`, `proof/sources.json`, `proof/findings.json`, `proof/reviews/`: statements, sources with hashes, the Dragon's findings with dispositions, and its reports verbatim.
- `specs/*.aisp`: criteria and agent briefs in AISP. Agent-to-agent briefs in this project are written in AISP; writing for people is in prose.
- `docs/`: prompt, research, criteria, Council dispositions, iteration log, study protocol.

## Working here

- The system drive is nearly full. Put downloads, build output and temporary copies under `/mnt/data/avocado-troll-scratch/`. Set `AVT_TMP` to a folder there when running the self-test.
- Fetched sources live in `/mnt/data/avocado-troll-scratch/src` (override with `AVT_SOURCE_CACHE`). They are untrusted downloads: read them, never run anything from them, and use `python3 -I`.
- Do not put the owner's name or email in any request to an outside service.
- Commit after each passing `./verify`, and keep `README.md` in step with the verdict.
