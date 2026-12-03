# lease-fencing (TLA+)

**The promise:** only the current lease holder changes the resource. A write
from an older lease never lands after a write from a newer one.

**The bug:** each client decides "do I still hold the lease?" by looking at its
own clock. A client whose clock runs behind keeps believing it holds the lease
after the server expired it and granted it to someone else. The resource trusts
whoever shows up.

A unit test never finds this: in a test all the clocks agree.

## 1. The model

[`spec/LeaseFencing.tla`](spec/LeaseFencing.tla): a lock server that grants on
true time and numbers every grant (a token), two clients, one of which is `Skew`
ticks behind, and a resource that optionally rejects tokens older than the
newest it has seen (fencing).

| Config | Skew | Fencing | Expectation |
|---|---|---|---|
| `LeaseFencing.cfg` | 2 | on | passes: the fixed design |
| `LeaseFencing_NoSkew.cfg` | 0 | off | passes: shows that skew is what breaks it |
| `LeaseFencing_Broken.cfg` | 2 | off | counter-example |

The middle config matters. It is the difference between "the model found a
bug" and "we understand which assumption the code was silently relying on".

## 2. The counter-example

```sh
cd spec
java -cp tla2tools.jar tlc2.TLC -config LeaseFencing_Broken.cfg LeaseFencing.tla
```

```
Error: Invariant NoStaleWrite is violated.
...
173 states generated, 127 distinct states found, 57 states left on queue.
```

Trace: `Grant(1) → Tick → Tick → Grant(2) → Write(2) → Write(1)`. After two
ticks the lease has expired on the server and client 2 gets it. Client 1's
clock is two ticks behind, so by its own reckoning the lease is still valid.

## 3. The failing test

[`test_lease.py`](test_lease.py) replays the six steps with a clock the test
advances by hand.

```sh
IMPL=buggy python3 -m unittest test_lease.py
```

```
FAIL: test_counterexample_trace (test_lease.NoStaleWrite.test_counterexample_trace)
AssertionError: True is not false : stale write accepted

FAILED (failures=1)
```

## 4. The fix

`FencedResource` in [`lease.py`](lease.py) rejects a write whose token is older
than the newest token it has accepted. The clients and the server are unchanged:
you cannot fix a clock problem by asking the clock.

```sh
python3 -m unittest test_lease.py
```

```
Ran 2 tests in 0.000s

OK
```

## 5. The model, re-checked

```sh
cd spec
java -cp tla2tools.jar tlc2.TLC -config LeaseFencing.cfg LeaseFencing.tla
java -cp tla2tools.jar tlc2.TLC -config LeaseFencing_NoSkew.cfg LeaseFencing.tla
```

```
Model checking completed. No error has been found.
713 states generated, 358 distinct states found, 0 states left on queue.

Model checking completed. No error has been found.
632 states generated, 358 distinct states found, 0 states left on queue.
```

## 6. The gate

```sh
npx holy-trinity check
```

```
  ok    spec/LeaseFencing.tla + LeaseFencing.cfg  green
  ok    spec/LeaseFencing.tla + LeaseFencing_NoSkew.cfg  green
  ok    spec/LeaseFencing.tla + LeaseFencing_Broken.cfg  cex:NoStaleWrite
        ok    replay python3 -m unittest -q test_lease.NoStaleWrite.test_counterexample_trace  passes
        ok    replay IMPL=buggy python3 -m unittest -q test_lease.NoStaleWrite.test_counterexample_trace  fails, as declared

3 as expected, 0 failed, 0 skipped.
Every green row has a negative control: ok.
MODELS: headers: ok.
```

## Holes

| ID | Found by | Status | One line |
|---|---|---|---|
| H-01 | `LeaseFencing_Broken.cfg` (`NoStaleWrite`); `test_lease.py::test_counterexample_trace` | fixed | A client with a slow clock overwrites the new holder's data. |

## What the model does not cover

Time is bounded (`MaxNow = 5`), there are two clients, only one clock is slow,
and messages are instantaneous. Network delay between "check the lease" and
"the write arrives" produces the same bug without any skew; fencing fixes that
too, and it would be the next switch to add.
