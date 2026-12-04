<p align="center">
  <img src="assets/hero.svg" alt="Holy Trinity Testing: TLA+, Lean and Bend2 for the bugs your tests rarely reach" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Eris-Margeta/holy-trinity-testing/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/Eris-Margeta/holy-trinity-testing?style=social"></a>
  <a href="https://www.npmjs.com/package/holy-trinity"><img alt="npm version" src="https://img.shields.io/npm/v/holy-trinity"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/Eris-Margeta/holy-trinity-testing"></a>
  <a href="https://github.com/Eris-Margeta/holy-trinity-testing/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Eris-Margeta/holy-trinity-testing/actions/workflows/ci.yml/badge.svg"></a>
</p>

<p align="center">
  <strong>Whitepaper:</strong> <a href="paper/holy-trinity-whitepaper.pdf"><strong>Serving, deploying, and testing enterprise code in the generative AI era</strong> (PDF, 8 pages, v2)</a>
</p>

# Holy Trinity Testing

**Your tests check the orders you thought of. The bugs live in the ones you didn't.**

Holy Trinity Testing is a working method for applying three formal tools,
**TLA+**, **Lean 4** and **Bend 2**, to ordinary backend code: storage engines,
databases, queues, ledgers, anything where "acknowledged" has to mean
something. A model finds the sequence of events that breaks a promise. You
turn that sequence into a failing test in your own language, fix the code, and
keep both the model and the test as a regression gate.

This repository is three things:

- a **knowledge base**: the workflow, our practices, and what went wrong for us;
- **five runnable examples**, each from specification to failing test to fix;
- a small **CLI and an AI-agent skill** that assess whether a repository is a
  good fit and set the method up where it is.

```sh
npx holy-trinity init
```

We make no promises about what you will find. Results depend on what you
model and how faithfully. What follows is how we do it.

## The problem

Some bugs do not live in any line of code. They live in the order in which
correct lines run.

- **Interleavings.** Two processes each do the right thing. One particular
  ordering of their steps, out of thousands, corrupts the result.
- **Crashes.** The power goes out between step 3 and step 4. Each step is
  correct. The state on disk in between was never meant to be seen.
- **Boundaries.** A rule is right for every input anyone tried, and wrong for
  the retry that arrives after the cache has rolled over.

Tests execute the schedules their authors imagined. Fuzzers and stress tests
sample more of them, at random, and when they do hit something the failure is
hard to reproduce and harder to explain. The space of orderings grows faster
than any sampling can cover: two actors with five steps each already have 252
interleavings, before a single crash or retry is added.

These are also the expensive bugs. They surface in production, months later,
as data that is quietly wrong.

## The trinity

**TLA+** models the protocol. You describe the system as a small state
machine: a few variables, the actions that change them, and the faults (a
crash, a failed fsync, a slow clock) as actions like any other. The TLC model
checker then explores every reachable ordering within the bounds you set and,
if any of them breaks your invariant, prints the shortest one. It answers:
*what orders can happen?*

**Lean 4** proves the rules. Inside every protocol are small pure decisions: a
guard, a bound, "a replay changes nothing". Lean proves them for all inputs,
with no bound on sizes. We keep it plain: one file, core Lean, each theorem
naming the function it describes. It answers: *is this rule right for every
input?* In our experience it rarely finds a bug alone; it explains the ones
the others find, and makes rules exact enough that a mismatch with the code
becomes visible.

