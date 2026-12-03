# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the CLI follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/Eris-Margeta/holy-trinity-testing/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/Eris-Margeta/holy-trinity-testing/releases/tag/v0.1.0
