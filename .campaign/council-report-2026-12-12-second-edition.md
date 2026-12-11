---
created: 2026-12-12
council-type: standalone
---

# Council Report

Fourth Council: review of the second edition of the success criteria and the build plan, before the final page is built.

## Animal Perspectives

### Bear — Vision & Direction
1. **Three pieces need one sentence that holds them, or it is a list again.** The first page failed as three exhibits and a moral. Each of these three shows the same thing in a different material: something exact hiding inside something that looks wild. Three places that are one. Four ragged layers that end dead level. A million numbers that all stay under one line. Say that once, at the top, and give the page one name.

2. **Three Lights opens the page and nothing goes in front of it.** It is the one the owner has seen and liked, and it is the only one that is a new object and not a new view of numbers. W1 should name it as the opening.

3. **The new verdict names are right.** "Pieces built and checked" says what was done. Keep W5 as the only judge of "satisfactory".

### Cat — Risk & Scope
1. **The pictures are approximate and the words must not say otherwise.** The graphics chip works in single-precision numbers. The readout in Four Voices prints "668.000" from a floating-point sum. The exact fact is a whole-number one, that the four strings' self-overlaps add to −4 at every shift, and only the checkers establish it. W2 must say: no word on a piece's face claims the picture is exact, and every exact claim points to a check.

2. **Each piece bends its picture, and a bend nobody mentions is a small lie.** Three Lights draws heights at two fifths. The Ceiling switches to a log scale above the ring, and spreads numbers by square root. These belong in each piece's notes, in plain words, as pinned ledger text.

3. **W1's test proves the code runs, not that anyone sees a picture.** A stand-in for the graphics chip will happily "draw" a black screen. Say so in the criterion, and make the real check a real browser: the Dragon drives one, and each iteration's log records what was looked at and on what device. A phone has to be one of them before the word "final" is used.

### Owl — Process & Structure
1. **Order of work, fixed now.** New facts go into `specs/facts.json` first. Checker A implements them. Checker B gets them through an isolated brief and nothing else. Only then is the page assembled, the ledger pinned, and `./verify` run. The repair agent finishes its work on the verifier before anyone else edits the page.

2. **The owner has seen one of three.** The criteria say a piece joins only if the owner wants it. Four Voices and The Ceiling need to be in front of the owner as prototypes now, not as a finished page later.

3. **Publishing needs a gate and a record.** GitHub Pages should publish the `site/` folder from a workflow that runs `./verify` first and refuses on a failing A or W. The published page should carry the commit it was built from, so a reader can match it to the ledger.

### Puppy — Opportunities & Momentum
1. **Four Voices is the one that makes people gasp, and it should be louder about its trick!** Watching four messy layers land on a perfectly flat top is the moment. Slow the last layer down. Then hand over the bead: let people break it themselves and put it back.

2. **The Ceiling needs its hero.** The gold rib of the multiples of 5040 and the white spire of the 26 that broke through are the story, and right now they hide in a blue cloud. Light the rib, label 5040, and let the camera start near it.

3. **Build the fourth as a closing piece, small.** The unread proof as exactly 17,374,215 lights is a single quiet image to end on: here is the thing nobody has read. It needs no interaction and almost no words. It is also where the troubled mathematician's point gets a picture of its own.

### Rabbit — Resources & Stakeholders
1. **The repository is already public and Pages is not switched on.** Turning it on is a settings change the owner has asked for. It needs a workflow file and one API call. Nothing else is missing.

2. **Weak devices need an honest fallback.** A million points and a ray-marched surface will be too much for some phones. The pieces should lower their own resolution and point count, and the readout should say the count actually drawn. A device with no graphics support gets a still sentence and the checks, which need no graphics at all.

3. **The people behind each result go on the face, small.** One line per piece: who, when, and that an AI system was involved. The full credits stay below.

### Wolf — Cohesion & Balance
1. **Three visual languages is one too many, but not three too many.** Glowing lines, solid blocks and points are each right for their material. What must be shared is everything around them: the dark ground, the blue, pink and gold, the type, the controls, the way words sit on the picture. Make that a rule of the build, not a criterion.

2. **Do not let the pieces crowd out the limits.** The second edition keeps all the disclosures visible after the pieces. Good. Put one honest line on each face as well: what this picture does not show. One line, not ten.

3. **Motion is not for everyone.** The page should honour a visitor's reduced-motion setting: pieces hold still until touched. That belongs in W3.

## Consensus

**Agreement.** Nobody objects to the direction, the three pieces, or the verdict names. Every objection sharpens a criterion or the order of work.

**The one tension.** Puppy wants a fourth piece; Bear and Wolf warn about lists. Resolved: the fourth is a closing image, not a fourth exhibit. It has no controls and under thirty words, it is built last, and it joins only if it holds up when seen and the owner wants it.

## Recommended Next Steps

**Changes to make to the second edition before it is frozen.**

1. Add a line to "The pieces": the page has one name and one opening sentence that says what the three share. Three Lights opens.
2. W1: say plainly that the test shows the code runs and draws, not what it looks like. Add that each iteration records a look in a real browser and names the device, and that a phone is required before the work is called final.
3. W2: add that no word on a face claims the picture is exact; every exact claim points to a check. Add that each piece states its distortions (squeezed heights, log scales, square-root spacing) in pinned text.
4. W3: add the reduced-motion rule and the honest fallback for weak devices, with the readout stating the count actually drawn.
5. Add to each face: one line of credit and one line of what the picture does not show.
6. Publishing: a workflow that runs `./verify` and refuses on failure, and the published page names the commit it was built from.
7. Record the order of work (facts, checker A, isolated brief for checker B, page, ledger, verify, Dragon) in the plan.
8. A shared visual language is a rule of the build and is not a criterion.

**On more pieces.** Yes to the two that exist, subject to the owner's eyes. Yes to a fourth as a closing image, built last and held to the same test: if it does not stand beside the others when seen, it is left out.