**Bend 2** connects the model to the program. In Bend 2 a model is ordinary
executable code, and a `law` states that a concrete scenario evaluates to a
fixed value. The model also prints a table of predictions, and a test replays
that table on the real code. It answers: *does the real program do what the
model says, on these exact inputs?* Bend 2 is a young language; we pin its
version and treat its gate as advisory, a checking aid beside real tests.
(This is HigherOrderCO's Bend 2, not the earlier Bend.)

Each is blind where another sees. TLA+ has no byte counts; Lean has no time;
Bend 2 checks only the scenarios you write. More in
[docs/why-three.md](docs/why-three.md).

## The loop

```mermaid
flowchart LR
    M["Model the<br/>risky surface"] --> C{"Check"}
    C -- "counter-example" --> R["Reproduce on<br/>real code"]
    R -- "model was wrong" --> M
    R -- "code is wrong" --> T["Failing test<br/>committed red"]
    T --> F["Fix the code"]
    F --> U["Update model,<br/>re-check"]
    U --> G["Regression gate<br/>+ negative control"]
    C -- "none found" --> G
```

1. **Model** one risky surface, naming the code it describes.
2. **Check.** A counter-example is a question about the code, not yet a bug.
3. **Reproduce** it on the real code. Models overstate; reality is often narrower.
4. **Failing test first**, in your project's language, committed red.
5. **Fix** the code.
6. **Re-check** the model with the fix; keep the broken variant as a
   *negative control* that must fail forever.
7. **Gate** it in CI: one file says what every check must report.

The deliverable is always a test and a fix in your own codebase. The models
are how you find out which test to write. Full walkthrough:
[docs/workflow.md](docs/workflow.md).

## A real story

The method comes from work on one storage engine that already had unit tests
and crash tests. Modelling it turned up eleven holes; all are fixed. Three of
them, in plain words:

**The delete that ate a fresh write.** Deletion was two-phase and careful:
*plan* what to remove, then *apply* only if a hash of the plan still matched.
But storing an object that is already stored writes nothing, so the hash did
not change. A put that landed between plan and apply was acknowledged, and
then deleted. TLA+ found the five-step sequence. Every piece was correct on
its own.

**The fsync that failed, then "succeeded".** After a failed `fsync`, the
kernel can mark pages clean while they exist only in memory. On reopen the
engine confirmed its last write by calling `fsync` again; with nothing dirty
left, the call returned success, and bytes that had never reached the disk
were treated as durable.

**The report that lied.** After recovery, a status report said "0 torn bytes"
in a case where recovery would cut 74. No data was at risk, but operators act
on reports. The TLA+ model could not see it (it has no byte counts). A Bend 2
law comparing "what recovery did" with "what the report says" caught it.

We do not know how many of these ordinary testing would eventually have
caught, and we do not claim a number. The full list, with the numbers we did
measure, is in [docs/case-studies.md](docs/case-studies.md).

## Quick start

You need Node 18 or newer, or Bun 1.1 or newer (`bunx holy-trinity init`;
see [Install: npm or bun](packages/cli/README.md#install-npm-or-bun)). The formal tools are installed separately, and
`doctor` tells you how.

```sh
# 1. Is this repository a good fit? Where? Then scaffold trinity/.
npx holy-trinity init

# 2. Which tools are installed (Java + TLC, Lean, Bend 2)? How do I get the rest?
npx holy-trinity doctor

# 3. Brief your coding agent: a tailored skill, an AGENTS.md section, a prompt.
npx holy-trinity agent

# 4. Run the gate: every model must report exactly what expected.tsv says.
npx holy-trinity check
```

`init` reads your repository, scores each directory for the kind of code this
method is for, and prints its reasons (illustrative output):

```
Fit: GOOD FIT in the areas below.

  STRONG     74  src/storage
                 - durability and crash recovery: 14 hits (checkpoint, fsync, journal, wal) in commit.rs, wal.rs
                 - shared state under concurrency: 3 hits (atomic, mutex) in wal.rs
  POSSIBLE   41  src/billing
                 - retries and idempotency: 4 hits (idempotent, retry) in charge.rs
```

It then scaffolds a `trinity/` directory: a `PLAN.md` listing those areas, a
`HOLES.md` ledger, an `expected.tsv` gate, starter specifications that check
out of the box, and a CI workflow. If it finds nothing suitable it says
**not a good fit** and writes nothing.

Every command accepts `--dry-run`. Nothing is overwritten without `--force`.
`trinity` is the installed command (`npm i -g holy-trinity`). Details: [packages/cli](packages/cli/README.md).

`check` is strict by design. It fails when a model reports anything other than
its row says (TLC's exit code must agree with its output, and `cex:<Name>`
must be the property TLC names), when a green row has no negative control,
when a model's `MODELS:` header names a commit older than the last change to
the code it models, when a prediction table differs from what the model
prints, and when a replay test listed beside a counter-example does not pass
(or, for the unfixed code, does not fail). A row whose tool is missing is
reported as skipped with `--skip-missing`, and a skip never fails the gate.

**Package name.** The npm package is `holy-trinity` (`npx holy-trinity`,
installed command `trinity`). The whitepaper's 0.1.0 text uses the earlier
working name `holy-trinity-testing`; that is now only the name of this
repository.

Prefer to read first? Start with the
[`wal-fsync-order`](examples/wal-fsync-order/) example: one small TLA+ model,
one counter-example, one failing test, one line of fix.

## Examples

Five self-contained examples, each with the specification, a deliberately
buggy implementation, the failing test, the fix, and exact commands with
expected output. All of them run; CI re-runs them on every change (the Bend 2
rows only where Bend 2 is installed).

| Example | Tool | The bug |
|---|---|---|
| [`wal-fsync-order`](examples/wal-fsync-order/) | TLA+ | The file is fsynced; its directory entry is not. |
| [`lease-fencing`](examples/lease-fencing/) | TLA+ | A client with a slow clock writes after its lease expired. |
| [`plan-apply-gc`](examples/plan-apply-gc/) | TLA+ | A dedup put slips between "plan" and "apply" of a delete. |
| [`bank-transfer`](examples/bank-transfer/) | Lean 4 | A late retry is applied twice after its id was evicted. |
| [`wal-replay`](examples/wal-replay/) | Bend 2 | Recovery skips a torn record and keeps going. |

## For AI coding agents

The method is a good match for agents: the steps are explicit, the tools give
unambiguous answers, and a counter-example either reproduces or it does not.
The [`skill/`](skill/) directory contains:

- [`SKILL.md`](skill/SKILL.md): a Claude Code skill;
- [`AGENTS-section.md`](skill/AGENTS-section.md): a section for `AGENTS.md`;
- [`PROMPT.md`](skill/PROMPT.md): a prompt for any other agent.

`npx holy-trinity agent` writes all three into your repository, with a
section describing what the scan found there. The skill's first instruction is
to assess fit and to say "not a good fit" when that is the answer.

The three files carry the same content in three formats, so that whichever
agent you use reads the method the way it expects. They tell the agent what
to do; they do not decide whether it worked. That verdict is `check`, which
runs the tools and fails in either direction, whatever the agent says.

## Where it fits, and where it does not

| Good fit | Poor fit |
|---|---|
| Storage engines, write-ahead logs, databases | UI code |
| Caches with invalidation, queues | Plain CRUD over a database that already gives the guarantees |
| Leases, locks, replication, consensus | Glue, adapters, configuration |
| Two-phase operations (plan/apply, reserve/commit) | Code that changes every week |
| Idempotent payment and ledger flows | Third-party behaviour you cannot model |
| Migrations and upgrades that can be interrupted | |

The test is one question: *can a crash, a retry, a second process or an
ordering decision change what a caller was already told?* If not, ordinary
tests serve you better, and we would rather say so. See
[docs/choosing-what-to-model.md](docs/choosing-what-to-model.md).

## FAQ for skeptics

**What does it cost?**
Someone has to understand the code well enough to model it; that is the real
cost, and it does not go away. How long a first model takes depends on the
code and the person; we have not measured it and will not quote a number.
Models also need upkeep: when the
code they describe changes, they must be re-checked. Spend this only where a
failure means silent data loss or a wrong acknowledgement.

**Is the learning curve as bad as people say?**
For the part you need, no. A useful TLA+ model is a few boolean variables and
half a dozen actions; the [starter template](packages/cli/templates/trinity/tla/Starter.tla)
is about 40 lines. Lean used the way we use it needs a handful of tactics. It is
still a real skill, and the hard part is not syntax: it is deciding what to
leave out of the model.

**Isn't this just formal methods?**
Yes. Nothing here is new mathematics. What we add is the plumbing that makes
the result land in the codebase: every counter-example becomes a failing test
in the project's own language; every passing check has a negative control;
one file gates it all in CI; a ledger records what was found. Formal methods
often stop at "the model is verified". We do not consider a finding done until
it is a red test turned green.

**Does a green model mean my code is correct?**
No. It means no counter-example exists within the model's bounds, for the
abstraction you wrote. The code can differ from the model, which is exactly
why every finding ends as a test on the code.

**How much CI time?**
For small models, seconds. The suite this method grew from (34 TLA+
configurations, about 550,000 distinct states in total) ran in about a minute
on one machine, and most counter-examples appeared within a few hundred
states. Your models will differ. See [docs/ci.md](docs/ci.md).

**Why not property-based testing or a deterministic simulator?**
Use them. They test the real code, which models do not. They sample the space;
a model checker exhausts a small version of it and hands you the shortest
failing sequence. The two meet in the middle: the model finds the trace, the
test pins it.

**Do I need all three tools?**
No. Start with the one that matches your risk, most often TLA+. `check
--skip-missing` runs whatever is installed.

**Why "holy trinity"?**
Three tools that cover each other's blind spots. The name is tongue in cheek;
the method is not.

## Documentation

| | |
|---|---|
| [Why three tools](docs/why-three.md) | What each one answers, and what it cannot |
| [The workflow](docs/workflow.md) | The loop, step by step |
| [Best practices](docs/best-practices.md) | 28 concrete practices from our own use |
| [Choosing what to model](docs/choosing-what-to-model.md) | Where to spend the effort, and when to say no |
| [Writing the failing test](docs/writing-the-failing-test.md) | From trace to test: crashes, faults, interleavings |
| [The holes ledger](docs/holes-ledger.md) | The `HOLES.md` format |
| [CI](docs/ci.md) | `expected.tsv`, the gate, pinning versions |
| [Case studies](docs/case-studies.md) | Eleven holes from one storage engine |
| [Glossary](docs/glossary.md) | Every term, in plain words |

## Contributing

Examples, corrections and war stories are welcome, as are reports that the
method did *not* help somewhere: those sharpen the "where it fits" section. A
new example must run and must include its failing test. See
[CONTRIBUTING.md](CONTRIBUTING.md).

If this was useful to you, a star helps other people find it.

## License

[MIT](LICENSE) © 2026 Eris Margeta

TLA+, Lean and Bend are the work of their respective authors and communities;
this project only describes a way of using them together.
