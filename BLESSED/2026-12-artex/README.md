<!-- blessed-reveal v2: generated from the state file by the daily job; edit the state, not this page -->
# ARTEX, December 2026

| | |
|---|---|
| Target | [ARTEX](https://github.com/BaaRai/ARTEX), self-hosted autonomous penetration testing |
| Version | v0.7.2, commit `157d373e3048202a15732ac9fd669a9e033d88a4` (affected code identical on `main` at `f90fb235`) |
| Reviewed | 2026-12-15, holy-trinity-testing (legs that ran: TLA+) |
| Reviewer | Eris Margeta Kurdali ([@Eris-Margeta](https://github.com/Eris-Margeta)), TEJL |
| Status | 1 of 1 security reports submitted, 0 fixed upstream (0 released), 0 published here; details stay under embargo until the vendor publishes or 90 days after filing |

## Security reports

Each report goes to its maintainers through the channel that project asks for. A seal is the SHA-256 of the exact text that was sent: it reveals nothing, and the commit that added it shows that the text existed on that date. Only texts that were actually sent are sealed. Details are published only after a fix ships or the embargo ends. This page is updated by a daily job.

To check a published report against its seal, save it as `<report>.md` in this folder and run:

```bash
sha256sum -c FINDINGS.sha256 --ignore-missing
```

| report | project | filed | submitted | fixed | embargo ends | severity | CVSS | sha256 |
|---|---|---|---|---|---|---|---|---|
| R-01 | ARTEX | 2026-12-15 | yes | no public fix yet | 2027-03-15 | — | — | `3e62b3cf7cb7011b446e28831fecc2f71a74ebe9cdf3a8453b99109bc26889e1` |

## Public issues (reliability, no security impact)

Each issue includes the failing test. Its text is sealed too (`FINDINGS.sha256`); state is read from GitHub by the daily job.

1 filed, 1 fixed, 0 open.

| ref | issue | title | state | sha256 |
|---|---|---|---|---|
| R-02 | [ARTEX#1542](https://github.com/BaaRai/ARTEX/issues/1542) | Worker keeps running after its intent claim expires when heartbeats fail | fixed: [PR #1546](https://github.com/BaaRai/ARTEX/pull/1546), merged 2026-12-16, not in a release yet | `49e17755e672a3f15f5348250b6dcf127efa3edac8c23d99775da6d0e3c69d1c` |

## Disclosure

- 2026-12-15: review run; three holes proven by failing tests on the real code.
- 2026-12-15: R-01 submitted through GitHub private vulnerability reporting, as ARTEX's SECURITY.md asks; R-02 filed as a public issue; seals of the sent texts published here.
- The embargo of R-01 ends 90 days after filing, or on the date the vendor sets.
