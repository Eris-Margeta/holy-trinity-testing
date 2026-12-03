# Writing the failing test

The model finds the trace. The test is what stays. A counter-example that
never becomes a test is an anecdote; one that does is a regression gate in the
language your team already reads.

## What the test must do

1. **Replay the trace, step by step.** Each action in the counter-example
   becomes one call on the real code, in the same order. Write the action name
   beside each line.
2. **Fail before the fix.** Run it, see it fail for the reason the model gave,
   and commit it red. A test that was never seen failing has not been tested.
3. **Assert the property, not the mechanism.** "The acknowledged record is
   readable after recovery", not "fsync was called twice".
4. **Carry the hole id.** In the name or the first comment: `trinity H-05`.

```python
def test_counterexample_trace(self):
    """trinity H-01: Put(a), Drop(a), Plan, Put(a), Apply."""
    store = Store()
    addr = store.put(b"report.pdf")       # Put(a)
    store.drop(addr)                      # Drop(a)
    plan = store.plan()                   # Plan
    store.put(b"report.pdf")              # Put(a): dedup no-op, acknowledged
    store.apply(plan)                     # Apply
    self.assertEqual(store.get(addr), b"report.pdf")
```

## Making the trace reproducible

A model's actions are atomic and its scheduler is obedient. Real code needs
help to stand still at the right moment.

**Crashes.** You need a seam at the I/O boundary: a wrapper or interface around
file operations that can stop after the Nth operation and discard everything
that was not made durable. Then loop over every N. Thirty lines are enough to
start with ([`simdisk.py`](../examples/wal-fsync-order/simdisk.py) is a
complete example). When you need the real filesystem, build the crash image by
hand: create the exact files the trace leaves behind, then open the store.

**Faults.** Inject them at the same seam: "the next fsync fails", "the next
write is short", "no space left". The model's fault switch and the test's
injection point should be recognisably the same thing.

**Interleavings.** Do not use sleeps. Split the operation at the point where
the trace interleaves and call the halves from the test in the trace's order,
or use hooks or barriers the test controls. If the code cannot be driven that
way, adding the seam is usually a design improvement in its own right.

**Time.** Pass the clock in. A test that advances a fake clock replays `Tick`
exactly; a test that sleeps does not.

## Beyond the single trace

Once the seam exists, cheap generalisations are worth more than the one trace:

- **Every crash point:** loop the crash position over all operations and
  assert the property after each. The model's trace is one of them.
- **Every byte:** for formats, cut or corrupt the image at every offset.
- **The prediction table:** for an executable model, replay every row the
  model prints (see [workflow.md](workflow.md)).

The trace test documents the hole. The sweep protects the neighbourhood.

## Test the fix from both sides

A fix can pass the counter-example test by disabling the feature. Add the
positive case next to it: garbage is still collected, the fast path is still
taken, the retry is still accepted once.

## When the trace does not reproduce

This happens, and it is information.

- **The model allows a step the code cannot take.** Fix the model, note why.
- **The real condition is narrower.** The model said "any crash during
  creation"; reality said "only when one particular rename is lost after later
  steps persisted". Fix the narrow thing, and make the model say the narrow
  thing.
- **The environment does not behave as modelled.** Confirm with a system-call
  trace or the documentation of the filesystem or database, then correct the
  switch.

Either the code or the model changes. "Could not reproduce" with nothing
changed is not an outcome.

## Commit sequence

```
test: trinity H-05 reader sees a value that is then rolled back (red)
fix:  publish the commit point after fsync; H-05 green; gate updated
```

Two commits: the first contains only the failing test; the second contains the
fix, the model update, the `expected.tsv` change and the `HOLES.md` entry. If
your CI forbids red commits on the main branch, keep the pair on a branch or
mark the test as an expected failure in the first commit and remove the marker
in the second.
