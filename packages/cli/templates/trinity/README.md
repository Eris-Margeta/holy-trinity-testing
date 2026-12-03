# trinity/

Models and proofs for the parts of this repository where the order of events, a
crash, or a retry can change what a caller was promised. Scaffolded by
[holy-trinity-testing](https://github.com/Eris-Margeta/holy-trinity-testing).

| Path | What it is |
|---|---|
| `PLAN.md` | Which areas to model first, and why. Start here. |
| `HOLES.md` | The ledger: every gap a model found, its failing test, its fix. |
| `expected.tsv` | The gate: what every model and proof must report. |
| `tla/` | TLA+ models: protocols as state machines, every interleaving explored. |
| `lean/` | Lean 4 proofs: pure decision rules, proved for all inputs. |
| `bend/` | Bend 2 executable models: concrete scenarios replayed on real code. |

## Run

```sh
npx holy-trinity-testing doctor    # which tools are installed
npx holy-trinity-testing check     # run every row of expected.tsv
```

`check` fails when a row reports something other than what `expected.tsv`
says: a green model that finds a counter-example, and equally a negative
control that stops finding one.

## The loop

1. Pick one risky surface from `PLAN.md`.
2. Model it. Name the code (file, function, commit) in the model header.
3. State the property in the product's own words, then formalise it.
4. Check. A counter-example is a claim about your code, not yet a bug.
5. Reproduce it on the real code. If the model was wrong, fix the model.
6. If the code is wrong: write the failing test first, commit it red, give the
   hole an id in `HOLES.md`.
7. Fix the code. Update the model. Keep the broken config as a negative control.
8. Flip the `expected.tsv` row in the same commit as the fix.

The starter files (`tla/Starter.*`, `lean/Starter.lean`, `bend/Starter.bend`)
exist so the gate runs on day one. Replace them with models of your code.
