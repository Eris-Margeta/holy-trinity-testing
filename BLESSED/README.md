# BLESSED

**B**ugs **L**ocated, **E**videnced, **S**ealed, **S**ubmitted, **E**mbargoed, **D**isclosed.

This is the public ledger of real software that holy-trinity-testing has found defects in. Every entry is a tested project that is now better off. The ledger keeps growing.

| Step | Meaning |
|---|---|
| Located | holy-trinity found the defect: a model checker counterexample, a broken property, or an unhandled edge case. |
| Evidenced | A failing test proves it on the real code. Anything not proven is marked *likely*. |
| Sealed | The SHA-256 of the exact report is published here, so the date and content can be proven later. |
| Submitted | The report went to the maintainers through their own channel: private for security, a public issue only for clearly harmless defects. |
| Embargoed | Until a fix ships or the embargo ends, the ledger shows only the target and the seals: no details, counts or severities. |
| Disclosed | Once fixed, or when the embargo ends, the full report is published here and matches its seal. |

## Ledger

| Date | Target | Status | Public issues | Entry |
|---|---|---|---|---|
| 2026-12-05 | Dokploy | security reports sealed, 0 of 18 disclosed, rest under embargo | 11 | [2026-12-dokploy](2026-12-dokploy/) |

## How to verify a seal

When a report is published, save its text as `ADV-NN.md` in the entry folder and run:

```bash
sha256sum -c FINDINGS.sha256 --ignore-missing
```

Each report file is hashed byte for byte. A match proves the text existed in that exact form on the date of the commit that added the seal.

## Rules

- We test only open-source code and our own instances. We never touch other people's systems or data.
- Security issues go only through the maintainers' published security channel. Nothing that could be exploited is posted publicly before a fix ships or 90 days pass.
- Each entry has one folder, `YYYY-MM-<target>/`, holding a `README.md` and a `FINDINGS.sha256`. Seals are never changed after they are committed. Corrections go in a new commit.
