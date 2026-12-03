# The holes ledger (`HOLES.md`)

A **hole** is a gap between what the code promises and what it does, found by
a model or a proof and confirmed on the real code. `HOLES.md` is the list of
all of them: found, fixed, or accepted. It is the memory of the method. Models
show what is true now; the ledger shows how you learned it.

## Format

One file, two parts: an index table, then one entry per hole.

### Index

```markdown
| ID | Found by | Status | Severity | One line |
|---|---|---|---|---|
| H-01 | tla/Create_PowerCut.cfg (OpensWithoutRepair); test create::every_cut_opens | fixed | high | An interrupted creation can never be opened. |
| H-02 | bend/Report.bend (torn_bytes_reported); test recovery::report_counts | fixed | medium | Recovery report says 0 torn bytes after cutting 74. |
| H-03 | tla/Slot_Torn.cfg (FsckAgreesWithRecovery) | assumption | medium | Holds only if a slot write is atomic. |
```

- **ID**: `H-nn`, never reused.
- **Found by**: the config or file, the property in parentheses, and the test
  that pins it on the real code.
- **Status**: `open`, `assumption`, or `fixed`.
- **Severity**: your scale; say what "high" means once at the top.
- **One line**: the failure as a user would describe it.

### Status values

| Status | Meaning |
|---|---|
| `open` | Confirmed on real code, not fixed. |
| `assumption` | The property holds only under an environment assumption that is not yet documented or enforced. |
| `fixed` | Code changed (or the assumption is now enforced), test green, model updated, negative control in the gate. |

### Entry

```markdown
## H-01 - An interrupted creation can never be opened

**FIXED** in 9c41e07 (failing test first in 5ab2f10)

**Property.** Opening a store never needs manual repair. (`OpensWithoutRepair`)

**Trace.** CreateDir, WriteMarkerTmp, RenameMarker, Crash (rename not durable),
Recover, Open → rejected as corrupt.

**Reality check.** Reproduced with a hand-built directory image. The model
first said any cut during creation was fatal; on the real code only a lost
rename after later steps persisted is. Model corrected.

**Test.** `create::every_cut_opens` ("trinity H-01"): every creation cut plus
the reproduced image must open.

**Fix.** Open resumes creation when only creation artefacts exist; the root
directory is synced before serving.

**Model.** `Create_Resume.cfg` green. `Create_PowerCut.cfg` kept as negative
control (`cex:OpensWithoutRepair`).
```

The first line after the heading is the status line: `**OPEN**`,
`**ASSUMPTION**` or `**FIXED** in <commit> (failing test first in <commit>)`.

## Rules

1. **Never delete an entry.** A fixed hole explains why a strange-looking test
   and a deliberately broken config exist.
2. **Record the reality check**, especially when the model overstated. The
   narrower real condition is the valuable part.
3. **Record corrected models too.** If a counter-example turned out to be a
   modelling error, a short note in the model or the ledger saves the next
   person the same detour.
4. **Assumptions are first-class.** An `assumption` hole is not a failure of
   the method. It is the method telling you what your code quietly relies on.
   Close it by enforcing the assumption (a check at start-up) or by
   documenting it as a requirement.
5. **Keep the index true.** Ours once showed holes as `open` long after they
   were fixed. The gate now checks it.

## The consistency check

`npx holy-trinity-testing check` reads `HOLES.md` next to `expected.tsv` and
fails when:

- an index row has no entry, or an entry has no index row;
- an entry has no status line;
- the index status and the entry status differ;
- an id appears twice.

Text inside HTML comments is ignored, so the template block can stay in the
file.

## Why a file and not an issue tracker

Use the tracker as well if you like. The file travels with the code: it is in
the same commit as the fix, it is reviewed in the same pull request, and it is
still there when the tracker has been migrated twice.
