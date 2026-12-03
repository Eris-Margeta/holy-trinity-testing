# Best practices

What we do, in the order it tends to matter. These are practices, not
guarantees: they come from applying the method to one storage engine, and your
results depend on your models and your code.

## Choosing and scoping

**1. Spend it where failure is silent.** Model the code where a mistake means
lost data or a wrong acknowledgement that nobody notices for months. Leave the
rest to ordinary tests.

**2. One surface at a time.** Finish the loop (model, counter-example, failing
test, fix, re-check, gate) before starting the next model. Ten half-finished
models protect nothing.

**3. Write the promise as a sentence first.** "An acknowledged put is never
collected." If the team cannot agree on the sentence, the model is premature
and the disagreement is your first finding.

**4. Model small.** Two processes, two objects, a few time steps. Most of our
counter-examples appeared within a few hundred states. Raise the bounds only
when a small model is green and you have a reason to doubt it.

## Writing models

**5. Name the code in the header.** File, function, commit. A model that does
not say what it models will drift, and nobody will know when it stopped being
true.

**6. Make every environment assumption a switch.** fsync can fail; a write can
be torn; a directory entry is not durable until the directory is synced; clocks
disagree. Each is a boolean in the config, not a belief in someone's head.

**7. Always keep a steady configuration.** No faults, must be green. When it
is not, the model is wrong, and you learn that before you blame the code.

**8. Keep a configuration that mirrors the code as shipped.** Switches set
exactly as production behaves (`_Code`). That is the row that tells you about
today's release.

**9. Use one name per property, everywhere.** The invariant in the model, the
row in `expected.tsv`, the entry in `HOLES.md` and the test all say
`AckedNeverCollected`. Searching for it should find the whole story.

**10. Keep Lean plain.** One file per topic, core Lean, no build system until
you need one. `#print axioms` for every theorem; fail the gate on `sorryAx`.
Each theorem names the function it abstracts.

**11. Pin tool versions.** Especially Bend 2, which is young. Write the
versions next to the commands. A model that only checks on someone's laptop is
a liability.

## Handling counter-examples

**12. A counter-example is a question.** Reproduce it on the real code before
calling it a bug: a test, a crash image built by hand, a syscall trace. Models
overstate; the real condition is often narrower, and the narrower condition is
what you fix.

**13. If the model was wrong, say so in writing.** Fix the model and record
what it got wrong. That note is worth as much as a hole: it is knowledge about
the code that existed nowhere.

**14. Never weaken a property to go green.** Either the code changes, or the
assumption that makes the property hold is written down, given the status
`assumption`, and then enforced or documented as a requirement.

**15. Turn assumptions into checked preconditions.** "A small write
lands whole or not at all" was an unstated assumption in our code. It became a
documented requirement and a check at open time. An assumption the code verifies is no longer an assumption.

## Tests and fixes

**16. Failing test first, committed red.** In the project's own language,
replaying the trace. The red commit proves the test can fail; the next commit
proves the fix works.

**17. Put the hole id in the test.** `trinity H-05` in the test name or its
first comment. Years later someone will want to delete that odd test; the id
tells them why they should not.

**18. Test the fix from both sides.** The counter-example no longer happens,
*and* the feature still works. A collector that never collects passes the
first test.

**19. Flip the gate in the same commit as the fix.** `expected.tsv` goes from
`cex:Name` to `green`, with the control row added, together with the code
change. History then shows cause and effect in one place.

## Keeping it honest

**20. Every green row has a negative control.** A broken config, a law that
must be false, a mutated vector. A gate that cannot fail proves nothing, and
models get "simplified" over time until they cannot.

**21. Keep pre-fix behaviour as a permanent config.** `_NoRevoke`, `_Unfixed`.
It must keep producing the counter-example. If it turns green, either the
model lost its teeth or the property changed meaning.

**22. Keep residual gaps visible.** When a window is accepted by design, keep
it as a `_Gap` config that reports its counter-example, and say so in the
ledger. Do not delete what you decided to live with.

**23. Generate or check the holes index.** Ours went stale: entries marked
fixed, the index still saying open. `npx holy-trinity-testing check` compares
the two.

**24. Tie executable models to the code with a prediction table.** The model
prints its predictions; a test replays them on the real program; CI diffs the
two tables byte for byte. Model and code cannot drift apart unnoticed.

**25. One command runs everything.** All gates and all tests that carry hole
ids. Put it in CI on every change to the modelled code.

## Reporting

**26. Say what was not modelled.** Bounds, missing faults, simplifications.
The reader will otherwise assume more than you checked.

**27. Say "not measured" when it was not.** A number you did not measure does
not belong in the report. Neither does "this would never have been found by
tests": you rarely know that.

**28. Make no claim beyond the result.** Green means: no counter-example within
these bounds, for this abstraction. That is worth a great deal, and it is all
it means.
