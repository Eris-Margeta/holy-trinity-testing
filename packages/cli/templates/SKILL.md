---
name: holy-trinity-testing
description: Find bugs that tests rarely reach (interleavings, crashes mid-operation, retries, boundary rules) by modelling the risky part of a codebase in TLA+, proving its decision rules in Lean 4, and replaying executable Bend 2 models against the real code. Use when the user asks to verify, harden or formally check storage, database, queue, ledger, lease/lock, replication or two-phase code, or asks whether formal methods fit their repository. Assesses fit first and says so plainly when the code is not a good fit.
---

# Holy Trinity Testing

A working method for applying three tools to real code. It produces failing
tests and fixes in the project's own language; the models are the means.

| Tool | Question it answers | Limit |
|---|---|---|
| TLA+ (TLC) | In what orders can things happen, and does any order break the promise? | Bounded model of the design. The code can still differ. |
| Lean 4 | Is this decision rule right for all inputs? | No time, no concurrency. Proves the abstraction. |
| Bend 2 | Does the real program do what the model predicts on these exact scenarios? | Concrete scenarios, not universal theorems. Young tool: pin the version. |

Nothing here guarantees a result. What you find depends on what you model and
how faithfully. Say so when you report.

## Step 0: assess fit before doing anything

Read the code first. Run `npx holy-trinity-testing init --dry-run` if Node is
available: it prints a per-directory keyword scan. Treat it as a hint.

**Good fit**: a place where a crash, a retry, a second process or an ordering
decision can change what a caller was promised. Storage engines, write-ahead
logs, databases, caches with invalidation, queues, replication, leases and
locks, two-phase operations (plan/apply, reserve/commit), idempotent payment or
ledger flows, migrations that can be interrupted.

**Not a good fit**: UI, plain CRUD over a database that already provides the
guarantees, glue code, code that changes weekly, behaviour of third parties you
cannot model.

If nothing in the repository is a good fit, **say "this is not a good fit" and
stop.** Give the reason in two or three sentences and suggest what would serve
better (property-based tests, integration tests, fuzzing). Do not scaffold
models to look useful. A mixed repository is common: name the one or two areas
that fit and leave the rest alone.

## Step 1: pick one risky surface

One. The smallest unit where "acknowledged" could turn out false: commit,
create/upgrade, reader versus writer, delete/reclaim, retry handling. Write to
`trinity/PLAN.md` which surface, and what a caller is promised, in one sentence
in the product's own words ("an acknowledged put is never collected").

## Step 2: model it

- Name the code in the model header: file, function, commit. A model that does
  not say what it models will drift unnoticed.
- Model the smallest thing that can still break the promise. Two processes,
  two objects, three steps of time are usually enough.
- Environment assumptions are **config switches**, never silent: fsync can
  fail, a write can be torn, a directory entry is not durable until the
  directory is synced, clocks differ.
- Choose the tool by the question:
  - ordering, crashes, concurrency: TLA+;
  - a pure rule that must hold for every input (a guard, a bound, a selection
    rule, idempotency): Lean, core only, one file, `#print axioms` per theorem;
  - "what exactly does recovery return / report on this input": Bend 2 laws
    plus the same scenarios replayed on the real code.

## Step 3: check, with a control

Run a no-fault configuration first; it must be green or the model is wrong.
Then the fault configurations. Every green result needs a **negative control**:
a config, law or mutated input that makes the same check fail. A gate that
cannot fail proves nothing.

Suffix conventions for configs: `_Broken` (rule deliberately broken),
`_No<Fix>` / `_Unfixed` (pre-fix behaviour kept), `_Steady` (no faults),
`_Code` (switches exactly as the code ships).

## Step 4: counter-example, then reality

A counter-example is a question about the code, not yet a bug.

1. Reproduce it on the real code: a test, a hand-built crash image, a syscall
   trace. Models overstate; the real condition is often narrower.
2. If the model was wrong, fix the model and record why.
3. If the code is wrong, it is a **hole**. Give it an id (`H-01`).
4. **Never weaken a property to get green.** Either the code changes, or the
   assumption is written down and enforced (status `assumption`).

## Step 5: failing test first

Write the test in the project's own language and test framework. It replays
the counter-example trace step by step, with injected faults where needed. It
must fail before the fix. Commit it red, with the hole id in its name or
comment ("trinity H-01"). Show the user the failing output.

## Step 6: fix, re-check, gate

1. Fix the code. The test goes green.
2. Update the model to the fixed behaviour. Add a config that is green.
3. Keep the old config as a negative control: it must keep reporting the
   counter-example forever.
4. Update `trinity/expected.tsv` **in the same commit as the fix**:

   ```
   tla/Store.tla<TAB>tla/Store_Revoke.cfg<TAB>green
   tla/Store.tla<TAB>tla/Store_NoRevoke.cfg<TAB>cex:AckedNeverCollected
   ```

5. Record the hole in `trinity/HOLES.md`: index row plus entry (property,
   trace, reality check, test, fix, model). Keep index and entry in step.
6. Run `npx holy-trinity-testing check`. It fails when any row reports
   something other than expected, in either direction.

## Commands

```sh
npx holy-trinity-testing doctor              # which tools are installed, how to get them
npx holy-trinity-testing init                # assess fit, scaffold trinity/
npx holy-trinity-testing check               # run the gate (expected.tsv + HOLES.md)

# The tools directly:
java -cp tla2tools.jar tlc2.TLC -config Model.cfg Model.tla
lean Proof.lean
bend Model.bend
```

If a tool is not installed, use the ones that are. Each is useful alone. Do
not claim a check passed when its tool did not run: report it as skipped.

## What to tell the user at the end

- Which surface you modelled and the promise, in one sentence.
- What was checked, with what bounds, and what was **not** modelled.
- Each hole: trace, the failing test, the fix, or that it is still open.
- Checks that were skipped and why.
- No claim beyond that. A green model means "no counter-example within these
  bounds for this abstraction", not "the code is correct".

## Rules

1. Assess fit first. "Not a good fit" is a valid and useful answer.
2. One surface at a time; finish the loop before starting another.
3. Reproduce every counter-example on real code before calling it a bug.
4. Failing test first, committed red, pinned with the hole id.
5. Never weaken a property to go green.
6. Every green row has a negative control.
7. The model names the code it describes; when that code changes, re-check.
8. Keep models small. A model nobody can read protects nothing.
9. Do not commit, push or change CI unless the user asked for it.
