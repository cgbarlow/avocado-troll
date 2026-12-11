# avocado-troll

An attempt to test one hypothesis: that the mathematics proved with AI assistance in 2026 can be turned into something that helps people in a way a non-mathematician can see and appreciate.

The full prompt this project works from is recorded verbatim in [docs/00-prompt.md](docs/00-prompt.md).

## Status

**Iteration 0, 2026-12-11.** Research is written up and the success criteria are drafted. Nothing has been built or proved yet.

What the research found, in short:

- The 2026 results are real and several are small enough for anyone to check. I rebuilt the new 668×668 Hadamard matrix and confirmed it, and confirmed the Jacobian counterexample by hand.
- The Riemann hypothesis has a Lean proof accepted by several independently written checkers. No mathematician has yet read it through.
- No single 2026 theorem, used as a tool, yet gives a regular person a significant benefit. The project therefore builds on what the results show together: that people can check a machine far more capable than they are.
- Three of the hypothesis's four claims are about how people react, which only people can settle. The criteria separate what can be proved here from what needs a study.

Next: Council review of the criteria, then freeze them and build.

## Layout

| Path | Contents |
| --- | --- |
| `docs/00-prompt.md` | The original prompt, verbatim |
| `docs/01-research.md` | What was proved in 2026, what it can do, how the Claude Code team works, the two communities |
| `docs/02-success-criteria.md` | What counts as success, fixed before building |
| `specs/success-criteria.aisp` | The same criteria in AISP, for agents |
