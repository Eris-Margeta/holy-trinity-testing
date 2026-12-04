# holy-trinity

**Your tests check the orders you thought of. The bugs live in the ones you didn't.**

A small CLI for applying TLA+, Lean 4 and Bend 2 to real backend code: it
assesses whether a repository is a good fit, scaffolds a `trinity/` directory,
checks your tools, briefs your coding agent, and runs the regression gate.

The method, the examples and the reasoning are in the repository:
**<https://github.com/Eris-Margeta/holy-trinity-testing>**

```sh
npx holy-trinity init      # assess fit, scaffold trinity/
npx holy-trinity doctor    # which tools are installed, how to get the rest
npx holy-trinity agent     # skill + AGENTS.md section + prompt for your coding agent
npx holy-trinity check     # run the gate
```

Node 18 or newer, or Bun 1.1 or newer. No runtime dependencies, no network access, no telemetry.
Installed command: `trinity` (also `holy-trinity`).

## Install: npm or bun

The same package runs on Node 18+ and on Bun 1.1+; pick the tool you already use.

| | npm (Node 18+) | bun (1.1+) |
|---|---|---|
| run once | `npx holy-trinity init` | `bunx holy-trinity init` |
| run on the Bun runtime | | `bunx --bun holy-trinity init` |
| add to a project | `npm install -D holy-trinity` | `bun add -d holy-trinity` |
| install globally | `npm install -g holy-trinity` | `bun add -g holy-trinity` |

Plain `bunx` honours the package's `#!/usr/bin/env node` line (Node when it is
installed); `bunx --bun` runs it on Bun itself. Both are tested in CI, as is the
packed tarball under `npx` and `bunx`.

We make no promises about what you will find. Results depend on what you model
and how faithfully.

## `init`

Scans the repository (source files only; tests, vendored code and build output
are skipped) for the kind of code this method is for: crash recovery,
concurrent writers, retries, leases, two-phase operations, ledgers. Each
directory gets a score from 0 to 100 and the reasons for it.

```
Languages:   Rust (41), TypeScript (12)
Frameworks:  RocksDB, Tokio
Test command: cargo test
Files scanned: 53

Fit: GOOD FIT in the areas below.

  STRONG     74  src/storage
                 - durability and crash recovery: 14 hits (checkpoint, fsync, journal, wal) in commit.rs, wal.rs
                 - shared state under concurrency: 3 hits (atomic, mutex) in wal.rs
```

(Illustrative output.) The score is a keyword scan: it shows where to look and
can be wrong in both directions. If nothing scores, `init` prints
**NOT A GOOD FIT** and writes nothing.

Otherwise it scaffolds:

| File | Purpose |
|---|---|
| `trinity/PLAN.md` | the candidate areas, why, a suggested first tool and property for each |
| `trinity/HOLES.md` | the ledger of what the models find |
| `trinity/expected.tsv` | the gate: what every check must report |
| `trinity/tla/Starter.tla` + 2 configs | a starter model, green, with its negative control |
| `trinity/lean/Starter.lean` | a starter proof |
| `trinity/bend/Starter.bend` | a starter executable model |
| `.github/workflows/trinity.yml` | CI workflow (written to `trinity/ci/github-actions.yml` if the repository has no `.github/workflows/`) |

Options: `--area <dir>` adds a directory the scan missed (repeatable);
`--scaffold-anyway` scaffolds despite a poor fit; `--json` prints the
assessment as JSON and exits.

## `doctor`

Checks for Java (11+), `tla2tools.jar`, Lean, Lake and Bend, and prints an
install command for each one that is missing. It never downloads anything
itself. `--strict` exits 1 when a core tool (Java, TLC, Lean) is missing.

`tla2tools.jar` is looked for in: `$TLA2TOOLS_JAR`,
`trinity/tools/tla2tools.jar`, `./tla2tools.jar`, `~/.holy-trinity/tla2tools.jar`.

## `agent`

Writes instructions for a coding agent, each ending with a section describing
what the scan found in *this* repository:

