# Examples

Five small, self-contained examples. Each one walks the whole loop:

**spec** → **counter-example** → **failing test on real code** → **fix** → **spec re-checked** → **regression gate**

| Example | Tool | The bug | Property |
|---|---|---|---|
| [`wal-fsync-order`](wal-fsync-order/) | TLA+ | A log file is fsynced, its directory entry is not. | An acknowledged record survives a power cut. |
| [`lease-fencing`](lease-fencing/) | TLA+ | A client with a slow clock writes after its lease expired. | A stale write never lands after a newer one. |
| [`plan-apply-gc`](plan-apply-gc/) | TLA+ | A dedup put slips between "plan" and "apply" of a delete. | An acknowledged object is never collected. |
| [`bank-transfer`](bank-transfer/) | Lean 4 | An idempotency cache forgets old ids; a late retry pays twice. | Replaying a transfer after any history changes nothing. |
| [`wal-replay`](wal-replay/) | Bend 2 | Recovery skips a torn record and keeps going. | The recovered state is a prefix of what was written. |

Every example has the same shape:

```
spec/            the model(s) or proof, plus deliberately broken variants
expected.tsv     the gate: what each check must report
*_buggy / Buggy* the implementation as first written
*_fixed / Fixed* the implementation after the fix
test_*.py        the counter-example replayed on the code
README.md        exact commands and the output to expect
```

The implementations are plain Python 3 (standard library only) so the examples
read the same to everyone. The method does not care about the language: the
failing test belongs in whatever your project is written in.

## Tools and versions

The outputs in the READMEs were produced with:

| Tool | Version | Get it |
|---|---|---|
| TLC (`tla2tools.jar`) | 1.7.4 (TLC 2.19), also checked with a 2026.11 build | `curl -fsSLO https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar` |
| Java | OpenJDK 21 (11 or newer works) | <https://adoptium.net> |
| Lean | 4.22.0, core only | `elan` with toolchain `leanprover/lean4:v4.22.0` |
| Bend 2 | 2.0.40, run on Bun 1.4.5 | <https://github.com/HigherOrderCO/Bend>, tag `v2.0.40` |
| Python | 3.9 or newer | for the implementations and tests |

`npx holy-trinity-testing doctor` tells you which of these you have.

The TLC commands below assume `tla2tools.jar` is in the example's `spec/`
directory or that you replace the path. State counts are deterministic for
these models; the "states generated" line should match exactly.

## Run everything

```sh
cd packages/cli && npm install && npm run build && cd ../..
TLA2TOOLS_JAR=/path/to/tla2tools.jar examples/run-all.sh
```

For each example this runs the gate, runs the tests against the fixed
implementation (must pass) and against the buggy one (must fail). Checks whose
tool is not installed are reported as `SKIP`. The last line is
`ALL EXAMPLES BEHAVE AS DOCUMENTED`.
