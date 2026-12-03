# Choosing what to model

Modelling costs real effort. The skill is in spending it on the few places
where it pays, and in saying "not here" about the rest.

## The one question

> Is there a point in this code where a crash, a retry, a second process or an
> ordering decision can change what a caller was already told?

If yes, that point is a candidate. If no, write ordinary tests.

## Where it fits

| Kind of code | The promise at risk | Usual first tool |
|---|---|---|
| Storage engines, write-ahead logs, journals | acknowledged means durable | TLA+ |
| Databases, transaction layers | committed is never partially visible | TLA+ |
| Caches with invalidation | a read after a write never returns the old value | TLA+, then Bend 2 |
| Queues, job runners | no message lost, none completed twice | TLA+ |
| Leases, locks, leader election | never two holders | TLA+ |
| Replication, consensus | acknowledged writes survive failover | TLA+ |
| Two-phase operations: plan/apply, reserve/commit, sagas | nothing acknowledged between the phases is undone | TLA+ |
| Idempotent payment and ledger flows | a retry never moves money twice; totals conserved | Lean, then TLA+ |
| Migrations and upgrades that can be interrupted | an interrupted upgrade can always be resumed | TLA+ |
| Recovery and repair reports | the report says what actually happened | Bend 2 |
| Guards, bounds, selection rules inside any of the above | right for every input | Lean |

## Where it does not fit

- **UI code.** The state space is the user; the cost of a bug is a refresh.
- **Plain CRUD** over a database that already gives you the guarantees.
- **Glue**: adapters, configuration, formatting.
- **Code that changes every week.** The model will be stale before it is
  finished.
- **Third-party behaviour you cannot model.** You can model your side of a
  payment provider's API and your assumptions about theirs; you cannot verify
  theirs.

A mixed system is the normal case. In a payments product, the ledger and the
idempotency layer are an excellent fit and the checkout page is none at all.
Name the part that fits and leave the rest alone.

## Ranking candidates

For each candidate, three rough scores:

1. **Cost of failure.** Silent data loss or a wrong acknowledgement ranks
   highest. A crash with a clear error ranks low: it announces itself.
2. **Reachability by tests.** If the failure needs a crash between two
   specific system calls, or two processes in a specific order, tests will not
   get there by luck. That is where a model checker earns its keep.
3. **Stability.** A protocol that has not changed in a year is a better target
   than one being redesigned.

Model the candidate that is high on all three. If nothing is, stop.

## Signals in the code

Things worth a second look when you read a codebase:

- `fsync`, `rename`, a journal, a checkpoint, "recovery";
- the same file or row touched by more than one process or thread;
- any "check, then act" sequence with something that can happen in between;
- a retry loop, an idempotency key, a dedup table, an outbox;
- a lease, a TTL, a heartbeat, any decision based on a local clock;
- an operation split into two calls (plan and apply, reserve and confirm);
- a cache or a counter that is updated separately from the thing it mirrors;
- a report, status or "repair needed" flag computed by different code than
  the code that does the work;
- a comment that says "this cannot happen".

`npx holy-trinity-testing init --dry-run` scans a repository for the textual
versions of these signals and ranks directories. It is a keyword scan: it
finds where to look, and it can be wrong in both directions. Use `--area` to
add what it missed.

## How small is small enough

Model the smallest version that can still break the promise:

- two processes, not N;
- two objects, not a collection;
- one file, one record;
- a clock that ticks three or four times.

Bugs in protocols are almost always visible at tiny sizes. If a small model is
green and you still have a concrete suspicion, turn that suspicion into a
switch or a larger constant, rather than enlarging everything.

## When to stop

Stop modelling a surface when:

- the steady and fault configurations say what you expect, each with a
  negative control;
- every counter-example has ended as a fixed hole, a recorded assumption, or a
  corrected model;
- the limits are written down (what the model does not cover).

Then leave it in CI and move on. A finished small model is worth more than an
ambitious one in progress.

## Saying no

"This is not a good fit" is a result. It saves the cost of models that would
have found nothing, and it keeps the method credible for the place where it
does fit. The CLI says it (`init` scaffolds nothing when the scan finds no
suitable code) and the agent skill is instructed to say it.
