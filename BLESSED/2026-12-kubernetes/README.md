<!-- blessed-reveal v2: generated from the state file by the daily job; edit the state, not this page -->
# Kubernetes, December 2026

| | |
|---|---|
| Target | [Kubernetes](https://github.com/kubernetes/kubernetes), container orchestration |
| Version | v1.37.3, commit `f81a9c5f95912fd97b7c8aa4966301aeae84a253` |
| Plugins in scope | [Kyverno](https://github.com/kyverno/kyverno) v1.20.0 (`f666af06`), [cert-manager](https://github.com/cert-manager/cert-manager) v1.21.3 (`925c2228`), [Cilium](https://github.com/cilium/cilium) v1.20.5 (`15012141`) |
| Reviewed | 2026-12-05 to 2026-12-06, holy-trinity-testing (legs that ran: TLA+, Lean 4, Bend 2) |
| Reviewer | Eris Margeta Kurdali ([@Eris-Margeta](https://github.com/Eris-Margeta)), TEJL |
| Status | 2 of 2 security reports submitted, 0 fixed upstream (0 released), 0 published here; details stay under embargo until the vendor publishes or 90 days after filing |

## Security reports

Each report goes to its maintainers through the channel that project asks for. A seal is the SHA-256 of the exact text that was sent: it reveals nothing, and the commit that added it shows that the text existed on that date. Only texts that were actually sent are sealed. Details are published only after a fix ships or the embargo ends. This page is updated by a daily job.

To check a published report against its seal, save it as `<report>.md` in this folder and run:

```bash
sha256sum -c FINDINGS.sha256 --ignore-missing
```

| report | project | filed | submitted | fixed | embargo ends | severity | CVSS | sha256 |
|---|---|---|---|---|---|---|---|---|
| R-01 | Kubernetes | 2026-12-06 | yes | no public fix yet | 2027-03-06 | — | — | `879b13fc8adb7d82b0cd94aa1ddeea9a5df224e30cc37c0b8ea73650e5c84948` |
| R-04 | Kyverno | 2026-12-06 | yes | no public fix yet | 2027-03-06 | — | — | `2447133bd91d8fda3f879c870b027be24db284485c1fc32e3d46472a97f99814` |

## Public issues (reliability, no security impact)

Each issue includes the failing test. Its text is sealed too (`FINDINGS.sha256`); state is read from GitHub by the daily job.

3 filed, 0 fixed, 3 open.

| ref | issue | title | state | sha256 |
|---|---|---|---|---|
| R-03 | [kubernetes#144705](https://github.com/kubernetes/kubernetes/issues/144705) | Foreground deletion removes the owner while a dependent with blockOwnerDeletion=true still exists (dependent watch lag) | open | `14cedd87f56f2b847ebc5420b1cc428e5622d93ea9d4bb668c9b0ea680af8a40` |
| R-05 | [cert-manager#9695](https://github.com/cert-manager/cert-manager/issues/9695) | Certificate reports Ready=True while only the temporary self-signed certificate is in the Secret (with issue-temporary-certificate annotation) | open | `786d8bda49c21fa4f7a5c5ff73680ce201e2e7c9c9665686ecfb181bd5069682` |
| R-06 | [cert-manager#9696](https://github.com/cert-manager/cert-manager/issues/9696) | Issuer podTemplate labels override the ACME identity labels of the HTTP-01 solver pod | open | `418f4fe0fd8f7160e4ac43f7f63f202c6a7dccb07796fc2a17d59a8c82b1205b` |

## Disclosure

- 2026-12-06: report texts sealed (private record, timestamped with OpenTimestamps).
- 2026-12-06: the Kyverno report submitted through GitHub private vulnerability reporting, the Kubernetes report submitted privately; the three public issues filed.
- 2026-12-15: seals of the sent texts published here.
- Every report's embargo ends 90 days after its own filing date, or on the date the vendor sets.
