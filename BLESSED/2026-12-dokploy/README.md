<!-- blessed-reveal v2: generated from the state file by the daily job; edit the state, not this page -->
# Dokploy, December 2026

| | |
|---|---|
| Target | [Dokploy](https://github.com/Dokploy/dokploy), open-source self-hosted PaaS |
| Reviewed | 2026-12-04, holy-trinity-testing |
| Reviewer | Eris Margeta Kurdali ([@Eris-Margeta](https://github.com/Eris-Margeta)), TEJL |
| Status | 18 of 18 security reports submitted, 1 fixed upstream (1 released), 0 published here; details stay under embargo until the vendor publishes or 90 days after filing |

## Security reports

The reports went to the maintainers privately, through GitHub private vulnerability reporting, as Dokploy's SECURITY.md asks. A seal is the SHA-256 of a report's exact text: it reveals nothing, and the commit that added it shows that the report existed on that date. A report's severity, CVSS and advisory are shown once the vendor has published a fix, or once that report's 90-day embargo has ended. "Fixed upstream" means the fix is in the vendor's public code and we verified it; "released" means it is in a release. This page is updated by a daily job.

To check a published report against its seal, save it as `<report>.md` in this folder and run:

```bash
sha256sum -c FINDINGS.sha256 --ignore-missing
```

The "private" links go to the evidence repository, which only its collaborators can open.

| report | filed | submitted | fixed | embargo ends | severity | CVSS | sha256 | evidence |
|---|---|---|---|---|---|---|---|---|
| ADV-01 | 2026-12-05 | yes | no public fix yet | 2027-03-05 | — | — | `7f487a4ba774c4037f3b6c5d9df7b759c34d3e5acbfbc6f128b30a8f2e042083` | — |
| ADV-02 | 2026-12-09 | yes | no public fix yet | 2027-03-09 | — | — | `aecb983db3c093fcd5676557f14874495d4a4f6f81733361de6ccccc6e8f047a` | — |
| ADV-03 | 2026-12-05 | yes | no public fix yet | 2027-03-05 | — | — | `69c64f5ccf48804d9defd29868f8dcc7acfad581915bf6007ef661ce287e9546` | — |
| ADV-04 | 2026-12-05 | yes | no public fix yet | 2027-03-05 | — | — | `37ffec0a5a882ddd7ffa7ed8f5ce33188126d4f68351b284811be8ae89a5ab93` | — |
| ADV-05 | 2026-12-07 | yes | no public fix yet | 2027-03-07 | — | — | `3880808bfd9a65d2b860da488cc5fbc7f38229c01133eeab6ff98e04c82ea06b` | — |
| ADV-06 | 2026-12-05 | yes | no public fix yet | 2027-03-05 | — | — | `37ce46dac82c5fc1e454b87fc9c798e9791ade4a0ab556090229d417de9ed8eb` | — |
| ADV-07 | 2026-12-05 | yes | no public fix yet | 2027-03-05 | — | — | `8847b40485f24f2814f5806e95d92047c9d0540b0a3a9fb6347f1201184f9572` | — |
| ADV-08 | 2026-12-07 | yes | no public fix yet | 2027-03-07 | — | — | `b20e86168d58a0f13dd6805bce4b38aa42065dd39b5e22082ad99d058572f705` | — |
| ADV-09 | 2026-12-07 | yes | yes: fixed in v0.31.13 (verified by our test) | 2027-03-07 | — | — | `f196807b8fe382890f62865708df69bf775308ba7f5ca6ba06a64aeb5fdd4a80` | — |
| ADV-10 | 2026-12-08 | yes | no public fix yet | 2027-03-08 | — | — | `ae1fbebb36254299a8f37a6901f83132bdb9501df22193abced2f2a11c8eaf2b` | — |
| ADV-11 | 2026-12-08 | yes | no public fix yet | 2027-03-08 | — | — | `e463622db335d305229bb0d09e848f0a94da741527dfed794d00a8d83219f4ce` | — |
| ADV-12 | 2026-12-07 | yes | no public fix yet | 2027-03-07 | — | — | `9db46f79eedcf00beea7fbc91365f173c819a57a1086b0c5f0d5b526ba7b2f31` | — |
| ADV-13 | 2026-12-09 | yes | no public fix yet | 2027-03-09 | — | — | `a1ffdc4b6efe586bf91418601cdbdb7cd5ed00ed2186cfd9abcb66c732e90c93` | — |
| ADV-14 | 2026-12-08 | yes | no public fix yet | 2027-03-08 | — | — | `e98a41a38101f9bb70247df1c6bab296338c7aea01b0a06fde89a3079b1f2abd` | — |
| ADV-15 | 2026-12-07 | yes | no public fix yet | 2027-03-07 | — | — | `d0c09e7f448299c018b5ac9b415267c9670e5142d84080466b904a423784ff76` | — |
| ADV-16 | 2026-12-08 | yes | no public fix yet | 2027-03-08 | — | — | `62eb4f780a6dfd471a21cc4cf2e0210ec80d4e9e62fe603430849b7be0d0596f` | — |
| ADV-17 | 2026-12-08 | yes | no public fix yet | 2027-03-08 | — | — | `09697d0e0cbb1f6a52136e570cace4cac728f63fff55c69c7f13b167015c5516` | — |
| ADV-18 | 2026-12-09 | yes | no public fix yet | 2027-03-09 | — | — | `2c407d1513873fbf7546554281d9f429c8ae487bc4eaa110474ddd14c3621a25` | — |

## Public issues (reliability, no security impact)

Each issue includes the failing test. State is read from GitHub by the daily job.

11 filed, 11 fixed, 0 open.

| ref | issue | title | state |
|---|---|---|---|
| D-01 | [#6235](https://github.com/Dokploy/dokploy/issues/6235) | Web-server restore deletes the Dokploy data directory before validating the backup archive | fixed: [PR #6246](https://github.com/Dokploy/dokploy/pull/6246), merged 2026-12-14, released in v0.31.13 |
| D-03 | [#6236](https://github.com/Dokploy/dokploy/issues/6236) | MySQL/MariaDB restore reports success when download, decrypt or gunzip fails | fixed: [PR #6255](https://github.com/Dokploy/dokploy/pull/6255), merged 2026-12-14, released in v0.31.13 |
| D-02 | [#6237](https://github.com/Dokploy/dokploy/issues/6237) | Volume-backup retention deletes the wrong backups when one volume name is a prefix of another | fixed: [PR #6251](https://github.com/Dokploy/dokploy/pull/6251), merged 2026-12-24, released in v0.32.0 |
| D-04 | [#6238](https://github.com/Dokploy/dokploy/issues/6238) | libsql backup exits 0 when tar fails, so an empty archive is counted as a good backup | fixed: [PR #6255](https://github.com/Dokploy/dokploy/pull/6255), merged 2026-12-14, released in v0.31.13 |
| D-07 | [#6239](https://github.com/Dokploy/dokploy/issues/6239) | Scheduled backups keep the database password from when the job was scheduled | fixed: [PR #6256](https://github.com/Dokploy/dokploy/pull/6256), merged 2026-12-14, released in v0.31.13 |
| D-08 | [#6240](https://github.com/Dokploy/dokploy/issues/6240) | Concurrent web-server backups write to the same /tmp/database.sql | fixed: [PR #6257](https://github.com/Dokploy/dokploy/pull/6257), merged 2026-12-14, released in v0.31.13 |
| C-03 | [#6241](https://github.com/Dokploy/dokploy/issues/6241) | Application deleted during its build still gets its swarm service created | fixed: [PR #6325](https://github.com/Dokploy/dokploy/pull/6325), merged 2026-12-14, released in v0.31.13 |
| C-04 | [#6242](https://github.com/Dokploy/dokploy/issues/6242) | "Kill build" interrupts every docker build/compose process on the host | fixed: [PR #6325](https://github.com/Dokploy/dokploy/pull/6325), merged 2026-12-14, released in v0.31.13 |
| C-01 | [#6243](https://github.com/Dokploy/dokploy/issues/6243) | Preview deploy stays 'running' (or a live build is marked 'error') when the PR comment call fails | fixed: [PR #6258](https://github.com/Dokploy/dokploy/pull/6258), merged 2026-12-14, released in v0.31.13 |
| C-02 | [#6244](https://github.com/Dokploy/dokploy/issues/6244) | Preview deployment stays 'running' after a restart mid-job | fixed: [PR #6272](https://github.com/Dokploy/dokploy/pull/6272), merged 2026-12-14, released in v0.31.13 |
| D-05 | [#6245](https://github.com/Dokploy/dokploy/issues/6245) | Docker registry webhook never matches image tags of 1-5 digits | fixed: [PR #6261](https://github.com/Dokploy/dokploy/pull/6261), merged 2026-12-24, released in v0.32.0 |

## Disclosure

- 2026-12-04: findings summary e-mailed to Dokploy, with no exploit details.
- 2026-12-05: the first security reports filed privately, the 11 public issues filed, the seals published.
- 2026-12-05 to 2026-12-09: all 18 security reports submitted through GitHub private vulnerability reporting.
- 2026-12-14: Dokploy merged fixes for 9 of the 11 public issues.
- 2026-12-14: ADV-09 fixed upstream (verified by our test), not yet released.
- Every report's embargo ends 90 days after its own filing date. Severity is shown once the vendor publishes or its embargo ends.
