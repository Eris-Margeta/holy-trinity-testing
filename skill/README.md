# The agent skill

Instructions that let a coding agent apply Holy Trinity Testing to a
repository. Three formats, one content:

| File | Use it with |
|---|---|
| [`SKILL.md`](SKILL.md) | Claude Code. Copy to `.claude/skills/holy-trinity-testing/SKILL.md` in your repository (or `~/.claude/skills/` for all of them). |
| [`AGENTS-section.md`](AGENTS-section.md) | Any agent that reads `AGENTS.md`. Paste the section into that file. |
| [`PROMPT.md`](PROMPT.md) | Anything else. Paste it into the conversation. |

## The easy way

```sh
npx holy-trinity-testing agent
```

writes all three into the current repository and appends a section describing
what a scan of *that* repository found: languages, test command, candidate
directories with reasons, and a suggested first tool and property for each.
`--dry-run` shows what it would write. Your existing `AGENTS.md` is kept; only
a marked block is added or replaced.

## What the skill makes an agent do

1. **Assess fit first**, and say "not a good fit" when that is the answer.
2. Pick **one** risky surface and state the promise in one sentence.
3. Model it small, with environment assumptions as switches.
4. Check, with a negative control for every passing result.
5. Reproduce any counter-example on the real code before calling it a bug.
6. Write the **failing test first**, then the fix.
7. Record the hole and update the gate.
8. Report what was and was not modelled, and claim nothing beyond it.

## Using it well

- Give the agent shell access and the tools (`npx holy-trinity-testing doctor`
  shows what is installed). Without the tools it can still write models, but
  it cannot check them, and the skill tells it to say so.
- Point it at a surface: "apply holy-trinity-testing to the commit path in
  `src/storage`". An agent asked to "verify the codebase" will spread thin.
- Read the model yourself. It is short by design. An agent can write a model
  that is green because it is too weak; the negative control is your check
  that it has teeth.
- Ask to see the failing test fail before the fix goes in.

These files are canonical here; `packages/cli/templates/` carries copies for
the npm package, kept in step by the CLI's build and checked by its tests.
