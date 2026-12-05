# Dokploy, December 2026

| | |
|---|---|
| Target | [Dokploy](https://github.com/Dokploy/dokploy), open-source self-hosted PaaS |
| Version | v0.31.8, source identical to canary `f053ecba146c` (2026-12-03) |
| Reviewed | 2026-12-04, holy-trinity-testing (TLA+ leg; Lean 4 and Bend 2 not run on this pass) |
| Reviewer | Eris Margeta Kurdali ([@Eris-Margeta](https://github.com/Eris-Margeta)), TEJL |

## Result

- **23 confirmed defects**, each proven by a failing test that was run.
- **5 likely defects**, with code evidence but no end-to-end run.
- **152 edge cases** mapped; **90** were unhandled.
- Of these, **18 are security issues**: 3 critical, 3 high, 11 medium and 1 low by the reporter's CVSS 3.1 scores. They went to the maintainers privately. The other **11 are reliability bugs** with no security impact, filed as public issues.

## Security reports (private until fixed, or until 2027-03-05)

Filed through GitHub private vulnerability reporting, as Dokploy's SECURITY.md asks. Details stay private. The SHA-256 below is the fingerprint of each report's exact text. When a report is published, anyone can check its text against this fingerprint. The full list is in [FINDINGS.sha256](FINDINGS.sha256).

The "private" links go to the evidence repository, which only its collaborators can open.

| report | severity | CVSS | status | sha256 | evidence |
|---|---|---|---|---|---|
| ADV-07 | Critical | 9.9 | filed 2026-12-05 | `8847b40485f24f28…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-07.md) |
| ADV-03 | Critical | 9.1 | filed 2026-12-05 | `69c64f5ccf48804d…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-03.md) |
| ADV-06 | Critical | 9.1 | filed 2026-12-05 | `37ce46dac82c5fc1…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-06.md) |
| ADV-04 | High | 8.8 | filed 2026-12-05 | `37ffec0a5a882ddd…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-04.md) |
| ADV-01 | High | 8.0 | filed 2026-12-05 | `7f487a4ba774c403…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-01.md) |
| ADV-05 | High | 7.7 | queued (GitHub allows 5 reports per day) | `3880808bfd9a65d2…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-05.md) |
| ADV-08 | Medium | 6.5 | queued (GitHub allows 5 reports per day) | `b20e86168d58a0f1…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-08.md) |
| ADV-12 | Medium | 6.3 | queued (GitHub allows 5 reports per day) | `9db46f79eedcf00b…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-12.md) |
| ADV-15 | Medium | 5.4 | queued (GitHub allows 5 reports per day) | `d0c09e7f448299c0…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-15.md) |
| ADV-09 | Medium | 5.3 | queued (GitHub allows 5 reports per day) | `f196807b8fe38289…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-09.md) |
| ADV-11 | Medium | 5.0 | queued (GitHub allows 5 reports per day) | `e463622db335d305…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-11.md) |
| ADV-10 | Medium | 4.7 | queued (GitHub allows 5 reports per day) | `ae1fbebb36254299…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-10.md) |
| ADV-17 | Medium | 4.4 | queued (GitHub allows 5 reports per day) | `09697d0e0cbb1f6a…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-17.md) |
| ADV-18 | Medium | 4.4 | queued (GitHub allows 5 reports per day) | `2c407d1513873fbf…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-18.md) |
| ADV-14 | Medium | 4.3 | queued (GitHub allows 5 reports per day) | `e98a41a38101f9bb…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-14.md) |
| ADV-16 | Medium | 4.3 | queued (GitHub allows 5 reports per day) | `62eb4f780a6dfd47…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-16.md) |
| ADV-02 | Medium | 4.0 | queued (GitHub allows 5 reports per day) | `aecb983db3c093fc…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-02.md) |
| ADV-13 | Low | 2.7 | queued (GitHub allows 5 reports per day) | `a1ffdc4b6efe586b…` | [private](https://github.com/Eris-Margeta/dokploy-trinity-review/blob/trinity/fable-20261204/trinity/disclosure/ADV-13.md) |

## Public issues (reliability, no security impact)

Each issue includes the failing test.

| ref | issue | title |
|---|---|---|
| D-01 | [#6235](https://github.com/Dokploy/dokploy/issues/6235) | Web-server restore deletes the Dokploy data directory before validating the backup archive |
| D-03 | [#6236](https://github.com/Dokploy/dokploy/issues/6236) | MySQL/MariaDB restore reports success when download, decrypt or gunzip fails |
| D-02 | [#6237](https://github.com/Dokploy/dokploy/issues/6237) | Volume-backup retention deletes the wrong backups when one volume name is a prefix of another |
| D-04 | [#6238](https://github.com/Dokploy/dokploy/issues/6238) | libsql backup exits 0 when tar fails, so an empty archive is counted as a good backup |
| D-07 | [#6239](https://github.com/Dokploy/dokploy/issues/6239) | Scheduled backups keep the database password from when the job was scheduled |
| D-08 | [#6240](https://github.com/Dokploy/dokploy/issues/6240) | Concurrent web-server backups write to the same /tmp/database.sql |
| C-03 | [#6241](https://github.com/Dokploy/dokploy/issues/6241) | Application deleted during its build still gets its swarm service created |
| C-04 | [#6242](https://github.com/Dokploy/dokploy/issues/6242) | "Kill build" interrupts every docker build/compose process on the host |
| C-01 | [#6243](https://github.com/Dokploy/dokploy/issues/6243) | Preview deploy stays 'running' (or a live build is marked 'error') when the PR comment call fails |
| C-02 | [#6244](https://github.com/Dokploy/dokploy/issues/6244) | Preview deployment stays 'running' after a restart mid-job |
| D-05 | [#6245](https://github.com/Dokploy/dokploy/issues/6245) | Docker registry webhook never matches image tags of 1-5 digits |

## Disclosure

- 2026-12-04: the findings summary was sent to Dokploy by e-mail. No exploit details were included, and there was no reply.
- 2026-12-05: 5 security reports filed, the 11 public issues filed, and this page published.
- 2027-03-05: any report still unfixed will be published in full here.
