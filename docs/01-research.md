# Research notes

Gathered 2026-12-11. My own knowledge stops at June 2026, so everything later comes from sources fetched that day. Where I read a primary source myself (a paper, a repository, a verification log) I say so; the rest came through web search or summaries and is marked as reported.

## 1. What was actually proved in 2026

### Results I checked myself from primary sources

| Result | Date | What it says | How I checked |
| --- | --- | --- | --- |
| Counterexample to the Jacobian conjecture, dimension 3 (Alpöge, with Claude Fable 5) | 19 Jul | A polynomial map of 3-space whose Jacobian determinant is the constant −2, yet which sends three different points to the same place. The conjecture dates from 1939. | Read the explicit formulas in Gao, arXiv:2608.00222v2 §3.4. Confirmed the three-point collision by hand arithmetic. |
| Hadamard matrix of order 668 (Alpöge, Voinov, Reynolds-Haertle, with Claude) | 12 Aug | A 668×668 grid of +1/−1 in which every two rows agree in exactly half their positions. 668 had been the smallest unsettled order since 2005. | Rebuilt the matrix from the four 166-term sequences in Ed Pegg's Wolfram notebook (19 Sep) and tested all 222,778 pairs of rows: every pair is exactly orthogonal. |
| Riemann hypothesis, and the generalized Riemann hypothesis for Dirichlet L-functions (Alpöge, with Claude) | 20 Nov | Five Lean theorems: Mathlib's `RiemannHypothesis`, and that every zero of every Dirichlet L-function in the critical strip lies on the critical line. | Read Andrew Sutherland's verification pages at MIT (statements, logs, checker versions) and the README of the shorter proof. I did not rebuild the proof: this machine has no Lean and too little free memory. |

### What "checked" means for the Riemann proof

From Sutherland's page (math.mit.edu/~drew/grh/, last updated 27 Nov) and the joint statement of the Lean FRO and the Mathlib Initiative (21 Nov):

- The original proof is 175,187 files and 17,374,215 lines of Lean. A shorter version (lsernau/grh-lean, 25 Nov) proves the same five theorems in 76,149 lines of code.
- It uses only Lean's three standard axioms.
- The exported proof was accepted by Lean's own kernel and by independently written checkers: nanoda (Rust), con-leche, con-ron and lean4lean. con-leche and con-ron come with a formal proof that they cannot accept a false proof.
- The statement was matched against a challenge file that imports only Mathlib, by two independent comparison tools.
- nanoda checked the full 61.6 GB export in 27 min 42 s on 80 threads.
- Scope, in the page's words: "Dedekind zeta functions, Hecke L-functions and automorphic L-functions in general are not among the statements that were checked."

Three consequences with no mention of zeta zeros have also been machine-checked:

- **Robin's inequality**: for every whole number n above 5040, the sum of the divisors of n is less than e^γ · n · ln ln n.
- **Lagarias's inequality**, a variant using harmonic numbers.
- **Schoenfeld's bound**: |ψ(x) − x| < √x · ln²x / (8π) for x ≥ 73.2, which pins down how far the primes can stray from their predicted count.

What is not done: the shorter proof's README says "No mathematician has read it through, and no paper comes with it." Alpöge's own note says he released only Lean because a readable account did not yet exist, and that he intends "to understand and impart understanding of this argument". The Clay Institute reportedly moved the problem from "unsolved" to "active" on 4 Dec; its rules require publication and two years of acceptance.

### Reported, not checked by me

From Wikipedia's list of AI-assisted discoveries (which itself says "As of December 2026, the proofs have not been published in peer-reviewed journals") and related pages:

| Area | Reported results | Reported status |
| --- | --- | --- |
| Millennium problems | Navier–Stokes (OpenAI, 8 Sep; Alpöge and Buckmaster, blow-up without forcing, 20 Nov); Yang–Mills existence (OpenAI, announced 26 Oct) | Navier–Stokes unverified and priority disputed. Yang–Mills existence verified by a team led by David Gross; mass gap still open. |
| Long-open conjectures | Cycle double cover, Crouzeix, Sendov, unit distance (disproof), Borsuk in dimension 63, Köthe (disproof), Carathéodory (counterexample), a complex structure on the 6-sphere, invariant subspace problem (counterexample), smooth 4D Poincaré (disproof) | Ranges from "reviewed and considered correct" to "verification pending". |
| Formalisations | Fermat's Last Theorem in Lean (13 million lines in 11 days, reviewed by Kevin Buzzard); sphere packing in dimensions 8 and 24 | Formal checks done. |
| Algorithms and complexity | Deterministic 3SUM and all-pairs shortest paths slightly below the classical exponents; matrix multiplication exponent; VP ≠ VNP; strongly polynomial linear programming; proposed disproofs of the exponential time hypothesis; NP-hardness of approximating the closest vector problem | Mostly working papers. The ETH claims are under planned review. |
| Bulk | OpenAI released 722 papers on 6 Oct; three were retracted within three days. | An audit of OpenAI's ten August results (Sienicki and Sienicki, arXiv:2608.14673) found no confirmed substantive error in a principal result. |
| Statements only | On 7 Dec Alpöge posted claims on abc, effective Mordell, Vojta and more. The archive holds 41 Lean files of statements, each ending in `sorry`. | No proofs published. |

The pattern that matters for this project: results with a Lean proof or a finite certificate are settled fast and are widely believed. Results announced as papers alone are still argued over.

## 2. What the solved math can do for a non-mathematician

I looked for the shortest honest path from a 2026 theorem to a benefit someone could feel.

| Theorem | Practical consequence | Honest size of the benefit |
| --- | --- | --- |
| GRH for Dirichlet L-functions | Miller's primality test becomes a proof: an odd n is prime exactly when it passes the test for every base up to 2·ln²n (Bach, 1990, conditional on GRH until now). Related bounds on least non-residues and primes in progressions become unconditional. | Small. Existing randomised tests were already wrong with probability far below hardware failure. The gain is a certain answer from a program short enough to read. No known method to break RSA or anything else follows. |
| Hadamard matrix of order 668 | An error-correcting code of length 668 that survives 166 flipped bits per block; a weighing design for 667 quantities. | Small. Neighbouring orders already existed, and modern codes are more efficient. Its smaller cousin of order 32 carried Mariner 9's pictures from Mars in 1971. |
| Jacobian counterexample | Shows that "locally reversible everywhere" does not imply "reversible" for polynomial systems in three or more variables. | A warning rather than a tool. |
| Faster 3SUM, shortest paths, matrix multiplication | Better exponents. | None in practice: the gains appear only at sizes no computer will see. |
| Navier–Stokes, Yang–Mills, linear programming, ETH | Potentially large. | Unverified or disputed, so nothing can be built on them yet. |

**Finding.** No single 2026 theorem, taken as a tool, yet delivers a benefit a regular person would call significant. Claiming otherwise would be false.

**What the corpus does deliver** is a demonstrated fact about machines, visible in section 1: a system produced an argument no person could read in a lifetime, and people became sure of it anyway, without trusting the system or the company that built it. They did it with checkers small enough to be written several times over by different people. Finding was superhuman; checking stayed human-sized.

That fact bears directly on the three groups in the hypothesis:

- For someone afraid of AI, the fear is largely "it will be smarter than us and we will not be able to tell when it is wrong." The 2026 proofs are the first large-scale case where that did not hold.
- For mathematicians on both sides, it is the one thing they already agree on (section 4).
- For everyone, it suggests a habit that transfers outside mathematics: ask a machine for an answer that comes with something you can check.

The 2026 results are the only place this can be shown with real material rather than argued. Several of them are small enough for a person to check on their own phone in seconds. That is the use this project builds on.

## 3. How the Claude Code team works (late 2026)

Sources: a WorkOS write-up of an Acquired interview (2 Jun 2026), read in full, and an unofficial, dated collection of Cherny's public posts (SKZL-AI/boris-cherny-claude-code-playbook), whose later entries I have only as a summary. The CNN profile, the New Stack article and the YC talk could not be fetched. Newest first:

