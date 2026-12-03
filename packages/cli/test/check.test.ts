import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { classify, commandFor, matches, parseExpected, runCheck } from "../src/check.js";
import { main, parseArgs } from "../src/cli.js";
import { doctor, findTlaJar, formatDoctor, javaMajor, type Runner } from "../src/doctor.js";
import { checkHoles } from "../src/holes.js";
import { cleanup, fixture } from "./helpers.js";

test("parseExpected reads rows and reports bad lines", () => {
  const { rows, errors } = parseExpected(
    [
      "# comment", "",
      "tla/A.tla\ttla/A.cfg\tgreen",
      "tla/A.tla\ttla/A_Broken.cfg\tcex:NoLoss",
      "lean/P.lean\t-\tgreen",
      "bend/M.bend\t-\tcex:*",
      "tla/A.tla\t-\tgreen",
      "x.txt\t-\tgreen",
      "lean/P.lean\t-\tmaybe",
      "only two\tcolumns",
    ].join("\n"),
  );
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map((r) => r.tool), ["tla", "tla", "lean", "bend"]);
  assert.equal(rows[2].config, null);
  assert.equal(errors.length, 4);
  assert.match(errors[0], /line 7: a \.tla row needs a \.cfg/);
  assert.match(errors[3], /line 10: expected 3 TAB-separated columns/);
});

test("classify understands TLC output", () => {
  assert.equal(classify("tla", 0, "Model checking completed. No error has been found.\n"), "green");
  assert.equal(classify("tla", 12, "Error: Invariant AckedDataSurvivesCrash is violated.\n"), "cex:AckedDataSurvivesCrash");
  assert.equal(classify("tla", 13, "Error: Temporal properties were violated.\n"), "cex:Temporal");
  assert.equal(classify("tla", 11, "Error: Deadlock reached.\n"), "cex:Deadlock");
  assert.equal(classify("tla", 150, "Parsing or semantic analysis failed.\n"), "error");
});

test("classify understands Lean and Bend output", () => {
  assert.equal(classify("lean", 0, "'T.thm' depends on axioms: [propext]\n"), "green");
  assert.equal(classify("lean", 0, "'T.thm' depends on axioms: [sorryAx]\n"), "cex:sorry");
  assert.equal(classify("lean", 1, "P.lean:3:2: error: unsolved goals\n"), "cex:error");
  assert.equal(classify("bend", 0, "ALL PROOFS CHECK\n"), "green");
  assert.equal(classify("bend", 1, "SOME PROOFS FAIL\nLocation: torn_middle_stops_replay\n"), "cex:torn_middle_stops_replay");
  assert.equal(classify("bend", 1, "command not understood"), "error");
});

test("matches: exact, wildcard, and both directions of failure", () => {
  assert.ok(matches("green", "green"));
  assert.ok(matches("cex:NoLoss", "cex:NoLoss"));
  assert.ok(matches("cex:*", "cex:Anything"));
  assert.ok(!matches("green", "cex:NoLoss"), "a green model that breaks must fail");
  assert.ok(!matches("cex:NoLoss", "green"), "a negative control that goes green must fail");
  assert.ok(!matches("cex:NoLoss", "cex:Other"));
  assert.ok(!matches("cex:*", "error"));
});

test("commandFor runs each tool beside its spec", () => {
  const row = parseExpected("tla/A.tla\ttla/A.cfg\tgreen\nlean/P.lean\t-\tgreen").rows;
  const tla = commandFor(row[0], "/r/trinity", "/jars/tla2tools.jar", "/tmp/m0");
  assert.equal(tla.cmd, "java");
  assert.equal(tla.cwd, join("/r/trinity", "tla"));
  assert.ok(tla.args.includes("tlc2.TLC") && tla.args.includes("/jars/tla2tools.jar"));
  assert.equal(tla.args[tla.args.length - 1], "A.tla");
  const lean = commandFor(row[1], "/r/trinity", null, "/tmp/m1");
  assert.deepEqual([lean.cmd, lean.args], ["lean", ["P.lean"]]);
});

test("check --dry-run lists commands, missing files fail", () => {
  const root = fixture({
    "trinity/expected.tsv": "tla/A.tla\ttla/A.cfg\tgreen\nlean/Gone.lean\t-\tgreen\n",
    "trinity/tla/A.tla": "", "trinity/tla/A.cfg": "",
  });
  try {
    const { results } = runCheck({ dir: join(root, "trinity"), root, only: null, skipMissing: false, dryRun: true });
    assert.match(results[0].note, /would run: java .*tlc2\.TLC/);
    assert.equal(results[1].ok, false);
    assert.match(results[1].note, /file not found: lean\/Gone\.lean/);
    assert.equal(runCheck({ dir: root, root, only: null, skipMissing: false, dryRun: true }).errors.length, 1);
  } finally {
    cleanup(root);
  }
});

