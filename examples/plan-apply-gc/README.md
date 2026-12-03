# plan-apply-gc (TLA+)

**The promise:** an object whose `put` was acknowledged is never deleted by the
garbage collector.

**The setting:** a content-addressed store (the address is the hash of the
bytes) with a careful two-phase collector. `plan` lists the unreferenced
objects and takes a fingerprint of the store listing. `apply` deletes them only
if the fingerprint still matches; if anything changed in between, it answers
`MISMATCH` and the caller plans again. Compare-and-swap, done by the book.

**The bug:** storing bytes that are already stored is a dedup no-op. Nothing is
written, so the listing does not change, so the fingerprint still matches. A
`put` of an object that is already in the plan is acknowledged, and then
`apply` deletes it.

Each piece is correct in isolation. The bug lives in the order of four calls.

## 1. The model

[`spec/PlanApplyGc.tla`](spec/PlanApplyGc.tla): three variables (`stored`,
`refd`, `plan`) and four actions (`Put`, `Drop`, `Plan`, `Apply`). The switch
`Revoke` says whether a put revokes a pending plan that names its object.

| Config | `Revoke` | Expectation |
|---|---|---|
| `PlanApplyGc.cfg` | `TRUE` | passes: the fixed design |
| `PlanApplyGc_NoRevoke.cfg` | `FALSE` | counter-example: the code as first written |

## 2. The counter-example

```sh
cd spec
java -cp tla2tools.jar tlc2.TLC -config PlanApplyGc_NoRevoke.cfg PlanApplyGc.tla
```

```
Error: Invariant AckedNeverCollected is violated.
...
44 states generated, 22 distinct states found, 8 states left on queue.
```

Trace: `Put("a") → Drop("a") → Plan → Put("a") → Apply`. In the last state
`refd = {"a"}` and `stored = {}`.

## 3. The failing test

[`test_store.py`](test_store.py) makes the same five calls on the store.

```sh
IMPL=buggy python3 -m unittest test_store.py
```

```
FAIL: test_counterexample_trace (test_store.AckedNeverCollected.test_counterexample_trace)
AssertionError: None != b'report.pdf' : acknowledged object was collected

FAILED (failures=1)
```

## 4. The fix

`FixedStore.put` in [`store.py`](store.py) revokes a pending plan that names
the address being put. `apply` then answers `MISMATCH` and the caller plans
again. The test file also checks that garbage is still collected: a fix that
turns the collector off would pass the first test.

```sh
python3 -m unittest test_store.py
```

```
Ran 3 tests in 0.000s

OK
```

## 5. The model, re-checked

```sh
cd spec
java -cp tla2tools.jar tlc2.TLC -config PlanApplyGc.cfg PlanApplyGc.tla
```

```
Model checking completed. No error has been found.
67 states generated, 20 distinct states found, 0 states left on queue.
```

## 6. The gate

```sh
npx holy-trinity check
```

```
  ok    spec/PlanApplyGc.tla + PlanApplyGc.cfg  green
  ok    spec/PlanApplyGc.tla + PlanApplyGc_NoRevoke.cfg  cex:AckedNeverCollected
        ok    replay python3 -m unittest -q test_store.AckedNeverCollected.test_counterexample_trace  passes
        ok    replay IMPL=buggy python3 -m unittest -q test_store.AckedNeverCollected.test_counterexample_trace  fails, as declared

2 as expected, 0 failed, 0 skipped.
Every green row has a negative control: ok.
MODELS: headers: ok.
```

## Holes

| ID | Found by | Status | One line |
|---|---|---|---|
| H-01 | `PlanApplyGc_NoRevoke.cfg` (`AckedNeverCollected`); `test_store.py::test_counterexample_trace` | fixed | A dedup put between plan and apply is acknowledged, then deleted. |

## What the model does not cover

Two objects, one plan at a time, no crashes between the steps of `apply`, and
single-threaded calls (the interleaving is between *calls*, not inside them).
Crash safety of the deletion itself is a separate property and a separate
model; see [`wal-fsync-order`](../wal-fsync-order/) for that shape.
