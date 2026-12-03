# Glossary

Plain definitions, in the sense this project uses the words.

**Abstraction.** A simplified description of code that keeps what matters for
one property and drops the rest. Models and proofs are about the abstraction;
tests tie it back to the code.

**Acknowledged.** The caller was told the operation succeeded. Most properties
here are about what an acknowledgement promises.

**Action.** One atomic step in a TLA+ model: `Write`, `Crash`, `Grant(c)`.

**Assumption (hole status).** A property that holds only if the environment
behaves in a stated way (for example: a small write is atomic). Recorded in
the ledger until it is enforced or documented as a requirement.

**Bend 2.** A language from HigherOrderCO with dependent types and proof
terms, used here for executable models and `law`s. Not the same as Bend 1
(the `bend run` language). Young; pin the version.

**Bounded.** Checked only up to stated sizes: two clients, five ticks. A
bounded result says nothing about larger sizes, though protocol bugs usually
show at small ones.

**Config (`.cfg`).** A TLC configuration file: which specification, which
invariants, which values for the constants. One model usually has several.

**Counter-example (cex).** A concrete sequence of steps that breaks a
property. TLC prints the shortest one it finds.

**Crash point.** A place between two operations where the process may stop
and lose everything that was not durable.

**Dedup.** Recognising that a request or an object was seen before and not
applying or storing it again.

**Directory entry.** The name that points to a file. On POSIX systems it
becomes durable when the parent directory is synced, separately from the
file's content.

**Durable.** Survives power loss. Not the same as "written": written data may
sit in the page cache.

**`expected.tsv`.** The gate file. One row per check with the result it must
report: `green` or `cex:<Name>`.

**Failing test first.** Writing and committing the test that reproduces a
hole before fixing the code, so the test is known to be able to fail.

**Fencing token.** A number that grows with every lease grant; the protected
resource rejects requests carrying an older number.

**fsync.** The system call that asks the operating system to make a file's
content durable. It can fail, and it does not cover the directory entry.

**Gate.** A check in CI that fails when a model or proof reports something
other than what `expected.tsv` says.

**Green.** No error within the model's bounds. Not "proved correct".

**Hole.** A gap between what the code promises and what it does, found by a
model or proof and confirmed on the real code.

**`HOLES.md`.** The ledger of all holes: id, how found, status, test, fix.

**Idempotent.** Doing it twice has the same effect as doing it once.

**Interleaving.** One particular order in which the steps of concurrent
actors happen. Two actors with five steps each have 252 of them.

**Invariant.** A statement that must be true in every reachable state.

**Law (Bend 2).** A statement that a concrete expression evaluates to a given
value; checked by normalising both sides.

**Lean 4.** A proof assistant and programming language. Used here, without
libraries, to prove small rules for all inputs.

**Model.** A description of a protocol as a state machine, small enough to
explore exhaustively.

**Model checker.** A program that explores every reachable state of a model
and checks the invariants in each. TLC is the one for TLA+.

**Negative control.** A deliberately broken variant that must make the check
fail. It proves the check is able to fail.

**Normalisation.** Evaluating an expression until it cannot be reduced
further. How Bend 2 checks a law.

**Page cache.** Memory where the operating system keeps written data before
it reaches the disk. Lost on power failure.

**Prediction table.** A list of `scenario → expected result` printed by an
executable model and replayed on the real code by a test.

**Property.** What must always hold, first as a sentence in the product's
words, then as a formula.

**Reality check.** Reproducing a counter-example on the real code before
calling it a bug.

**`sorry`.** Lean's placeholder for a missing proof. A theorem that depends
on `sorryAx` is not proved; the gate rejects it.

**State space.** All states a model can reach. Its size is what bounds cost.

**Steady configuration.** A model run with all faults switched off. It must
be green; otherwise the model itself is wrong.

**Switch.** A constant in the model that turns an environment assumption or a
fix on or off.

**TLA+.** A language for describing systems as state machines, by Leslie
Lamport.

**TLC.** The model checker for TLA+; ships in `tla2tools.jar`.

**Torn write.** A write that was only partly on disk when power was lost.

**Trace.** The sequence of states in a counter-example.

**Write-ahead log (WAL).** A file to which changes are appended and made
durable before they are applied elsewhere, so they can be replayed after a
crash.
