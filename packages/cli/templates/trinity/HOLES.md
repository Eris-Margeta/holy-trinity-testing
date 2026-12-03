# Holes

A hole is a gap between what the code promises and what it does, found by a
model or proof and confirmed on the real code. One entry per hole. Never delete
an entry: a fixed hole is the reason a negative control exists.

Status: `open` (confirmed, not fixed) · `assumption` (holds only under an
environment assumption that is not yet documented or enforced) · `fixed`.

Keep the index in step with the entries: `npx holy-trinity-testing check`
fails when they disagree.

## Index

| ID | Found by | Status | Severity | One line |
|---|---|---|---|---|

<!--
Copy this block for each hole, and add a row to the index above.

| H-01 | tla/Module_Config.cfg (InvariantName); test path::test_name | open | high | One sentence a user would understand |

## H-01 - Short title in the product's words

**OPEN** (failing test first in <commit>)

**Property.** What was promised, in one sentence. (`InvariantName`)

**Trace.** The shortest counter-example, step by step, as the tool printed it.

**Reality check.** How it was reproduced on the real code (test, crash image,
strace). If the model overstated it, say what the real, narrower condition is.

**Test.** Path and name of the failing test. It carries the id: "trinity H-01".

**Fix.** What changed in the code, and the commit.

**Model.** Which config is now green, and which config stays as the negative
control (it must keep reporting the counter-example).

When fixed, change the status line to:
**FIXED** in <commit> (failing test first in <commit>)
-->
