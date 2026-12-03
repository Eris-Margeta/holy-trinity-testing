# wal-replay (Bend 2)

**The promise:** after a crash, recovery returns a state the program actually
wrote: some prefix of the log, never a state with a gap.

**The bug:** recovery reads the log, meets a record that does not verify, skips
it and carries on, "to recover as much as possible". Whatever follows a damaged
record is then applied without the record before it. The result is a state no
run of the program ever produced.

## 1. The executable model

[`spec/WalReplay.bend`](spec/WalReplay.bend) is the replay rule written as
ordinary code, plus three `law`s. A law says that a concrete scenario
evaluates to a fixed value; the checker proves it by normalising both sides.

| Law | Says |
|---|---|
| `every_crash_prefix_consistent` | for a 5-record log, every crash prefix, with and without a torn record after it, replays to a prefix of the full state |
| `torn_middle_stops_replay` | `[1, 2, torn, 4]` replays to a state of length 2 |
| `gap_is_not_prefix` | negative control: `[10, 30]` is not a prefix of `[10, 20, 30]` |

```sh
cd spec
bend WalReplay.bend
```

```
ALL PROOFS CHECK
Use --verdict for mathematical validity.
```

(We use the default checking mode. The second line is Bend's own hint about a
stricter mode that needs a separate kernel; it is not used here.)

This is **Bend 2** from HigherOrderCO, version 2.0.40, not the older Bend 1
(`bend run`). Bend 2 is young; pin the version you use.

## 2. The broken model

[`spec/WalReplayBroken.bend`](spec/WalReplayBroken.bend) differs in one line:
on a torn record it calls `replay(t)` instead of returning `[]`.

```sh
bend WalReplayBroken.bend
```

```
SOME PROOFS FAIL
Error:
- expected : 3n
- observed : 2n
Location: torn_middle_stops_replay
```

Bend labels the two sides of the equality in the order it compares them, so
"expected 3n" is what the broken model computed and "2n" is what the law
states. What matters is which law failed, and that the file does not print
`ALL PROOFS CHECK`. The broken file stays in the gate as a negative control.

## 3. The prediction table

Laws are checked against the model. To tie the model to the real code, the same
scenarios live in [`scenarios.json`](scenarios.json) as a table of
`records → state`, and the test replays every row on the implementation. If
model and code ever disagree about one of these inputs, the test says which.

In this small example the table is kept by hand next to the laws. On a real
project, have the model print the table and diff it in CI, so the two cannot
drift apart (see [docs/workflow.md](../../docs/workflow.md)).

## 4. The failing test

```sh
IMPL=buggy python3 -m unittest test_replay.py
```

```
FAIL: test_prediction_table (test_replay.ReplayMatchesModel.test_prediction_table) (law='torn_middle_stops_replay', records=[1, 2, None, 4])
AssertionError: Lists differ: [1, 2, 4] != [1, 2]

FAILED (failures=1)
```

The buggy recovery returned `[1, 2, 4]`: a state that skips record 3.

## 5. The fix

`replay_fixed` in [`replay.py`](replay.py) stops at the first record that does
not verify.

```sh
python3 -m unittest test_replay.py
```

```
Ran 2 tests in 0.002s

OK
```

The second test goes further than the table: it cuts the log image at every
byte, not only at record boundaries.

## 6. The gate

```sh
npx holy-trinity-testing check
```

```
  ok    spec/WalReplay.bend  green
  ok    spec/WalReplayBroken.bend  cex:torn_middle_stops_replay

2 as expected, 0 not, 0 skipped.
```

## Holes

| ID | Found by | Status | One line |
|---|---|---|---|
| H-01 | `WalReplay.bend` (`torn_middle_stops_replay`); `test_replay.py::test_prediction_table` | fixed | Recovery skips a damaged record and applies what follows it. |

## What the model does not cover

The laws are concrete scenarios on one five-record log. They are not a theorem
about all logs; that would be a job for Lean. The model knows "ok" and "torn"
records, not bytes and checksums: the byte format is covered only by the test.
