# Security Policy

## What is in scope

The `holy-trinity-testing` CLI (`packages/cli`): it reads files in the
directory you point it at, writes scaffold files there, and runs `java`,
`lean` and `bend` on specification files listed in `expected.tsv`.

Relevant classes of problem include:

- the CLI writing outside the target repository, or overwriting files without
  `--force`;
- the CLI executing something other than the three tools above, or passing
  them attacker-controlled arguments from a scanned repository;
- anything in the published npm package that should not be there.

The documentation and examples are not security-sensitive, but a wrong
statement about durability or crash safety is a bug we want to hear about:
open a normal issue.

## What the CLI does and does not do

- No network access. `doctor` prints download commands; it does not run them.
- No telemetry.
- No runtime dependencies.
- `check` executes model checkers and proof checkers on files from the
  repository. Like any build step, **run it only on repositories you trust**:
  a specification file is a program for its tool.

## Supported versions

The latest published version on npm.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private reporting:
**Security → Report a vulnerability** on
<https://github.com/Eris-Margeta/holy-trinity-testing/security/advisories/new>.

Include what you did, what happened, and what you expected. You will get an
acknowledgement, and a fix or an explanation, as soon as the maintainer can
manage. If the report is valid you will be credited in the changelog unless
you prefer otherwise.