| When | Practice | How this project uses it |
| --- | --- | --- |
| Oct 2026 | Give outcomes and constraints, the effort to spend, and how the result will be verified. Do not give steps. | Every brief to another agent states the outcome, the constraints and the check. |
| Sep 2026 | Formal verification as routine: Cherny reports verifying the Claude Agent SDK with Lean. | Every mathematical claim in the artifact is re-derived by exact arithmetic, by two programs written independently. |
| Jul 2026 | Encode knowledge as artifacts agents can pick up cold (CLAUDE.md, review guides). Delete scaffolding every six months and re-add only what is still needed. | A short CLAUDE.md holding only rules this project has needed. |
| Jun 2026 | "My job is to write the loops": automated cycles that prompt Claude and decide what comes next. | The work runs as a loop with a machine-checked exit: build, verify, attack, repair. |
| May 2026 | Dynamic workflows: a first wave of agents does the work, a second wave verifies or summarises. | Wave one builds; wave two, with fresh context, checks and attacks. |
| Jan–Mar 2026 | Parallel sessions in separate worktrees; a second Claude reviews the plan as a staff engineer would; subagents for adversarial review, valued as "two context windows that know nothing of each other". | The second checker is written by an agent that never sees the first. The Council reviews the plan; the Dragon attacks the result. |
| Throughout | "Give Claude a way to verify its work" and quality improves two to three times. | `verify` is the definition of done. |

## 4. The two communities

**Mathematicians.** From the pages I could read:

- Welcoming: the Lean FRO and Mathlib Initiative have "full confidence" in the Riemann proof. Sutherland: "the chance that anything is fishy here is approximately zero."
- Uneasy: a CMU doctoral student in the Tartan (7 Dec): "there's beginning to be a distinction between trust and understanding." The same piece reports that mathematicians "often feel anxious about the rapid changes occurring in their field." Fortune's headline quotes "a very rapid and very unsettling change". Alpöge himself writes of "a loss of a principal guiding light".
- Specific grievances on record: priority disputes between labs, results from unreleased models nobody else can run, 722 papers in one day with three retractions, statements posted without proofs, and no account of who did what.
- Agreed by both: the human judgement sits in choosing the formal statement; a checked proof is not an understood one; independent small kernels are what make the check believable.

I could not read the Academy for the Mathematical Sciences report or the full text of the main survey (arXiv:2611.29811), so the critical side is thinner here than it is in reality.

**The public.** Search summaries of 2026 polls, not read in the original: Gallup/Bentley, "more harm than good" up from 31% to 39% in a year; Quinnipiac (March), 55% expect AI to do more harm than good in their daily lives; Reuters/Ipsos, 71% worried about permanent job loss; Pew (9 Dec) headlines that views "turned more negative in 2026". The wording differs between polls, so only the direction is safe to rely on.

## 5. AISP

AISP 5.1 (bar181/aisp-open-core) is a symbolic format for specifications passed between agents. By the user's direction its claims are taken as well founded. A document is a header line, then blocks Ω (invariants), Σ (types), Γ (rules), Λ (functions), optionally Χ (errors), then Ε (evidence). This project uses it for the success criteria and for briefs to other agents, and keeps writing for people in prose.

## Sources

- Gao, *Counterexamples to the Jacobian conjecture in dimensions greater than two*, arXiv:2608.00222v2
- Pegg, *Hadamard matrix of order 668*, Wolfram Community, 19 Sep 2026: https://www.wolframcloud.com/obj/8075b524-dc52-4376-8e28-3063a00cc825
- Sutherland, verification files for the Lean proof of RH: https://math.mit.edu/~drew/grh/ and https://math.mit.edu/~drew/shortgrh/
- Alpöge, *remark*: https://alpo.ge/remark.pdf
- Shorter proof: https://github.com/lsernau/grh-lean
- Lean FRO and Mathlib Initiative statement: https://leanprover-community.github.io/blog/posts/riemann-hypothesis/
- Wikipedia, *List of mathematical discoveries made with artificial intelligence* and *Levent Alpöge* (read 11 Dec 2026)
- heise online, *Riemann hypothesis: Anthropic mathematician says he found an AI-assisted proof*
- Scientific American, *The AI Riemann hypothesis proof is almost certainly true, independent mathematicians attest* (20 Nov 2026)
- The Tartan, *Alpöge proves the Riemann hypothesis using AI assistance* (7 Dec 2026)
- Kerr, *Who Found the Right Definition?* (Substack)
- Sienicki and Sienicki, arXiv:2608.14673; Fukui, arXiv:2611.38553
- WorkOS, *Key takeaways from Boris Cherny on building Claude Code* (2 Jun 2026)
- SKZL-AI/boris-cherny-claude-code-playbook, TIPS.md (unofficial)
- AISP: https://github.com/bar181/aisp-open-core
