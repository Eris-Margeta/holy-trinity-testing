# Case studies

Eleven holes from one project: a storage engine written in Zig, with a
crash-safe commit, concurrent readers and one writer, space reclamation and
streaming writes. It already had unit tests and crash tests when the modelling
started. The details are anonymised; the mechanics are exact.

All eleven are fixed. Eight were found by TLA+ models, three by Bend 2 laws.
Lean found none alone; it supplied supporting proofs for two.

We do not know how many of these the existing tests would eventually have
caught, and we do not claim a number. Several needed an interleaving or a
crash position that nobody would have thought to schedule.

| # | Found by | Property, in the product's words | Short description |
|---|---|---|---|
| 1 | TLA+ | Opening never needs manual repair | Interrupted creation can never be opened |
| 2 | TLA+ | A confirmed generation is never lost | A failed fsync later "confirmed" |
| 3 | TLA+ (+ Lean, Bend 2) | The checker agrees with recovery | A hidden atomic-write assumption |
| 4 | TLA+ | A reader never reports corruption on a healthy store | Reader caught between two files |
| 5 | TLA+ | A reader only sees values that stay | Value visible before its fsync |
| 6 | TLA+ | A reader is never left stale | Lost wake-up |
| 7, 8 | Bend 2 | Reports say what happened | Two reports that lied |
| 9 | Bend 2 | An acknowledged object reads back intact | Short write, then success |
| 10 | TLA+ (+ Lean) | An acknowledged put is never collected | Put between plan and apply |
| 11 | TLA+ | A deleted address is always reported deleted | Directory entry not synced before unlink |

## 1. An interrupted creation can never be opened

Creating a store writes a "format marker" and renames it into place. The model
cut the power during creation, before that rename was durable. What remained
was a directory that `open` rejected as corrupt, forever, and that the checking
tool called "unmarked". No data was lost; there was none yet. But the only way
forward was to delete the directory by hand.

The model first overstated the problem: it said any cut during creation was
fatal. Reproducing it on the real code showed the condition was narrower, a
lost rename after later steps had already persisted. The model was corrected.

**Test:** every possible cut during creation, plus the reproduced image, must
open. Acknowledged data beside a half-created store must still be reported as
corrupt (the fix must not hide real damage).
**Fix:** `open` resumes creation when only creation artefacts exist; the root
directory is synced before the store serves anything.

## 2. A failed fsync that was later "confirmed"

After a failed `fsync`, the kernel may mark the pages clean while keeping them
in the cache. The engine's reopen path "confirmed" the last generation by
calling `fsync` again. There was nothing dirty, the call succeeded, and the
engine now treated bytes that existed only in memory as durable.

**Fix:** confirmation re-reads the slot, checks its identity, rewrites it, and
syncs both the file and the directory.

This is a hole in the reasoning "fsync returned success, so it is on disk".
In the model, a failing fsync is a switch like any other fault; the trace
appeared once it was turned on.

## 3. A hidden assumption about atomic writes

A small metadata slot is written in one call. If that write tears, the checking
tool declared the store corrupt, although recovery could have repaired it from
the sibling slot. Checker and recovery disagreed.

Found by TLA+, corroborated by a Lean lemma and a Bend 2 law. The fix was not
logic. The code had been relying on the slot fitting in one atomically written
block, without saying so. It now documents the requirement and verifies it
when the store is opened.

An *assumption* hole, closed by turning the assumption into a checked
precondition.

## 4. A healthy store reported corrupt to a reader

A reader reads the base file. The writer folds the journal into the base. The
reader then reads the journal. It now holds a pair from two different
generations (g and g+1), which does not verify, and reports **corrupt** on a
perfectly healthy store.

**Fix:** when the generation moved between the two reads, retry the pair (a
bounded number of times). A pair that is torn at rest is still reported.

Three steps by two actors. A test would have to pause the reader between two
reads at exactly the moment of a fold.

## 5. A reader sees a value that is then rolled back

