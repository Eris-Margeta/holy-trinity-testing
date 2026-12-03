## Holy Trinity Testing

This repository uses [holy-trinity-testing](https://github.com/Eris-Margeta/holy-trinity-testing):
models and proofs in `trinity/` for code where a crash, a retry, a second
process or an ordering decision can change what a caller was promised.

When you change code that a model in `trinity/` names in its header, or you
are asked to verify or harden such code:

1. **Assess fit first.** The method is for storage, logs, queues, leases,
   ledgers, replication, two-phase operations. For UI, plain CRUD and glue,
   say "not a good fit" and use ordinary tests.
2. Read `trinity/PLAN.md` (what to model, why) and `trinity/HOLES.md` (what
   was found so far).
3. Work one surface at a time: model, check, reproduce any counter-example on
   the real code, **failing test first**, fix, re-check.
4. Never weaken a property to make a model green.
5. Every green row in `trinity/expected.tsv` needs a negative control; flip
   rows in the same commit as the fix.
6. Run `npx holy-trinity-testing check` before you report. Report skipped
   checks as skipped. A green model means "no counter-example within these
   bounds", nothing more.

Tools: TLA+ for orderings and crashes, Lean 4 for rules that must hold for all
inputs, Bend 2 for executable models replayed on the real code. Check what is
installed with `npx holy-trinity-testing doctor`.
