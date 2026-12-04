// Regression tests for the first external user report (0.1.1). Each block
// names the item it covers; the TLC cases use verbatim output from real TLC
// builds (test/fixtures/tlc/README.md).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  checkHeaders, checkPairs, classifyTla, formatCheck, matches, parseExpected, runCheck, type RowResult,
} from "../src/check.js";
import { main } from "../src/cli.js";
import { cleanup, fixture } from "./helpers.js";

const here = dirname(fileURLToPath(import.meta.url));
const FX = join(here, "..", "..", "test", "fixtures", "tlc");

function tlc(version: string, name: string): { code: number; out: string } {
  const codes = JSON.parse(readFileSync(join(FX, version, "exit-codes.json"), "utf8")) as Record<string, number>;
  return { code: codes[name], out: readFileSync(join(FX, version, `${name}.out`), "utf8") };
}
const cfg = (name: string) => readFileSync(join(FX, name), "utf8");

// 1. Liveness output in every form TLC prints it.
test("1: TLC 2026.11 'Temporal property X was violated.' names the property", () => {
  const r = tlc("2026.11", "live1");
  assert.equal(classifyTla(r.code, r.out, cfg("live1.cfg")).actual, "cex:Eventually3");
});

test("1: TLC 2026.11 plural 'Temporal properties A and B were violated.' names both", () => {
  const r = tlc("2026.11", "live2");
  const got = classifyTla(r.code, r.out, cfg("live2.cfg")).actual;
  assert.equal(got, "cex:Eventually3,Never");
  assert.ok(matches("cex:Eventually3", got) && matches("cex:Never", got));
  assert.ok(!matches("cex:Other", got));
});

test("1: TLC 1.7.4 unnamed 'Temporal properties were violated.' takes the name from a one-property config", () => {
  const r = tlc("1.7.4", "live1");
  assert.equal(classifyTla(r.code, r.out, cfg("live1.cfg")).actual, "cex:Eventually3");
  const r2 = tlc("1.7.4", "live2");
  assert.equal(classifyTla(r2.code, r2.out, cfg("live2.cfg")).actual, "cex:Temporal", "two properties: TLC does not say which");
});

test("1: synthetic is/was/were variants", () => {
  for (const line of ["Temporal property P is violated.", "Temporal property P was violated."]) {
    assert.equal(classifyTla(13, `Error: ${line}\n`, null).actual, "cex:P");
  }
  assert.equal(classifyTla(13, "Error: Temporal properties P, Q and R were violated.\n", null).actual, "cex:P,Q,R");
  assert.equal(classifyTla(13, "Error: Action property A was violated.\n", null).actual, "cex:A");
});

// 2. Exit codes, cross-checked with the text.
test("2: every real fixture classifies to the expected verdict, both TLC builds", () => {
  const want: Record<string, string> = {
    live1: "cex:Eventually3", inv: "cex:Inv", action: "cex:Down", deadlock: "cex:Deadlock",
    assume: "cex:Assumption", assert: "cex:Assert", parse: "error", badcfg: "error", green: "green",
  };
  const cfgOf: Record<string, string> = {
    live1: "live1.cfg", inv: "inv.cfg", action: "action.cfg", deadlock: "dl.cfg", assume: "dl.cfg",
    assert: "assert.cfg", parse: "bad.cfg", badcfg: "badcfg.cfg", green: "green.cfg",
  };
  for (const v of ["1.7.4", "2026.11"]) {
    for (const [name, verdict] of Object.entries(want)) {
      const r = tlc(v, name);
      assert.equal(classifyTla(r.code, r.out, cfg(cfgOf[name])).actual, verdict, `${v}/${name}`);
    }
  }
});

test("2: text and exit code must agree, otherwise error", () => {
  const inv = tlc("2026.11", "inv");
  const c = classifyTla(0, inv.out, null);
  assert.equal(c.actual, "error");
  assert.match(c.reason, /exit code 0 .*expected 12/);
  const green = tlc("2026.11", "green");
  assert.equal(classifyTla(12, green.out, null).actual, "error");
  assert.equal(classifyTla(null, green.out, null).actual, "error", "killed or timed out");
  assert.match(classifyTla(150, tlc("2026.11", "parse").out, null).reason, /150.*pars/i);
});