Severity high. A journal record becomes visible in the page cache as soon as
it is written, before its `fsync`. A reader that opens in that window serves
the value. If the writer then has to unwind the record, the reader has handed
out a value that, as far as the store is concerned, never existed.

**Fix:** the commit point became a single small notification record, published
only after the `fsync`. Readers replay up to it and no further.

## 6. A lost wake-up

After an acknowledged commit, a small write notifies readers. If that write
fails, the notification is lost and readers stay on the old state. A statistics
counter for exactly this existed, and printed a constant zero.

**Fix:** report the real counter; remember the owed notification and retry it.
A residual window remains by design, because the already acknowledged call
cannot be made to fail afterwards. It is kept in the suite as a `_Gap`
configuration that still shows its counter-example: accepted, and visible.

## 7 and 8. Reports that lied

Found by Bend 2 laws that compared the model of "what recovery did" with what
the code reported.

- The recovery report said **0 torn journal bytes** in a case where recovery
  would cut 74.
- A read-only handle said **"no recovery needed"** next to a garbage tail that
  a writer would have repaired.

No data was at risk. But operators act on reports, and these said the opposite
of the truth. **Fix:** the report uses the replay's real counts; the flag is
computed read-only by the same logic recovery uses.

The TLA+ models missed both: at their level of abstraction there were no byte
counts to get wrong.

## 9. A short write, acknowledged

A streaming write receives a chunk, and the operating system accepts only part
of it. The partial bytes stay in the temporary file, while the stream's size
and hash do not advance. Later chunks continue; `finish` renames a file that is
longer than it should be. The object's address is the hash of the accepted
bytes, so the write is acknowledged, and every later read fails its integrity
check.

**Test:** short write, continue, finish, read back.
**Fix:** truncate the temporary file to the accepted size before syncing and
renaming.

## 10. A put between plan and apply

Deletion is two-phase: *plan* lists what to delete, *apply* executes the plan
if a hash of it still matches. A content-addressed put of an object that is
already stored (and already in the plan) writes nothing: it is deduplicated.
The plan hash is unchanged, so `apply` proceeds and deletes the object whose
put was just acknowledged.

Found by TLA+; a Lean lemma about deduplication explains why the hash cannot
notice. **Fix:** a put (in all its forms) revokes any pending plan that names
its address; `apply` then reports a mismatch and the caller plans again.

The [`plan-apply-gc`](../examples/plan-apply-gc/) example is this bug at toy
size, runnable.

## 11. Directory entry not synced before unlink

`apply` created a ledger file recording the deletions, synced the file, removed
the objects, and only then synced the parent directory. Under POSIX rules a
power loss in between keeps the removals and loses the ledger's directory
entry: objects gone, no record that they were deleted on purpose. A system-call
trace confirmed the order.

A follow-up hole sat right behind it: an `apply` that created the ledger and
failed before the directory sync left an entry that was not durable, and the
next `apply` skipped the sync because the file "already existed".

**Fix:** sync the ledger and its directory before the first removal, on every
`apply` that removes anything.

The [`wal-fsync-order`](../examples/wal-fsync-order/) example shows the same
family of bug.

## The suite, in numbers

Measured on that project, on one machine. They describe that project and
nothing else.

| | |
|---|---|
| Holes found / fixed / open | 11 / 11 / 0 (one closed by an enforced precondition) |
| TLA+ suite | 5 modules, 34 configurations: 16 green, 18 kept as intended counter-examples |
| States explored | about 550,000 distinct in total; the largest configuration about 485,000 |
| Where counter-examples appeared | mostly within 6 to 500 states |
| TLC time for all 34 configurations | 62.5 s wall, two workers per run |
| Lean | 4 files, 49 theorems, no `sorry` |
| Bend 2 | 24 laws in 3 files plus 3 prediction tables; 4.3 s |
| Real-code tests pinned to holes | 14 |
| "Bugs ordinary tests would have missed" | not measured |

Two things stand out. More than half of the configurations exist to *fail*:
they are the negative controls. And the counter-examples were small. The bugs
were not hiding in huge state spaces. They were hiding in orders nobody had
written down.
