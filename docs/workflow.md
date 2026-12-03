# The workflow

One loop, repeated per risky surface. Every step produces something you can
commit.

```mermaid
flowchart LR
    A[Pick a risky surface] --> B[Model it]
    B --> C[State the property]
    C --> D{Check}
    D -- counter-example --> E[Reproduce on real code]
    E -- model was wrong --> B
    E -- code is wrong --> F[Failing test, committed red]
    F --> G[Fix the code]
    G --> H[Update model, re-check]
    H --> I[Gate: expected.tsv + negative control]
    D -- no counter-example --> I
    I --> A
```

## 1. Pick a risky surface

Look for the places where a crash, a retry, a second process or an ordering
decision can change what was acknowledged: commit, create and upgrade, reader
versus writer, delete and reclaim, status reports. One surface at a time. See
[choosing-what-to-model.md](choosing-what-to-model.md).

## 2. Model it

Put the code's identity in the header of the model: file, function, commit.

```
(* MODELS: src/store/commit.zig: commit(), confirm()  at 4f2a9c1 *)
```

`check` holds you to it: when `src/store/commit.zig` changes after `4f2a9c1`,
the gate fails until someone re-reads the model against the new code and
moves the header to the new commit.

Environment assumptions are **config switches**, never silent: `FsyncCanFail`,
`WritesCanTear`, `DirEntryNeedsSync`, `Skew`. A model with the assumption baked
in cannot tell you what happens when it is false.

Keep it small. Two processes, two objects and a few steps find most ordering
bugs. In our suite most counter-examples appeared within 6 to 500 states.

## 3. State the property

First in the product's own words, as a sentence a user would recognise:

- "An acknowledged put is never collected."
- "A read handle never reports corruption on a healthy store."
- "Opening a store never needs manual repair."

Then formalise it, and give it the same name everywhere (`AckedNeverCollected`
in the model, in `expected.tsv`, in `HOLES.md`, in the test). If you cannot
write the sentence, you are not ready to model.

## 4. Check

Run a no-fault configuration first (`_Steady`). It must be green; if it is
not, the model is wrong, not the code. Then turn the fault switches on.

```sh
java -cp tla2tools.jar tlc2.TLC -config Commit_Steady.cfg Commit.tla
java -cp tla2tools.jar tlc2.TLC -config Commit_FsyncFails.cfg Commit.tla
lean Rules.lean
bend Replay.bend
```

## 5. Counter-example → reality check

A counter-example is a claim about your code. Verify it before believing it:
a test, a hand-built crash image, `strace` to confirm the order of system
calls.

- **The model was wrong** (it allowed a step the code cannot take): fix the
  model and write down why. Models overstate. In one of our cases the model
  said any interrupted creation was fatal; the real condition was one specific
  lost rename.
- **The code is wrong:** it is a hole. Give it an id and open an entry in
  [`HOLES.md`](holes-ledger.md).
- **It holds only under an assumption** (for example "a small write is atomic
  on this device"): record it with status `assumption`, then either enforce the
  assumption in code or document it as a requirement.

Never weaken the property to make the model green.

## 6. Failing test first

In the project's own language and test framework, replay the trace step by
step, with injected faults where the trace needs them. Run it, watch it fail,
commit it red with the hole id in its name. Details in
[writing-the-failing-test.md](writing-the-failing-test.md).

## 7. Fix, and update the model

Fix the code; the test goes green. Then bring the model up to date with the
fixed behaviour, usually as a new switch:

- a new config with the fix on (`_Revoke`, `_SyncLedger`) is **green**;
- the old config stays, unchanged, as a **negative control**. It must keep
  finding the counter-example for as long as the repository lives.

## 8. Gate

`expected.tsv` lists what every check must report:

```
Store.tla	Store_Revoke.cfg	green
Store.tla	Store_NoRevoke.cfg	cex:AckedNeverCollected
Rules.lean	-	green
Replay.bend	-	green
```

The row flips from `cex:` to `green` (and the control row is added) **in the
same commit as the fix**. CI runs `npx holy-trinity check`; any
mismatch fails, in either direction. See [ci.md](ci.md).

## 9. Negative controls

Every green row needs something that proves the gate can fail: a broken
config, a law that must be false, a mutated input vector. `check` enforces it:
a green row without a `cex:` row for the same model fails the gate
(`--pairs warn` to relax it while you build one). Naming conventions
that have served us:

| Suffix | Meaning |
|---|---|
| `_Steady` | no faults; must be green |
| `_Code` | switches exactly as the code ships |
| `_Broken…` | a rule deliberately broken |
| `_No<Fix>`, `_Unfixed` | behaviour before a fix, kept on purpose |
| `_Gap` | a residual window accepted by design, kept visible |

## Bridging the model to the code: prediction tables

For executable models (Bend 2), go one step further than laws:

1. The model prints a table of `scenario → predicted result` (JSON).
2. A test in the real language embeds that table and replays every row on the
   real code, with fault injection where needed.
3. The gate compares the model's output with the table byte for byte and
   fails CI on any difference: a `table:<file>` row in `expected.tsv`
   (`npx holy-trinity check --write-tables` writes the file from the model).

The model cannot change without the test noticing, and the test cannot be
edited without the model noticing. The [`wal-replay`](../examples/wal-replay/)
example shows the table and the replaying test in miniature.

## One entry point

Wrap the whole thing in a single command (`make trinity`, `just trinity`, an
npm script): the three gates, then the real-code tests that carry hole ids.
If it takes more than one command, it will not be run.
