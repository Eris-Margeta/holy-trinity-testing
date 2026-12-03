# Running it in CI

The gate is one file and one command.

## `expected.tsv`

Tab-separated, one row per check, `#` for comments:

```
# <spec file>	<config file or ->	green | cex:<Name> | cex:*
tla/Store.tla	tla/Store_Steady.cfg	green
tla/Store.tla	tla/Store_Revoke.cfg	green
tla/Store.tla	tla/Store_NoRevoke.cfg	cex:AckedNeverCollected
lean/Rules.lean	-	green
bend/Replay.bend	-	green
bend/ReplayBroken.bend	-	cex:torn_middle_stops_replay
```

| Third column | The check passes when |
|---|---|
| `green` | TLC reports no error; Lean exits 0 with no error and no `sorry`; Bend prints `ALL PROOFS CHECK`. |
| `cex:Name` | TLC reports that invariant `Name` is violated; Bend reports the failing law `Name`. For Lean: `cex:error` or `cex:sorry`. |
| `cex:*` | Any counter-example. |

Paths are relative to the file. A mismatch in **either direction** fails:

- a `green` row that finds a counter-example: the code or the model regressed;
- a `cex:` row that turns green: the negative control lost its teeth, or
  someone fixed the model without updating the gate.

## The command

```sh
npx holy-trinity check                 # trinity/expected.tsv, or ./expected.tsv
npx holy-trinity check --dir specs     # another directory
npx holy-trinity check --only tla      # one tool
npx holy-trinity check --skip-missing  # rows whose tool is absent become SKIP
npx holy-trinity check --dry-run       # print the commands, run nothing
```

Exit code 0 when every row reports what is expected and `HOLES.md` (if
present) is consistent; 1 otherwise; 2 for a malformed `expected.tsv`.

`check` finds `tla2tools.jar` through `TLA2TOOLS_JAR`, then
`trinity/tools/tla2tools.jar`, `./tla2tools.jar`, `~/.holy-trinity/tla2tools.jar`.
`lean` and `bend` must be on `PATH`.

Without `--skip-missing`, a row whose tool is not installed **fails**. That is
deliberate: a gate that silently skips is a gate that passes for the wrong
reason. Use the flag where a tool is intentionally absent, and read the `SKIP`
lines.

## GitHub Actions

`init` writes this workflow (to `.github/workflows/trinity.yml` when that
directory exists, otherwise to `trinity/ci/github-actions.yml` for you to
move):

```yaml
name: trinity
on:
  pull_request:
    paths: ["trinity/**", "src/storage/**"]   # the models AND the code they describe
  push:
    branches: [main]

jobs:
  gate:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    env:
      TLA_VERSION: v1.7.4
      LEAN_VERSION: v4.22.0
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: "17" }
      - uses: actions/setup-node@v4
        with: { node-version: "20" }
      - name: Fetch TLC (pinned)
        run: |
          mkdir -p "$HOME/.holy-trinity"
          curl -fsSL -o "$HOME/.holy-trinity/tla2tools.jar" \
            "https://github.com/tlaplus/tlaplus/releases/download/${TLA_VERSION}/tla2tools.jar"
      - name: Install Lean (pinned)
        run: |
          curl -fsSL https://raw.githubusercontent.com/leanprover/elan/master/elan-init.sh \
            | sh -s -- -y --default-toolchain "leanprover/lean4:${LEAN_VERSION}"
          echo "$HOME/.elan/bin" >> "$GITHUB_PATH"
      - name: Trinity gate
        run: npx --yes holy-trinity check --skip-missing
```

Other CI systems need the same four things: a JRE, the pinned jar, the pinned
Lean toolchain, Node 18 or newer.

## What to trigger on

Trigger on the models **and on the source paths they describe**. A model
protects code only if a change to that code re-runs it. The header line
(`MODELS: file:function at commit`) tells you which paths to list. `check`
also fails when a listed path changed after that commit, so check out the full
history (`actions/checkout` with `fetch-depth: 0`); in a shallow clone it can
only warn.

## How long it takes

It depends on your models; small ones are fast. For scale, the suite this
method grew out of (5 TLA+ modules, 34 configurations, about 550,000 distinct
states in total, the largest single configuration about 485,000) ran in 62.5
seconds wall time with two TLC workers per run, and its 24 Bend laws in 4.3
seconds. The examples in this repository finish in a few seconds each; most of
that is JVM start-up.

If a model grows slow:

- run the small configurations on every pull request and the large ones
  nightly;
- lower the constants before raising the timeout: most counter-examples appear
  in the first few hundred states;
- give TLC memory explicitly (`-Xmx2g`) and a bounded number of workers.

## Bend 2 in CI

Bend 2 is young and its installation changes; the generated workflow does not
install it, and rows that need it are reported as `SKIP`. When you add it, pin
an exact version. This project's examples were checked with 2.0.40, built from
the source of that tag and run on Bun, because a prebuilt binary required CPU
features the build machine lacked. Treat the Bend rows as advisory until the
toolchain is as stable in your CI as the other two.

## Pin everything

| What | Where |
|---|---|
| TLC | the release tag in the download URL |
| Lean | `lean-toolchain` or the `--default-toolchain` argument |
| Bend 2 | the tag you build or install |
| Java | major version in the setup step |

Write the versions in the model directory's README too. "It checked last
year" is only useful if you can say with what.

## The real-code tests

The gate covers the models. The tests that carry hole ids (`trinity H-nn`) run
in your normal test job. Give them a tag or a naming pattern so one command
can run just those, and add that command to the same workflow: a model that is
green while its pinned test is red means the two have drifted. Or list them in
`expected.tsv` itself, beside the counter-example they replay (columns 4 and 5:
must pass on the fixed code, must fail on the unfixed one), and `check` runs
them with the models.