// 3. cex:<name> must be the named property; cex:* only as a marked wildcard.
test("3: cex:<name> needs that property; cex:* matches any and is marked", () => {
  assert.ok(!matches("cex:NoLoss", "cex:Temporal"));
  assert.ok(!matches("cex:NoLoss", "cex:Deadlock"));
  assert.ok(matches("cex:*", "cex:Deadlock"));
  const rows = parseExpected("a.tla\ta.cfg\tcex:*\n").rows;
  const out = formatCheck([{ row: rows[0], actual: "cex:Deadlock", ok: true, status: "pass", note: "", replays: [] }]);
  assert.match(out, /wildcard cex:\*/);
  assert.match(out, /1 matched only the wildcard/);
});

// 4. A skipped row is a skip, never a failure.
test("4: summary counts each row once; skips do not fail", () => {
  const rows = parseExpected("a.tla\ta.cfg\tgreen\nb.lean\t-\tgreen\nc.lean\t-\tcex:sorry\n").rows;
  const results: RowResult[] = [
    { row: rows[0], actual: "green", ok: true, status: "pass", note: "", replays: [] },
    { row: rows[1], actual: "skip", ok: true, status: "skip", note: "lean not installed", replays: [] },
    { row: rows[2], actual: "green", ok: false, status: "fail", note: "", replays: [] },
  ];
  assert.match(formatCheck(results), /1 as expected, 1 failed, 1 skipped\./);
  assert.match(formatCheck(results.slice(0, 2)), /1 as expected, 0 failed, 1 skipped\./);
});

test("4: check --skip-missing exits 0 when every row is skipped", () => {
  const root = fixture({
    "trinity/expected.tsv": "lean/P.lean\t-\tgreen\nlean/P_Broken.lean\t-\tcex:error\n",
    "trinity/lean/P.lean": "", "trinity/lean/P_Broken.lean": "",
  });
  try {
    const lines: string[] = [];
    const code = main(["check", "--cwd", root, "--skip-missing"], (s) => lines.push(s), { PATH: "/nonexistent" });
    assert.equal(code, 0, lines.join("\n"));
    assert.match(lines.join("\n"), /0 as expected, 0 failed, 2 skipped\./);
  } finally {
    cleanup(root);
  }
});

// 5. Every green row has a pair (a negative control).
test("5: a green row without a negative control is reported", () => {
  const { rows } = parseExpected([
    "tla/A.tla\ttla/A.cfg\tgreen", "tla/A.tla\ttla/A_Broken.cfg\tcex:X",
    "lean/P.lean\t-\tgreen", "lean/P_Broken.lean\t-\tcex:error",
    "bend/M.bend\t-\tgreen", "bend/Lonely.lean\t-\tgreen",
  ].join("\n"));
  const problems = checkPairs(rows);
  assert.equal(problems.length, 2, problems.join("\n"));
  assert.match(problems[0], /bend\/M\.bend.*no negative control/);
  assert.match(problems[1], /bend\/Lonely\.lean/);
});

test("5: check fails on an unpaired green row unless --pairs warn|off", () => {
  const root = fixture({ "trinity/expected.tsv": "lean/P.lean\t-\tgreen\n", "trinity/lean/P.lean": "" });
  try {
    const run = (extra: string[]) => {
      const lines: string[] = [];
      return { code: main(["check", "--cwd", root, "--dry-run", ...extra], (s) => lines.push(s)), out: lines.join("\n") };
    };
    const strict = run([]);
    assert.equal(strict.code, 1);
    assert.match(strict.out, /no negative control/);
    assert.equal(run(["--pairs", "warn"]).code, 0);
    assert.equal(run(["--pairs", "off"]).code, 0);
  } finally {
    cleanup(root);
  }
});

test("5: the shipped examples and the scaffold template have a pair for every green row", () => {
  const repo = join(here, "..", "..", "..", "..");
  for (const f of [
    "examples/bank-transfer/expected.tsv", "examples/lease-fencing/expected.tsv", "examples/plan-apply-gc/expected.tsv",
    "examples/wal-fsync-order/expected.tsv", "examples/wal-replay/expected.tsv", "packages/cli/templates/trinity/expected.tsv",
  ]) {
    const { rows, errors } = parseExpected(readFileSync(join(repo, f), "utf8"));
    assert.deepEqual(errors, [], f);
    assert.deepEqual(checkPairs(rows), [], f);
  }
});

