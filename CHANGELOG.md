# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the CLI follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Whitepaper v2 - 2026-12-03

- Related work now discusses Specula (Cheng et al., arXiv:2607.25333) and
  TLA+ trace validation (Cirstea et al., arXiv:2404.16075; Howard et al.,
  arXiv:2406.17455), and positions the method against them.
- Footer marks the version: "v2, Dec. 2026". No other text changed.

## [0.1.2] - 2026-12-04

Runs on npm and on Bun: one package, `npx holy-trinity` and `bunx holy-trinity`.

### Added

- `engines.bun` (`>=1.1`) next to `engines.node` (`>=18`).
- `npm run test:bun`: the CLI test suite under `bun test` (46/46 on Bun 1.4.5).
- `npm run smoke` (`scripts/smoke-pack.mjs`): `npm pack` and `bun pm pack` must ship the
  same files; the tarball is installed with npm and with bun and run via `npx`, `bunx`
  and `bunx --bun` (`--version`, `--help`, `init --dry-run`, `doctor`, and a bad
  subcommand that must exit non-zero).
- CI: a Bun job (suite + tarball smoke) next to the Node 18/20/22 matrix.
- README: install via npm and via bun, side by side.

### Fixed

- Test 8 (replay columns) named `node` in its replay commands; it now names the running
  runtime, so the suite also passes under Bun where no `node` sits next to `bun`.

## [0.1.1] - 2026-12-03

Fixes from the first external user report: a user ran the CLI, the examples
and their own 364 TLA+ rows against it with TLC 2026.11 and wrote down every
place where the gate was softer than the documentation promised. Thank you.

### Fixed

- **Liveness counter-examples from current TLC.** `check` recognised only
  `Temporal properties were violated.` (TLC 1.7.x). TLC 2026.x prints
  `Temporal property X was violated.` and `Temporal properties X and Y were
  violated.`; these were reported as `error`. All forms (is/was/were,
  singular/plural) are recognised and the property names extracted. Tested
  against verbatim output of TLC 1.7.4 and a TLC 2026.11 build
  (`packages/cli/test/fixtures/tlc`).
- **TLC's exit code is checked.** TLA+ rows now also read TLC's exit code
  (0, 10 assumption, 11 deadlock, 12 safety, 13 liveness, 14 assert,
  150/151 parse/config errors, ...) and require it to agree with the output;
  a mismatch is an error.
- **`cex:<Name>` must name the property that was violated.** A violated
  temporal property that TLC does not name no longer satisfies `cex:<Name>`
  (older TLC: the name is taken from the config when it declares one
  property). `cex:*` stays as an explicit wildcard, and the summary marks
  every row that matched only through it.
- **Skipped rows are not failures.** The summary counted a skipped row as
  failed as well; each row is now counted once (`N as expected, N failed,
  N skipped.`) and a skip never fails the gate.
- **Package name.** README, docs and skill say `holy-trinity`; the README
  notes that the whitepaper's 0.1.0 text uses the earlier working name
  `holy-trinity-testing` (still the repository name).

### Added

- **"Every green row has a pair" is enforced.** `check` fails when a green
  row has no negative control (`--pairs strict|warn|off`, default `strict`).
  The `bank-transfer` example gains `BankTransfer_Broken.lean`, the scaffold
  gains `lean/Starter_Broken.lean` and `bend/Starter_Broken.bend`.
- **Model headers are verified.** A `MODELS: path:function at <commit>`
  header whose code changed after that commit, or whose commit or path does
  not exist, fails the gate; without git it warns (`--headers
  strict|warn|off`). The examples carry real headers; CI checks out full
  history.
- **Prediction tables come from the model.** A `table:<file>` row makes
  `check` compare the model's printed table with `<file>` byte for byte;
  `--write-tables` writes it. The `wal-replay` example's hand-kept
  `scenarios.json` is replaced by `spec/WalReplayTable.bend` and the
  generated `predictions.txt`.
- **Replay tests run with the gate.** Optional columns 4 and 5 of
  `expected.tsv` hold a replay test that must pass (fixed code) and one that
  must fail (unfixed code); `check` runs them (`--no-replay` to skip). All
  examples list theirs.
- CI installs Bend 2 (2.0.40, pinned) so the Bend example runs too.

## [0.1.0] - 2026-12-03

First public release.

### Added

- **Knowledge base** in `docs/`: why three tools, the workflow, 28 best
  practices, choosing what to model, writing the failing test, the `HOLES.md`
  ledger format, CI, a glossary, and eleven anonymised case studies.
- **Five runnable examples** in `examples/`, each with specification, negative
  control, buggy implementation, failing test and fix:
  `wal-fsync-order`, `lease-fencing`, `plan-apply-gc` (TLA+),
  `bank-transfer` (Lean 4), `wal-replay` (Bend 2).
- **CLI** `holy-trinity` (installed commands `trinity`, `holy-trinity`), Node 18+, no runtime
  dependencies:
  - `init`: per-directory fit assessment with reasons; scaffolds `trinity/`
    (`PLAN.md`, `HOLES.md`, `expected.tsv`, starter TLA+/Lean/Bend 2
    specifications, a CI workflow); says "not a good fit" and writes nothing
    when the scan finds no suitable code.
  - `doctor`: checks Java, `tla2tools.jar`, Lean, Lake and Bend; prints
    install hints.
  - `agent`: writes a tailored Claude Code skill, an `AGENTS.md` section
    (merged into a marked block) and a generic prompt.
  - `check`: runs the `expected.tsv` gate for TLA+, Lean and Bend 2 rows and
    verifies that the `HOLES.md` index and entries agree.
  - `--dry-run` on every command; nothing is overwritten without `--force`.
- **Agent skill** in `skill/`: `SKILL.md`, `AGENTS-section.md`, `PROMPT.md`.
- CI: CLI tests on Node 18, 20 and 22; examples checked with TLC 1.7.4 and
  Lean 4.22.0.

[Unreleased]: https://github.com/Eris-Margeta/holy-trinity-testing/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/Eris-Margeta/holy-trinity-testing/releases/tag/v0.1.1
[0.1.0]: https://github.com/Eris-Margeta/holy-trinity-testing/releases/tag/v0.1.0
