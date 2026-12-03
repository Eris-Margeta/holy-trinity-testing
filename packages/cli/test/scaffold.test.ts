import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ALL_TARGETS, END, planAgent, START, upsertBlock } from "../src/agent.js";
import { checkPairs, parseExpected } from "../src/check.js";
import { main } from "../src/cli.js";
import { detect } from "../src/detect.js";
import { checkHoles } from "../src/holes.js";
import { planScaffold, renderPlan, writePlanned } from "../src/scaffold.js";
import { BUTTON_TSX, cleanup, fixture, STORAGE_RS } from "./helpers.js";

const STORAGE_REPO = { "Cargo.toml": "[package]\n", "src/storage/wal.rs": STORAGE_RS };

function run(argv: string[]): { code: number; text: string } {
  const lines: string[] = [];
  const code = main(argv, (s) => lines.push(s));
  return { code, text: lines.join("\n") };
}

test("init scaffolds the trinity directory", () => {
  const root = fixture(STORAGE_REPO);
  try {
    const { code, text } = run(["init", "--cwd", root]);
    assert.equal(code, 0);
    assert.match(text, /GOOD FIT/);
    for (const f of [
      "PLAN.md", "HOLES.md", "README.md", "expected.tsv", "tla/Starter.tla", "tla/Starter.cfg",
      "tla/Starter_Broken.cfg", "lean/Starter.lean", "lean/Starter_Broken.lean", "bend/Starter.bend",
      "bend/Starter_Broken.bend", "ci/github-actions.yml",
    ]) {
      assert.ok(existsSync(join(root, "trinity", f)), `trinity/${f} should exist`);
    }
    const plan = readFileSync(join(root, "trinity", "PLAN.md"), "utf8");
    assert.match(plan, /`src\/storage` \(strong, score \d+\)/);
    assert.match(plan, /Suggested first tool: \*\*TLA\+\*\*/);
    assert.match(plan, /Test command: `cargo test`/);
  } finally {
    cleanup(root);
  }
});

test("the scaffolded gate file and holes ledger are valid", () => {
  const root = fixture(STORAGE_REPO);
  try {
    run(["init", "--cwd", root]);
    const gate = parseExpected(readFileSync(join(root, "trinity", "expected.tsv"), "utf8"));
    assert.deepEqual(gate.errors, []);
    assert.equal(gate.rows.length, 6);
    for (const row of gate.rows) {
      assert.ok(existsSync(join(root, "trinity", row.spec)), row.spec);
      if (row.config) assert.ok(existsSync(join(root, "trinity", row.config)), row.config);
    }
    assert.ok(gate.rows.some((r) => r.expected.startsWith("cex:")), "scaffold ships a negative control");
    assert.deepEqual(checkPairs(gate.rows), [], "every green row of the scaffold has a pair");
    assert.deepEqual(checkHoles(readFileSync(join(root, "trinity", "HOLES.md"), "utf8")).problems, []);
  } finally {
    cleanup(root);
  }
});

test("--dry-run writes nothing", () => {
  const root = fixture(STORAGE_REPO);
  try {
    const { code, text } = run(["init", "--cwd", root, "--dry-run"]);
    assert.equal(code, 0);
    assert.match(text, /would create\s+trinity\/PLAN\.md/);
    assert.match(text, /Dry run: nothing was written/);
    assert.equal(existsSync(join(root, "trinity")), false);
    run(["agent", "--cwd", root, "--dry-run"]);
    assert.equal(existsSync(join(root, ".claude")), false);
    assert.equal(existsSync(join(root, "AGENTS.md")), false);
  } finally {
    cleanup(root);
  }
});

