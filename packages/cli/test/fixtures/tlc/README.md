# TLC output fixtures

Verbatim TLC output (stdout + stderr) and exit codes, used by `test/check.test.ts`.
Only absolute paths were rewritten (`/work/fixtures`, `/opt/tla`, `/tmp/meta`).

| Directory | TLC build |
|---|---|
| `1.7.4/` | release v1.7.4 (`TLC2 Version 2.19 of 08 August 2024`) |
| `2026.11/` | built from tlaplus commit `40a7882` (2026-11-28), the November 2026 line; it prints `Temporal property <name> was violated.` |

Models and configs are in this directory. Each case: `<case>.out` = output,
`exit-codes.json` = the exit code TLC returned.

| Case | Model + config | What it shows |
|---|---|---|
| live1 | Live.tla + live1.cfg | one temporal property violated |
| live2 | Live.tla + live2.cfg | two temporal properties violated |
| inv | Live.tla + inv.cfg | invariant violated |
| action | Dl2.tla + action.cfg | action property violated |
| deadlock | Dl2.tla + dl.cfg | deadlock |
| assume | Dl.tla + dl.cfg | ASSUME is false |
| assert | As.tla + assert.cfg | Assert failed |
| parse | Bad.tla + bad.cfg | parse error |
| badcfg | Dl2.tla + badcfg.cfg | config names an undefined invariant |
| green | Dl2.tla + green.cfg | no error |
