# Contributing

Thank you for considering it. This project is mostly knowledge, so the most
valuable contributions are the ones that make it more true: a corrected
statement, a sharper example, a report of where the method did not help.

## What we would like

- **Examples.** Small, self-contained, runnable. See the rules below.
- **Field reports.** You applied this somewhere. What did it find, what did it
  cost, where was it a poor fit? Negative reports are as welcome as positive
  ones. Open an issue with the "Field report" template. Anonymise freely.
- **Corrections.** If a statement about TLA+, Lean, Bend 2, POSIX or anything
  else is wrong or overstated, tell us. Cite a source if you can.
- **CLI improvements.** Better detection signals, more languages and
  frameworks, clearer output.
- **Translations of the skill** for other agent formats.

## Ground rules for content

1. **No claims.** We describe what we do and what happened to us. Do not add
   sentences that promise results ("finds all concurrency bugs", "guarantees
   correctness"). If a number was not measured, it does not go in.
2. **Everything runs.** A command in a README must work as written, and the
   output shown must be the real output. State the tool versions.
3. **Plain words.** A newcomer should be able to follow; an expert should not
   wince. Define a term once (or link the [glossary](docs/glossary.md)).
4. **No private details.** No internal hostnames, paths, customer or colleague
   names. Describe real systems generically.

## Rules for a new example

An example lives in `examples/<name>/` and must contain:

- `spec/`: the model or proof, **and** a deliberately broken variant
  (the negative control);
- `expected.tsv`: what every check must report;
- a buggy implementation and a fixed one, selectable by `IMPL=buggy`;
- a test that fails on the buggy implementation and passes on the fixed one;
- a `README.md` that follows the shape of the existing ones: promise, bug,
  model, counter-example, failing test, fix, re-check, gate, holes, limits.

Keep implementations in Python 3 with the standard library only, so every
example reads the same. Then:

```sh
cd packages/cli && npm install && npm run build && cd ../..
TLA2TOOLS_JAR=/path/to/tla2tools.jar examples/run-all.sh
```

must end with `ALL EXAMPLES BEHAVE AS DOCUMENTED`.

## Working on the CLI

```sh
cd packages/cli
npm install
npm test          # builds, then runs the unit tests with node:test
node dist/src/cli.js init --cwd /some/repo --dry-run
```

- Node 18 or newer. No runtime dependencies; please keep it that way.
- The skill files are canonical in `skill/`. `npm run build` copies them to
  `packages/cli/templates/`; a test fails if the copies differ.
- Every command must honour `--dry-run` and must not overwrite without
  `--force`. Add a test for both when you add a command that writes.
- The starter specifications in `packages/cli/templates/trinity/` must check
  with the pinned tool versions.

## Pull requests

- One topic per pull request.
- Explain what you ran and what it printed.
- Update `CHANGELOG.md` under "Unreleased" for anything a user would notice.
- By contributing you agree that your contribution is licensed under the
  [MIT License](LICENSE).

## Conduct

Be kind and be exact. See the [Code of Conduct](CODE_OF_CONDUCT.md).