test("existing files are kept unless --force", () => {
  const root = fixture({ ...STORAGE_REPO, "trinity/HOLES.md": "my own ledger\n" });
  try {
    const first = run(["init", "--cwd", root]);
    assert.match(first.text, /kept \(exists\)\s+trinity\/HOLES\.md/);
    assert.match(first.text, /Use --force/);
    assert.equal(readFileSync(join(root, "trinity", "HOLES.md"), "utf8"), "my own ledger\n");

    const again = run(["init", "--cwd", root]);
    assert.match(again.text, /unchanged\s+trinity\/README\.md/);
    assert.doesNotMatch(again.text, /created/);

    const forced = run(["init", "--cwd", root, "--force"]);
    assert.match(forced.text, /overwritten\s+trinity\/HOLES\.md/);
    assert.match(readFileSync(join(root, "trinity", "HOLES.md"), "utf8"), /^# Holes/);
  } finally {
    cleanup(root);
  }
});

test("a poor fit scaffolds nothing unless asked", () => {
  const root = fixture({ "src/Button.tsx": BUTTON_TSX });
  try {
    const { code, text } = run(["init", "--cwd", root]);
    assert.equal(code, 0);
    assert.match(text, /NOT A GOOD FIT/);
    assert.match(text, /Nothing was scaffolded/);
    assert.equal(existsSync(join(root, "trinity")), false);

    run(["init", "--cwd", root, "--area", "src/billing"]);
    const plan = readFileSync(join(root, "trinity", "PLAN.md"), "utf8");
    assert.match(plan, /`src\/billing`/);
    assert.match(plan, /added by hand with --area/);
  } finally {
    cleanup(root);
  }
});

test("the CI workflow goes to .github/workflows when that directory exists", () => {
  const root = fixture({ ...STORAGE_REPO, ".github/workflows/ci.yml": "name: ci\n" });
  try {
    const paths = planScaffold(root, detect(root)).map((f) => f.path);
    assert.ok(paths.includes(".github/workflows/trinity.yml"));
    assert.ok(!paths.includes("trinity/ci/github-actions.yml"));
  } finally {
    cleanup(root);
  }
});

test("writePlanned reports each status", () => {
  const root = fixture({ "a.txt": "same", "b.txt": "old" });
  try {
    const files = [
      { path: "a.txt", content: "same" }, { path: "b.txt", content: "new" }, { path: "c/d.txt", content: "x" },
    ];
    const kept = writePlanned(root, files, { dryRun: false, force: false });
    assert.deepEqual(kept.map((r) => r.status), ["unchanged", "skip-exists", "create"]);
    assert.equal(readFileSync(join(root, "b.txt"), "utf8"), "old");
    const forced = writePlanned(root, files, { dryRun: false, force: true });
    assert.deepEqual(forced.map((r) => r.status), ["unchanged", "overwrite", "unchanged"]);
    assert.equal(readFileSync(join(root, "b.txt"), "utf8"), "new");
  } finally {
    cleanup(root);
  }
});

test("renderPlan says so when nothing fits", () => {
  const root = fixture({ "src/Button.tsx": BUTTON_TSX });
  try {
    assert.match(renderPlan(detect(root)), /not a good fit here/);
  } finally {
    cleanup(root);
  }
});

test("agent writes a tailored skill, a prompt, and merges AGENTS.md", () => {
  const root = fixture({ ...STORAGE_REPO, "AGENTS.md": "# Agents\n\nOur own rules.\n" });
  try {
    const { code } = run(["agent", "--cwd", root]);
    assert.equal(code, 0);
    const skill = readFileSync(join(root, ".claude/skills/holy-trinity/SKILL.md"), "utf8");
    assert.match(skill, /^---\nname: holy-trinity\ndescription: /);
    assert.match(skill, /## This repository/);
    assert.match(skill, /`src\/storage` \(strong/);
    assert.match(skill, /Test command: `cargo test`/);
    assert.match(readFileSync(join(root, "trinity/AGENT-PROMPT.md"), "utf8"), /assess fit/i);

    const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
    assert.ok(agents.startsWith("# Agents\n\nOur own rules.\n"), "user content is preserved");
    assert.ok(agents.includes(START) && agents.includes(END));

    // Running again replaces the marked block instead of appending a second one.
    writeFileSync(join(root, "AGENTS.md"), `${agents}\nA later rule.\n`);
    run(["agent", "--cwd", root]);
    const again = readFileSync(join(root, "AGENTS.md"), "utf8");
    assert.equal(again.split(START).length, 2);
    assert.ok(again.endsWith("\nA later rule.\n"));
  } finally {
    cleanup(root);
  }
});

test("agent tells the agent when nothing fits, and honours --only", () => {
  const root = fixture({ "src/Button.tsx": BUTTON_TSX });
  try {
    const plan = planAgent(root, detect(root), ALL_TARGETS);
    assert.match(plan.files[0].content, /not a good fit/);
    const { text } = run(["agent", "--cwd", root, "--only", "prompt"]);
    assert.match(text, /trinity\/AGENT-PROMPT\.md/);
    assert.equal(existsSync(join(root, ".claude")), false);
    assert.equal(existsSync(join(root, "AGENTS.md")), false);
  } finally {
    cleanup(root);
  }
});

test("upsertBlock handles empty, fresh and existing files", () => {
  assert.equal(upsertBlock(null, "x"), `${START}\nx\n${END}\n`);
  assert.equal(upsertBlock("# A\n", "x"), `# A\n\n${START}\nx\n${END}\n`);
  assert.equal(upsertBlock(`# A\n\n${START}\nold\n${END}\ntail\n`, "new"), `# A\n\n${START}\nnew\n${END}\ntail\n`);
});
