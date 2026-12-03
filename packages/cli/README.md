# holy-trinity-testing

**Your tests check the orders you thought of. The bugs live in the ones you didn't.**

A small CLI for applying TLA+, Lean 4 and Bend 2 to real backend code: it
assesses whether a repository is a good fit, scaffolds a `trinity/` directory,
checks your tools, briefs your coding agent, and runs the regression gate.

The method, the examples and the reasoning are in the repository:
**<https://github.com/Eris-Margeta/holy-trinity-testing>**

```sh
npx holy-trinity-testing init      # assess fit, scaffold trinity/
npx holy-trinity-testing doctor    # which tools are installed, how to get the rest
npx holy-trinity-testing agent     # skill + AGENTS.md section + prompt for your coding agent
npx holy-trinity-testing check     # run the gate
```

Node 18 or newer. No runtime dependencies, no network access, no telemetry.
Short alias when installed: `htt`.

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
| `.claude/skills/holy-trinity-testing/SKILL.md` | Claude Code |
| `AGENTS.md` | any agent that reads it; merged into a marked block, the rest of the file is untouched |
| `trinity/AGENT-PROMPT.md` | paste into anything else |

The skill's first step is to assess fit, and it tells the agent to answer "not
a good fit" when that is the case. `--only claude|agents-md|prompt` limits
what is written.

## `check`

Runs every row of `expected.tsv` (in `trinity/`, or the current directory):

```
tla/Store.tla	tla/Store_Revoke.cfg	green
tla/Store.tla	tla/Store_NoRevoke.cfg	cex:AckedNeverCollected
lean/Rules.lean	-	green
bend/Replay.bend	-	green
```

Columns are TAB-separated. `green` means the tool must report no error;
`cex:<Name>` means it **must** report a counter-example for that invariant or
law (a negative control); `cex:*` accepts any. A mismatch in either direction
fails. If `HOLES.md` is present, its index and entries must agree.

Options: `--dir <dir>`, `--only tla|lean|bend`, `--skip-missing` (rows whose
tool is not installed become `SKIP` instead of failing), `--dry-run` (print
the commands only).

Exit codes: `0` all as expected, `1` a mismatch or inconsistency, `2` usage
or a malformed gate file.

## Everywhere

- `--dry-run` shows what would be written or run, and does neither.
- Existing files are never overwritten without `--force`.
- `--cwd <dir>` points at another repository.

## License

MIT © 2026 Eris Margeta
