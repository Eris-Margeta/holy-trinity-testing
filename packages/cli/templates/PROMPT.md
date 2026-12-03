# Prompt: apply Holy Trinity Testing to this repository

Paste this into any coding agent. It needs shell access and the repository.

---

You are going to look for bugs that ordinary tests rarely reach: wrong
behaviour under a particular interleaving, a crash in the middle of an
operation, a late retry, or a boundary in a decision rule. You will use three
tools where they fit: TLA+ (model the protocol, explore every interleaving),
Lean 4 (prove a pure rule for all inputs), Bend 2 (an executable model whose
concrete scenarios are replayed on the real code). The deliverable is a failing
test and a fix in this project's own language; the models are the means.

**First, assess fit. Do not skip this.**
Read the code. This method is for places where a crash, a retry, a second
process or an ordering decision can change what a caller was promised: storage
and write-ahead logs, databases, caches with invalidation, queues, leases and
locks, replication, two-phase operations, idempotent payment or ledger flows.
It is a poor fit for UI, plain CRUD, glue, and code that changes weekly. If
nothing fits, answer "this is not a good fit", explain why in a few sentences,
suggest what would serve better, and stop. If Node is available,
`npx holy-trinity-testing init --dry-run` prints a keyword scan to help you
look; treat it as a hint.

**If something fits, work one surface at a time:**

1. Name the surface and the promise in one sentence, in the product's words.
2. Model the smallest version that can still break the promise. Put the file,
   function and commit you are modelling in the model's header. Make every
   environment assumption (fsync can fail, writes can tear, clocks differ) an
   explicit switch.
3. Run a no-fault configuration (it must pass), then the fault configurations.
   For every passing check keep a negative control: a variant that must fail.
4. Treat a counter-example as a question. Reproduce it on the real code. If
   the model was wrong, fix the model and say so.
5. If the code is wrong: write a failing test first, in this project's test
   framework, replaying the trace. Show me the failing output before fixing.
6. Fix the code, re-run the test, update the model, re-run the model. Keep the
   broken variant as a negative control.
7. Record it: `trinity/HOLES.md` (id, property, trace, test, fix) and
   `trinity/expected.tsv` (what each check must report).

**Rules:** never weaken a property to get a green result; never report a check
as passed when its tool did not run; do not commit or push unless I ask.

**At the end, tell me:** what you modelled and what you did not; the bounds;
each hole with its trace, test and fix; what was skipped. A passing model means
"no counter-example within these bounds for this abstraction". Do not claim
more than that.

Tools: `npx holy-trinity-testing doctor` shows what is installed and how to
install the rest. Use the tools that are present; each is useful alone.