// 6. The model header names a commit; code changed since then fails.
test("6: a header older than the last change of the modelled code fails; current passes", () => {
  const root = fixture({ "src/store.py": "v1\n", "trinity/expected.tsv": "" });
  const git = (...a: string[]) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim();
  try {
    git("init", "-q"); git("config", "user.email", "t@example.com"); git("config", "user.name", "t");
    git("add", "."); git("commit", "-qm", "one");
    const first = git("rev-parse", "--short", "HEAD");
    const spec = (hash: string) => `---- MODULE A ----\n(* MODELS: src/store.py:commit() at ${hash} *)\n====\n`;
    writeFileSync(join(root, "trinity", "A.tla"), spec(first));
    const rows = parseExpected("A.tla\tA.cfg\tgreen\n").rows;
    const dir = join(root, "trinity");
    assert.deepEqual(checkHeaders(dir, rows).problems, []);

    writeFileSync(join(root, "src", "store.py"), "v2\n");
    git("commit", "-qam", "two");
    const stale = checkHeaders(dir, rows);
    assert.equal(stale.problems.length, 1);
    assert.match(stale.problems[0], /A\.tla: header says src\/store\.py at [0-9a-f]+, but src\/store\.py changed since/);

    writeFileSync(join(dir, "A.tla"), spec("deadbee"));
    assert.match(checkHeaders(dir, rows).problems[0], /unknown commit deadbee/);
    writeFileSync(join(dir, "A.tla"), spec(git("rev-parse", "--short", "HEAD")).replace("src/store.py", "src/gone.py"));
    assert.match(checkHeaders(dir, rows).problems[0], /src\/gone\.py does not exist/);
    writeFileSync(join(dir, "A.tla"), "---- MODULE A ----\n====\n");
    assert.match(checkHeaders(dir, rows).warnings[0], /no MODELS: header/);
  } finally {
    cleanup(root);
  }
});

test("6: without git the header cannot be verified: a clear warning, not a pass in silence", () => {
  const root = fixture({ "trinity/A.tla": "(* MODELS: a.py:f at abc1234 *)\n", "a.py": "" });
  try {
    const res = checkHeaders(join(root, "trinity"), parseExpected("A.tla\tA.cfg\tgreen\n").rows, { PATH: "/nonexistent" });
    assert.deepEqual(res.problems, []);
    assert.match(res.warnings[0], /cannot verify .*git/);
  } finally {
    cleanup(root);
  }
});

// 7. Prediction tables come from the model, not from a hand-kept file.
test("7: table:<file> rows compare the model's printed table with the file, byte for byte", () => {
  const { rows, errors } = parseExpected("spec/T.bend\t-\ttable:predictions.txt\n");
  assert.deepEqual(errors, []);
  assert.equal(rows[0].table, "predictions.txt");
  const bad = parseExpected("spec/T.tla\tspec/T.cfg\ttable:p.txt\n");
  assert.match(bad.errors[0], /table: rows need an executable model/);
});

// 8. Replay tests run with the gate.
// The replay commands name this runtime by path: under bun there is no `node` next to it.
const RT = JSON.stringify(process.execPath);
test("8: replay columns run with check: pass command must pass, fail command must fail", () => {
  const root = fixture({
    "trinity/expected.tsv": `lean/P.lean\t-\tgreen\nlean/P_Broken.lean\t-\tcex:error\t${RT} -e "process.exit(0)"\t${RT} -e "process.exit(1)"\n`,
    "trinity/lean/P.lean": "", "trinity/lean/P_Broken.lean": "",
  });
  try {
    const dir = join(root, "trinity");
    const ok = runCheck({ dir, root, only: null, skipMissing: true, dryRun: false, env: { ...process.env, PATH: dirname(process.execPath) } });
    assert.deepEqual(ok.errors, []);
    assert.equal(ok.results[1].status, "skip", "lean is not installed in this env");
    assert.deepEqual(ok.results[1].replays.map((r) => [r.expect, r.ok]), [["pass", true], ["fail", true]]);

    writeFileSync(join(dir, "expected.tsv"), `lean/P_Broken.lean\t-\tcex:error\t${RT} -e "process.exit(1)"\t-\n`);
    const bad = runCheck({ dir, root, only: null, skipMissing: true, dryRun: false, env: { ...process.env, PATH: dirname(process.execPath) } });
    assert.equal(bad.results[0].status, "fail", "a failing replay fails the row even when the model is skipped");
    assert.match(formatCheck(bad.results), /replay .*expected to pass, exit 1/);
  } finally {
    cleanup(root);
  }
});