| File | For |
|---|---|
| `.claude/skills/holy-trinity/SKILL.md` | Claude Code |
| `AGENTS.md` | any agent that reads it; merged into a marked block, the rest of the file is untouched |
| `trinity/AGENT-PROMPT.md` | paste into anything else |

The skill's first step is to assess fit, and it tells the agent to answer "not
a good fit" when that is the case. `--only claude|agents-md|prompt` limits
what is written.

## `check`

Runs every row of `expected.tsv` (in `trinity/`, or the current directory):

```
tla/Store.tla	tla/Store_Revoke.cfg	green
tla/Store.tla	tla/Store_NoRevoke.cfg	cex:AckedNeverCollected	pytest tests/test_h01.py	IMPL=buggy pytest tests/test_h01.py
lean/Rules.lean	-	green
lean/Rules_Broken.lean	-	cex:error
bend/Replay.bend	-	green
bend/ReplayTable.bend	-	table:predictions.txt
bend/Replay_Broken.bend	-	cex:torn_middle_stops_replay
```

Columns are TAB-separated.

| Third column | Meaning |
|---|---|
| `green` | the tool must report no error |
| `cex:<Name>` | the tool **must** report a counter-example for exactly that invariant, property or law (a negative control). For TLA+ it is the name TLC prints: `Invariant X is violated`, `Action property X is violated`, `Temporal property X was violated`, `Temporal properties X and Y were violated` (any of them counts), and `Deadlock`, `Assumption`, `Assert` for those errors |
| `cex:*` | explicit wildcard: any counter-example. The summary marks these rows; name the property to make them strict |
| `table:<file>` | an executable model (Bend, Lean) prints a prediction table; `<file>` must equal that output byte for byte. `--write-tables` writes the file from the model, so nobody maintains it by hand |

Columns 4 and 5 are optional (`-` for none): **replay tests** on the real
code, run with `sh` in the directory of `expected.tsv`. Column 4 must exit 0
(the fix holds); column 5 must exit non-zero (the counter-example still
reproduces on the unfixed code). That closes the loop: model, counter-example,
failing test, fix, all checked by one command.

TLA+ rows look at TLC's **exit code** as well as its output, and the two must
agree: `0` no error, `10` assumption, `11` deadlock, `12` invariant
(safety), `13` temporal or action property (liveness), `14` assertion,
`150`/`151` parse or config error, `152`/`153`/`255` other errors. A
mismatch (say, "Invariant X is violated" with exit code 0) is an error. TLC
releases before 2026 print `Temporal properties were violated.` without a
name; `check` then takes the name from the config when it declares a single
`PROPERTY`, and otherwise reports `cex:Temporal`, which only `cex:*` matches.

Rules over the whole file:

- **Every green row has a pair**: a `cex:` row for the same spec (TLA+:
  another config), or for a spec of the same tool beside it whose name starts
  with the green one's (`Rules.lean` -> `Rules_Broken.lean`). `--pairs
  strict|warn|off` (default `strict`).
- **Model headers are current**: each spec names the code it models,
  `MODELS: path:function at <commit>` (Lean starters say `ABSTRACTS:`). The
  gate fails when that path changed after the commit, the commit is unknown or
  not in the history of `HEAD`, or the path does not exist. Paths are
  relative to the repository root, the `expected.tsv` directory or the spec.
  Without git, or with a placeholder commit, it warns. In CI, check out with
  `fetch-depth: 0`. `--headers strict|warn|off` (default `strict`).
- If `HOLES.md` is present, its index and entries must agree.

Options: `--dir <dir>`, `--only tla|lean|bend`, `--skip-missing` (rows whose
tool is not installed become `SKIP`; a skip never fails the gate),
`--no-replay`, `--write-tables`, `--pairs`, `--headers`, `--dry-run` (print
the commands only).

The summary counts every row once: `N as expected, N failed, N skipped.`
Exit codes: `0` all as expected (skips included), `1` a failed row or a
broken rule, `2` usage or a malformed gate file.

## Everywhere

- `--dry-run` shows what would be written or run, and does neither.
- Existing files are never overwritten without `--force`.
- `--cwd <dir>` points at another repository.

## License

MIT © 2026 Eris Margeta