test("checkHoles: index and entries must agree", () => {
  const good = [
    "| ID | Found by | Status | Severity | One line |", "|---|---|---|---|---|",
    "| H-01 | tla/A_Broken.cfg (NoLoss) | fixed | high | lost write |",
    "| H-02 | lean/P.lean | open | low | off by one |",
    "", "## H-01 - lost write", "", "**FIXED** in abc123", "", "## H-02 - off by one", "**OPEN**",
  ].join("\n");
  assert.deepEqual(checkHoles(good).problems, []);

  const stale = good.replace("| fixed | high", "| open | high");
  assert.deepEqual(checkHoles(stale).problems, ["H-01: index says open, entry says fixed"]);

  const orphan = `${good}\n\n## H-03 - new\n**OPEN**\n`;
  assert.deepEqual(checkHoles(orphan).problems, ["H-03: has an entry but no row in the index"]);

  const missing = good.replace(/## H-02[\s\S]*$/, "");
  assert.deepEqual(checkHoles(missing).problems, ['H-02: in the index but has no "## H-02" entry']);

  assert.deepEqual(checkHoles("<!--\n| H-09 | x | open | low | y |\n## H-09 - t\n-->").problems, []);
});

test("doctor reports found and missing tools with hints", () => {
  const root = fixture({ "trinity/tools/tla2tools.jar": "jar" });
  try {
    const run: Runner = (cmd) =>
      cmd === "java" ? { ok: true, output: 'openjdk version "21.0.2" 2024-01-16' }
        : cmd === "lean" ? { ok: true, output: "Lean (version 4.22.0, x86_64)" }
          : { ok: false, output: "" };
    const statuses = doctor(root, run, {});
    const by = Object.fromEntries(statuses.map((s) => [s.id, s]));
    assert.ok(by.java.found && by.tlc.found && by.lean.found);
    assert.ok(!by.bend.found && !by.bend.required);
    const text = formatDoctor(statuses);
    assert.match(text, /ok\s+Java \(runs TLC\): version 21/);
    assert.match(text, /absent\s+Bend 2: not found\n\s+See https:\/\/github\.com\/HigherOrderCO\/Bend/);
    assert.match(text, /Core tools found/);

    const none = doctor(root, () => ({ ok: false, output: "" }), {});
    assert.match(formatDoctor(none), /MISSING\s+Java/);
    assert.equal(findTlaJar(root, { TLA2TOOLS_JAR: join(root, "nope.jar") }), join(root, "trinity", "tools", "tla2tools.jar"));
  } finally {
    cleanup(root);
  }
});

test("javaMajor parses old and new version strings", () => {
  assert.equal(javaMajor('openjdk version "17.0.9" 2023-10-17'), 17);
  assert.equal(javaMajor('java version "1.8.0_392"'), 8);
  assert.equal(javaMajor("garbage"), null);
});

test("argument parsing and exit codes", () => {
  const a = parseArgs(["init", "--dry-run", "--area", "src/a", "--area=src/b", "--cwd", "/x"]);
  assert.equal(a.command, "init");
  assert.ok(a.flags.has("dry-run"));
  assert.deepEqual(a.values.get("area"), ["src/a", "src/b"]);
  assert.deepEqual(parseArgs(["init", "--nope"]).errors, ["unknown option --nope"]);
  assert.deepEqual(parseArgs(["init", "--cwd"]).errors, ["--cwd needs a value"]);

  const out: string[] = [];
  assert.equal(main(["--help"], (s) => out.push(s)), 0);
  assert.match(out[0], /init[\s\S]*doctor[\s\S]*agent[\s\S]*check/);
  assert.equal(main(["frobnicate"], () => {}), 2);
  assert.equal(main(["init", "--nope"], () => {}), 2);
  assert.equal(main([], () => {}), 1);
  out.length = 0;
  main(["--version"], (s) => out.push(s));
  assert.match(out[0], /^\d+\.\d+\.\d+$/);
});

test("the packaged skill templates match the canonical skill/ directory", () => {
  const pkg = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const canonical = join(pkg, "..", "..", "skill");
  for (const f of ["SKILL.md", "AGENTS-section.md", "PROMPT.md"]) {
    assert.ok(existsSync(join(pkg, "templates", f)), `templates/${f} is packaged`);
    if (existsSync(canonical)) {
      assert.equal(readFileSync(join(pkg, "templates", f), "utf8"), readFileSync(join(canonical, f), "utf8"), f);
    }
  }
});
