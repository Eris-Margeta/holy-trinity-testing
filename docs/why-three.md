# Why three tools

Each tool answers one question well and is blind to the other two. That is the
whole argument.

| | TLA+ (with TLC) | Lean 4 | Bend 2 |
|---|---|---|---|
| **Question** | In what orders can things happen, and does any order break the promise? | Is this rule right for every input? | Does the real program do what the model predicts on these exact inputs? |
| **You write** | A state machine: variables, actions, an invariant | Small pure functions and theorems about them | The mechanism as ordinary code, plus `law`s about concrete scenarios |
| **You get** | The shortest trace that breaks the invariant, or "none within these bounds" | A machine-checked proof, or a goal you cannot close | `ALL PROOFS CHECK`, or the law that failed; and a table of predictions to replay on the real code |
| **Strong at** | Interleavings, crashes at any step, retries, environment faults | Unbounded data: all amounts, all list lengths, all histories | Being close to the code: exact return values, counters, reports |
| **Blind to** | Byte formats, arithmetic detail, anything outside its bounds | Time, concurrency, crashes | Anything not written as a scenario |
| **Relation to your code** | Models the design. The code can differ. | Proves the abstraction. The code can differ. | Model and code are run on the same inputs and compared. |

## TLA+: what orders can happen

Most serious storage and distributed bugs are ordering bugs. Every step is
correct; the damage is done by a crash, a second process or a retry landing
between two of them. Tests schedule the orders someone thought of. A model
checker schedules all of them, within the bounds you set, and when one breaks
the property it prints the shortest such sequence.

You describe the protocol as a state machine with a handful of variables. The
faults are actions like any other: `Crash`, `FsyncFails`, `Tick`. TLC explores
every reachable state.

Its limits are real. The model is bounded: two clients, three time steps, two
objects. It says nothing about byte layouts or integer overflow. And it models
the *design*: the code can still do something else, which is why every
counter-example goes through a reality check and ends as a test.

## Lean: is the rule right for all inputs

Inside every protocol sit small pure decisions: which of two slots is newer,
whether a guard is tight enough, whether a replay is a no-op, what a cost bound
is. They look obvious and are frequently almost right.

A Lean theorem covers every input, with no bound. In our practice the proofs
are deliberately modest: one file per topic, core Lean only (no Mathlib, no
build system), each theorem naming the code function it abstracts, and
`#print axioms` on every theorem so a stray `sorry` cannot hide.

Lean has no notion of time or concurrency, and the proof is about the function
as written in Lean. In our record Lean did not find a hole alone. It explained
holes other tools found, and it made rules precise enough that a difference
between rule and code became visible when reading. That is a real job; just be
honest about which job it is.

## Bend 2: does the real program agree

TLA+ and Lean both live at a distance from the code. Bend 2 closes part of that
distance. It is a small language with dependent types in which the model of a
mechanism is ordinary, executable code, and a `law` states that a concrete
scenario evaluates to a fixed value. The checker proves the law by normalising
both sides.

Two things make it useful here:

1. **Laws about exact values.** "After this log with a torn record, recovery
   reports 74 torn bytes" is awkward in TLA+ and tedious in Lean. As a law it
   is one line.
2. **Prediction tables.** The model prints a table of `scenario → expected
   result`. A test in the project's own language replays every row on the real
   code. A script compares the model's table with the table embedded in the
   test, byte for byte, so the model and the test cannot drift apart silently.

In our use, Bend 2 found holes that the TLA+ models missed, all of the kind
"the report says something other than what happened".

Be clear about what it is. Laws are bounded, concrete scenarios, not universal
theorems. And Bend 2 is young: this project used version 2.0.40, built from
source and run on Bun; the syntax and tooling may change. Pin the version. We
treat the Bend gate as advisory: a checking aid beside real tests, not an
authority above them. It is **not** the older Bend 1 (the `bend run` language
on interaction nets); the two share a name and an author, little else.

## Why not just one

- Only TLA+: you find the interleavings, and miss rules that are wrong for
  inputs outside the model's small bounds, and reports that lie.
- Only Lean: you prove rules about a world with no crashes and no second
  process.
- Only Bend 2: you check the scenarios you thought of, which is what tests
  already do.

Together they cover order, generality and fidelity. In our record every hole
was found by one tool and then pinned by a test in the real language. The tools
find; the test holds.

## You do not need all three on day one

Start with the one that matches your risk:

- crashes, concurrency, retries → TLA+;
- a decision rule you are not sure of → Lean;
- recovery or reporting logic you want pinned against a model → Bend 2.

`npx holy-trinity-testing check --skip-missing` runs whatever is installed.
One tool applied carefully beats three applied for show.
