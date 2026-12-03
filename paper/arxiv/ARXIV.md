# arXiv submission sheet

Nothing has been submitted. This file lists what to enter and the steps the author has to do by hand.

## Files to upload

Upload the contents of this folder except this file (a `.zip` or `.tar.gz` of them is fine):

```
main.tex
main.bbl
figures/loop.pdf
figures/tejl-logo.pdf
```

- Engine: **pdfLaTeX**. Main file: `main.tex`. No BibTeX run is needed: the bibliography is in `main.bbl` and is read with `\input{main.bbl}`.
- Checked: compiles from a clean copy of these four files alone with pdfTeX 1.40.29 (TeX Live 2026), three passes, no errors, no overfull boxes, 8 pages (two-column, US Letter).
- Class `extarticle` (extsizes, 9pt, two-column). Packages used: fontenc, inputenc, amsmath, newtxtext, newtxmath, geometry, graphicx, booktabs, tabularx, array, fancyhdr, titlesec, caption, xcolor, hyperref. All are in a standard TeX Live.
- The source of Figure 1 is `../figures-src/loop.tex` (TikZ). It is not needed for the upload.

## Metadata

**Title**

Serving, deploying, and testing enterprise code in the generative AI era

**Authors**

Eris Margeta Kurdali

**Abstract** (plain text, under the 1920-character limit)

Language models now write a large share of new code and are also asked to write its tests. For stateful software (storage engines, databases, queues, ledgers, protocols) this is the wrong division of labour: the defects that matter live in interleavings, crash points and boundary conditions that nobody thinks to schedule, and every generated test is paid for in tokens. We argue that such code should be judged by mathematics. We describe a working method combining three tools: TLA+ with the TLC model checker for orderings, Lean 4 for decision rules that must hold for all inputs, and Bend 2 for executable models whose predictions are replayed against the real binaries. A counter-example is reproduced on the real code, pinned as a failing test, fixed, and kept as a regression gate. On one storage engine that already had unit and crash tests, the method found 11 defects, all now fixed: 8 by TLA+, 3 by Bend 2, none by Lean alone. The whole TLA+ suite (34 configurations, 549,737 distinct states) runs in 62.5 seconds on one machine. We give an explicit cost model comparing token-priced test generation with CPU-priced state-space search, label every estimate as an estimate, and show under which parameters a claim such as "one hundred times more checking for the same money" holds and under which it does not. We then describe, as practice and proposal rather than measured result, how the check artefacts should travel with a release through build, deployment gate and serving. We state the limits plainly: models are bounded, proofs cover abstractions, and we did not measure what a conventional test suite would have missed.

**Primary category**: `cs.SE` (Software Engineering)

**Cross-lists**: `cs.LO` (Logic in Computer Science). Optional: `cs.DC` (Distributed, Parallel, and Cluster Computing). The case study is a single-node storage engine with concurrent processes, so `cs.DC` fits only loosely; leave it out if in doubt.

**Comments**

8 pages, 1 figure, 5 tables. Method, examples and tooling: https://github.com/Eris-Margeta/holy-trinity-testing

**ACM classes** (optional): D.2.4; D.2.5; F.3.1

**MSC classes, report number, journal reference, DOI**: leave empty.

**Licence (suggestion)**: CC BY 4.0 (Creative Commons Attribution). It lets others share and reuse the paper with credit, and is the licence most journals accept later. The alternative is arXiv's own non-exclusive licence, which only lets arXiv distribute it. The choice cannot be changed for a version once it is announced. Note: the tejl logo in the PDF is a trademark; a CC licence on the text does not license the mark.

## Steps for the author

1. **Account.** Register at https://arxiv.org/user/register with name, e-mail and affiliation (tejl). Confirm the e-mail. Linking an ORCID iD is optional and helps.
2. **Endorsement.** A first submission to a `cs` category normally needs an endorsement. Start a submission and choose `cs.SE`; if arXiv asks for endorsement it shows a six-character endorsement code and a link. Send that code to someone who is an established arXiv author in `cs.SE` (or the wider `cs` archive) and ask them to endorse at https://arxiv.org/auth/endorse. An institutional e-mail address sometimes gives automatic endorsement; a private address usually does not. The cross-list categories do not need separate endorsement in most cases, but arXiv will say so if they do.
3. **Start the submission.** https://arxiv.org/submit, "Start a new submission". Confirm you are the author, choose the licence, choose primary category `cs.SE`, then add cross-list `cs.LO`.
4. **Upload.** Upload the four files listed above (keep the `figures/` folder). Choose pdfLaTeX if asked for the compiler, and `main.tex` as the main file. Wait for the automatic compile and open the PDF it produces: check 8 pages, the logo on page 1, the figure on page 3 and the references.
5. **Metadata.** Paste title, author, abstract and comments from this file. Do not use TeX commands in the abstract; "TLA+" as plain text is right.
6. **Preview and submit.** Read the preview page. Submit. arXiv shows a submission identifier (`submit/NNNNNNN`). Moderation usually takes one or two working days; announcements go out Sunday to Thursday evening (US Eastern time).
7. **After announcement.** Add the arXiv identifier and link to the repository README. For corrections, use "Replace" on the same entry; do not create a new submission.

## Things arXiv may ask about

- **Use of language models.** The paper states in its closing paragraph that language models were used in drafting. arXiv policy holds the author responsible for the whole content; a language model is not listed as an author.
- **Position or review papers in cs.** arXiv moderates position and review papers in computer science more strictly. This paper reports a method and measurements from one project, with a cost model, so it is submitted as a research/experience paper. If moderators reclassify it or ask for more, answer through the submission's user-support link.
- **The repository PDF.** `../holy-trinity-whitepaper.pdf` (the published paper, with print finish) is for readers and the repository. Do not upload it to arXiv; arXiv wants the TeX source.
