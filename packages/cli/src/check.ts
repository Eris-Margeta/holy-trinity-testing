import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { findTlaJar } from "./doctor.js";

export type Tool = "tla" | "lean" | "bend";

export interface Row {
  line: number;
  spec: string;
  config: string | null;
  /** "green", "cex:<name>", "cex:*" (explicit wildcard) or "table:<file>". */
  expected: string;
  tool: Tool;
  /** For "table:<file>" rows: the file holding the model's printed table. */
  table: string | null;
  /** Optional 4th column: a replay test that must pass (the fix holds). */
  replayPass: string | null;
  /** Optional 5th column: a replay test that must fail (the hole is still reproduced on the unfixed code). */
  replayFail: string | null;
}

export interface ReplayResult {
  cmd: string;
  expect: "pass" | "fail";
  /** Exit code, or null when the command could not run or was killed. */
  code: number | null;
  ok: boolean;
  /** Last lines of output when the replay did not behave as declared. */
  note: string;
}

export interface RowResult {
  row: Row;
  /** What the tool reported: "green", "cex:<name>[,<name>...]", "table", "error", or "skip". */
  actual: string;
  ok: boolean;
  /** Exactly one per row: the summary counts each row once. */
  status: "pass" | "fail" | "skip";
  note: string;
  replays: ReplayResult[];
}

const CEX = /^cex:(\*|[\w.']+)$/;

export function parseExpected(text: string): { rows: Row[]; errors: string[] } {
  const rows: Row[] = [];
  const errors: string[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const cols = raw.split("\t").map((c) => c.trim());
    if (cols.length < 3 || cols.length > 5) {
      errors.push(`line ${i + 1}: expected 3 TAB-separated columns (plus up to 2 replay commands), found ${cols.length}`);
      return;
    }
    const [spec, config, expected] = cols;
    const opt = (c: string | undefined) => (c === undefined || c === "" || c === "-" ? null : c);
    const ext = extname(spec).toLowerCase();
    const tool: Tool | null = ext === ".tla" ? "tla" : ext === ".lean" ? "lean" : ext === ".bend" ? "bend" : null;
    if (!tool) {
      errors.push(`line ${i + 1}: unknown spec type "${spec}" (use .tla, .lean or .bend)`);
      return;
    }
    const table = expected.startsWith("table:") ? expected.slice("table:".length) : null;
    if (expected !== "green" && !CEX.test(expected) && !table) {
      errors.push(`line ${i + 1}: third column must be "green", "cex:<Name>", "cex:*" or "table:<file>", found "${expected}"`);
      return;
    }
    if (table !== null && (tool === "tla" || !table)) {
      errors.push(`line ${i + 1}: table: rows need an executable model (.bend or .lean) and a file name`);
      return;
    }
    if (tool === "tla" && opt(config) === null) {
      errors.push(`line ${i + 1}: a .tla row needs a .cfg file in the second column`);
      return;
    }
    rows.push({
      line: i + 1, spec, config: opt(config), expected, tool, table,
      replayPass: opt(cols[3]), replayFail: opt(cols[4]),
    });
  });
  return { rows, errors };
}

// ---------------------------------------------------------------------------
// TLC: text and exit code.
//
// TLC's documented exit codes (tlc2.output.EC.ExitStatus; checked against
// release 1.7.4 and the 2026.11 line, see test/fixtures/tlc):
export const TLC_EXIT: Record<number, string> = {
  0: "success",
  10: "assumption violated",
  11: "deadlock",
  12: "safety violation (invariant)",
  13: "liveness violation (temporal or action property)",
  14: "assertion failed",
  75: "error (spec could not be read)",
  150: "parse or semantic error in the spec",
  151: "error in the config file",
  152: "state space too large",
  153: "system error",
  255: "error",
};

export interface Classified {
  actual: string;
  reason: string;
}

/** Names a config declares under PROPERTY / PROPERTIES. */
export function configProperties(cfg: string | null): string[] {
  if (!cfg) return [];
  const text = cfg.replace(/\\\*.*$/gm, "").replace(/\(\*[\s\S]*?\*\)/g, "");
  const names: string[] = [];
  const KEYWORDS = /^(SPECIFICATION|INIT|NEXT|INVARIANTS?|PROPERTY|PROPERTIES|CONSTANTS?|CONSTRAINTS?|ACTION_CONSTRAINTS?|SYMMETRY|VIEW|CHECK_DEADLOCK|POSTCONDITIONS?|ALIAS)$/;
  let inProps = false;
  for (const tok of text.split(/\s+/).filter(Boolean)) {
    if (KEYWORDS.test(tok)) { inProps = tok === "PROPERTY" || tok === "PROPERTIES"; continue; }
    if (inProps && /^[\w']+$/.test(tok)) names.push(tok);
  }
  return names;
}

function splitNames(list: string): string[] {
  return list.split(/,\s*|\s+and\s+/).map((s) => s.trim()).filter(Boolean);
}

/** Turn TLC output + exit code into a verdict; text and exit code must agree. */
export function classifyTla(exitCode: number | null, output: string, cfg: string | null): Classified {
  let actual: string | null = null;
  let want: number | null = null;
  let m: RegExpMatchArray | null;
  if ((m = output.match(/Invariant (\S+) is violated/))) { actual = `cex:${m[1]}`; want = 12; }
  else if ((m = output.match(/Action property (\S+) (?:is|was) violated/))) { actual = `cex:${m[1]}`; want = 13; }
  else if ((m = output.match(/Temporal property (\S+) (?:is|was) violated/))) { actual = `cex:${m[1]}`; want = 13; }
  else if ((m = output.match(/Temporal properties (.+?) (?:are|were) violated/))) { actual = `cex:${splitNames(m[1]).join(",")}`; want = 13; }
  else if (/Temporal propert(?:y|ies) (?:is|was|are|were) violated/.test(output)) {
    // TLC before 2026 does not name the property. With one property in the config, it can only be that one.
    const props = configProperties(cfg);
    actual = props.length === 1 ? `cex:${props[0]}` : "cex:Temporal";
    want = 13;
  }
  else if (/Deadlock reached/.test(output)) { actual = "cex:Deadlock"; want = 11; }
  else if (/Error: Assumption .* is false/.test(output)) { actual = "cex:Assumption"; want = 10; }
  else if (/The first argument of Assert evaluated to FALSE/.test(output)) { actual = "cex:Assert"; want = 14; }
  else if (/Model checking completed\. No error has been found/.test(output)) { actual = "green"; want = 0; }

  if (exitCode === null) return { actual: "error", reason: "TLC did not exit normally (killed or timed out)" };
  const meaning = TLC_EXIT[exitCode] ?? "undocumented exit code";
  if (actual === null) {
    return { actual: "error", reason: `TLC exit code ${exitCode} (${meaning}); no verdict in its output` };
  }
  if (exitCode !== want) {
    return {
      actual: "error",
      reason: `TLC output says ${actual} but exit code ${exitCode} (${meaning}); expected ${want} (${TLC_EXIT[want!]})`,
    };
  }
  return { actual, reason: "" };
}

/** Turn raw tool output into "green" | "cex:<name>" | "error". */
export function classify(tool: Tool, exitCode: number | null, output: string, cfg: string | null = null): string {
  if (tool === "tla") return classifyTla(exitCode, output, cfg).actual;
  if (tool === "lean") {
    if (/sorryAx|declaration uses 'sorry'/.test(output)) return "cex:sorry";
    if (exitCode !== 0 || /(^|\n)[^\n]*: error:/.test(output)) return "cex:error";
    return "green";
  }
  if (/ALL PROOFS CHECK/.test(output)) return "green";
  if (/SOME PROOFS FAIL/.test(output)) {
    const loc = output.match(/Location:\s*(\S+)/);
    return `cex:${loc ? loc[1] : "law"}`;
  }
  return "error";
}

/**
 * Does the actual verdict satisfy the expected one? `cex:<name>` needs that
 * name among the violated properties; `cex:*` is the explicit wildcard and
 * accepts any counter-example (the summary marks those rows).
 */
export function matches(expected: string, actual: string): boolean {
  if (expected === actual) return true;
  if (!expected.startsWith("cex:") || !actual.startsWith("cex:")) return false;
  if (expected === "cex:*") return true;
  return actual.slice(4).split(",").includes(expected.slice(4));
}

// ---------------------------------------------------------------------------
// Gate rules that look at the file as a whole.

function stem(p: string): string {
  return basename(p, extname(p)).toLowerCase();
}

/**
 * Every green row needs a negative control: a cex row for the same spec (TLA+:
 * another config) or for a spec of the same tool whose name starts with the
 * green spec's name (Starter.lean -> Starter_Broken.lean, WalReplay.bend ->
 * WalReplayBroken.bend).
 */
export function checkPairs(rows: Row[]): string[] {
  const controls = rows.filter((r) => r.expected.startsWith("cex:"));
  return rows
    .filter((r) => r.expected === "green")
    .filter((g) => !controls.some((c) => c.tool === g.tool && (c.spec === g.spec || (dirname(c.spec) === dirname(g.spec) && stem(c.spec).startsWith(stem(g.spec))))))
    .map((g) => `line ${g.line}: ${g.spec}${g.config ? ` + ${basename(g.config)}` : ""} is green but has no negative control ` +
      `(add a cex: row for the same spec, or for ${join(dirname(g.spec), `${basename(g.spec, extname(g.spec))}_Broken${extname(g.spec)}`)})`);
}

export interface HeaderReport {
  problems: string[];
  warnings: string[];
}

const HEADER = /(?:MODELS|ABSTRACTS):\s*(.+?)\s+at\s+(?:commit\s+)?(\S+)/;

function git(cwd: string, args: string[], env: NodeJS.ProcessEnv): { ok: boolean; out: string; missing: boolean } {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env });
  return { ok: !r.error && r.status === 0, out: (r.stdout ?? "").trim(), missing: !!r.error };
}

/**
 * Each model names the code it models: `MODELS: path:function at <commit>`.
 * The gate fails when that code changed after the named commit (the model
 * may no longer be true), or when the commit or the path does not exist.
 */
export function checkHeaders(dir: string, rows: Row[], env: NodeJS.ProcessEnv = process.env): HeaderReport {
  const problems: string[] = [];
  const warnings: string[] = [];
  const top = git(dir, ["rev-parse", "--show-toplevel"], env);
  const shallow = top.ok && git(dir, ["rev-parse", "--is-shallow-repository"], env).out === "true";
  for (const spec of [...new Set(rows.map((r) => r.spec))]) {
    const file = resolve(dir, spec);
    if (!existsSync(file)) continue;
    const m = readFileSync(file, "utf8").match(HEADER);
    if (!m) {
      warnings.push(`${spec}: no MODELS: header (name the code it models: "MODELS: path:function at <commit>")`);
      continue;
    }
    const hash = m[2].replace(/[*)\]}.,;]+$/, "");
    if (!/^[0-9a-f]{7,40}$/i.test(hash)) {
      warnings.push(`${spec}: MODELS: header is not filled in (commit "${hash}")`);
      continue;
    }
    if (!top.ok) {
      warnings.push(`${spec}: cannot verify the MODELS: header (${top.missing ? "git is not installed" : "not a git repository"})`);
      continue;
    }
    if (!git(dir, ["rev-parse", "--verify", "--quiet", `${hash}^{commit}`], env).ok) {
      if (shallow) warnings.push(`${spec}: commit ${hash} not in this shallow clone; fetch full history (fetch-depth: 0) to verify the header`);
      else problems.push(`${spec}: header names unknown commit ${hash}`);
      continue;
    }
    if (!git(dir, ["merge-base", "--is-ancestor", hash, "HEAD"], env).ok) {
      problems.push(`${spec}: header commit ${hash} is not in the history of HEAD (mismatched header)`);
      continue;
    }
    const paths = m[1].split(";").map((e) => e.trim().split(":")[0].trim()).filter(Boolean);
    for (const p of paths) {
      const found = [join(top.out, p), resolve(dir, p), resolve(dirname(file), p)].find((c) => existsSync(c));
      if (!found) {
        problems.push(`${spec}: header names ${p}, but ${p} does not exist`);
        continue;
      }
      const rel = relative(top.out, found);
      const later = git(top.out, ["log", "-1", "--format=%h %cs", `${hash}..HEAD`, "--", rel], env).out;
      if (later) {
        problems.push(`${spec}: header says ${p} at ${hash}, but ${p} changed since (last change ${later}); ` +
          `re-check the model against the code, then update the header`);
      } else if (!git(top.out, ["diff", "--quiet", "HEAD", "--", rel], env).ok) {
        warnings.push(`${spec}: ${p} has uncommitted changes; the header will need a new commit`);
      }
    }
  }
  return { problems, warnings };
}

// ---------------------------------------------------------------------------
// Running the gate.

export interface CheckOptions {
  dir: string;
  root: string;
  only: Tool | null;
  skipMissing: boolean;
  dryRun: boolean;
  /** Run the replay commands of the 4th/5th columns (default true). */
  replay?: boolean;
  /** Rewrite each table: file from the model's output instead of comparing. */
  writeTables?: boolean;
  env?: NodeJS.ProcessEnv;
}

function available(cmd: string, args: string[], env: NodeJS.ProcessEnv): boolean {
  const r = spawnSync(cmd, args, { encoding: "utf8", timeout: 60_000, env });
  return !r.error;
}

export function commandFor(row: Row, dir: string, jar: string | null, metadir: string): { cmd: string; args: string[]; cwd: string } {
  const spec = resolve(dir, row.spec);
  if (row.tool === "tla") {
    return {
      cmd: "java",
      args: [
        "-XX:+UseParallelGC", "-cp", jar ?? "tla2tools.jar", "tlc2.TLC", "-workers", "2",
        "-metadir", metadir, "-config", resolve(dir, row.config ?? ""), basename(spec),
      ],
      cwd: dirname(spec),
    };
  }
  return { cmd: row.tool, args: [basename(spec)], cwd: dirname(spec) };
}

function lastLines(text: string, n: number): string {
  return text.trim().split("\n").slice(-n).join(" | ").slice(0, 300);
}

function runReplay(cmd: string, expect: "pass" | "fail", dir: string, env: NodeJS.ProcessEnv): ReplayResult {
  const r = spawnSync(cmd, { cwd: dir, shell: true, encoding: "utf8", env, timeout: 30 * 60_000, maxBuffer: 64 * 1024 * 1024 });
  const code = r.error ? null : r.status;
  const ok = code !== null && (expect === "pass" ? code === 0 : code !== 0);
  return { cmd, expect, code, ok, note: ok ? "" : lastLines(`${r.stdout ?? ""}${r.stderr ?? ""}`, 3) };
}

export function runCheck(opts: CheckOptions): { results: RowResult[]; errors: string[] } {
  const file = join(opts.dir, "expected.tsv");
  if (!existsSync(file)) return { results: [], errors: [`no expected.tsv in ${opts.dir}`] };
  const { rows, errors } = parseExpected(readFileSync(file, "utf8"));
  if (errors.length) return { results: [], errors };
  const env = opts.env ?? process.env;
  const replay = opts.replay ?? true;

  const jar = findTlaJar(opts.root, env);
  const have: Record<Tool, boolean> = { tla: false, lean: false, bend: false };
  if (!opts.dryRun) {
    have.tla = jar !== null && available("java", ["-version"], env);
    have.lean = available("lean", ["--version"], env);
    have.bend = available("bend", ["--help"], env);
  }

  const results: RowResult[] = [];
  const scratch = opts.dryRun ? "" : mkdtempSync(join(tmpdir(), "htt-"));
  try {
    rows.forEach((row, i) => {
      if (opts.only && row.tool !== opts.only) return;
      const res: RowResult = { row, actual: "error", ok: false, status: "fail", note: "", replays: [] };
      results.push(res);
      const missing = [row.spec, row.config].filter((p): p is string => !!p && !existsSync(resolve(opts.dir, p)));
      if (missing.length) {
        res.note = `file not found: ${missing.join(", ")}`;
        return;
      }
      const c = commandFor(row, opts.dir, jar, join(scratch || "<tmp>", `m${i}`));
      if (opts.dryRun) {
        Object.assign(res, { actual: "skip", ok: true, status: "skip" });
        const would = [`${c.cmd} ${c.args.join(" ")}`];
        if (replay && row.replayPass) would.push(`replay (must pass): ${row.replayPass}`);
        if (replay && row.replayFail) would.push(`replay (must fail): ${row.replayFail}`);
        res.note = `would run: ${would.join("\n        would run: ")}`;
        return;
      }
      if (!have[row.tool]) {
        const tool = row.tool === "tla" ? "java or tla2tools.jar" : row.tool;
        if (opts.skipMissing) Object.assign(res, { actual: "skip", ok: true, status: "skip", note: `${tool} not installed (run \`doctor\`)` });
        else res.note = `${tool} not installed (run \`doctor\`, or pass --skip-missing to report it as skipped)`;
      } else {
        const before = row.tool === "tla" ? new Set(readdirSync(c.cwd)) : null;
        const r = spawnSync(c.cmd, c.args, { cwd: c.cwd, encoding: "utf8", env, timeout: 30 * 60_000, maxBuffer: 64 * 1024 * 1024 });
        if (before) {
          // Newer TLC builds drop a trace spec beside the model on every counter-example.
          for (const f of readdirSync(c.cwd)) {
            if (!before.has(f) && /_TTrace_\d+\.(tla|bin)$/.test(f)) rmSync(join(c.cwd, f), { force: true });
          }
        }
        const output = `${r.stdout ?? ""}${r.stderr ?? ""}`;
        if (row.table) {
          checkTable(res, row, r.error ? null : r.status, r.stdout ?? "", output, opts);
        } else {
          const cfgText = row.config ? readFileSync(resolve(opts.dir, row.config), "utf8") : null;
          const cl: Classified = r.error
            ? { actual: "error", reason: String(r.error.message) }
            : row.tool === "tla" ? classifyTla(r.status, output, cfgText) : { actual: classify(row.tool, r.status, output), reason: "" };
          res.actual = cl.actual;
          res.ok = matches(row.expected, cl.actual);
          res.status = res.ok ? "pass" : "fail";
          if (!res.ok) {
            const tail = output.trim().split("\n").filter((l) => /error|violated|fail/i.test(l)).slice(0, 3).join(" | ");
            res.note = [cl.reason, tail.slice(0, 300)].filter(Boolean).join(" | ");
            if (cl.actual === "cex:Temporal" && row.expected !== "cex:*") {
              res.note += " | this TLC does not name the violated temporal property: keep one PROPERTY per negative-control config, or use TLC 1.8 / 2026.x";
            }
          }
        }
      }
      if (replay) {
        if (row.replayPass) res.replays.push(runReplay(row.replayPass, "pass", opts.dir, env));
        if (row.replayFail) res.replays.push(runReplay(row.replayFail, "fail", opts.dir, env));
        if (res.replays.some((x) => !x.ok)) Object.assign(res, { ok: false, status: "fail" });
      }
    });
  } finally {
    if (scratch) rmSync(scratch, { recursive: true, force: true });
  }
  return { results, errors: [] };
}

/** table:<file> rows: the model prints the table; the file must hold exactly that output. */
function checkTable(res: RowResult, row: Row, code: number | null, stdout: string, output: string, opts: CheckOptions): void {
  const path = resolve(opts.dir, row.table!);
  if (code !== 0) {
    Object.assign(res, { actual: "error", ok: false, status: "fail", note: `the model did not run (exit ${code}): ${lastLines(output, 3)}` });
    return;
  }
  const printed = `${stdout.trim()}\n`;
  if (opts.writeTables) {
    writeFileSync(path, printed);
    Object.assign(res, { actual: "table", ok: true, status: "pass", note: `wrote ${row.table} from the model's output` });
    return;
  }
  const kept = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (kept === printed) {
    Object.assign(res, { actual: "table", ok: true, status: "pass" });
    return;
  }
  const note = kept === null
    ? `${row.table} does not exist; run \`check --write-tables\` to write it from the model`
    : `${row.table} differs from what the model prints; the model or the file changed (run \`check --write-tables\` if the model is right)`;
  Object.assign(res, { actual: "table-differs", ok: false, status: "fail", note });
}

export function formatCheck(results: RowResult[]): string {
  const lines: string[] = [];
  let wildcard = 0;
  for (const r of results) {
    const mark = r.status === "skip" ? "SKIP" : r.status === "pass" ? "ok  " : "FAIL";
    const what = r.row.config ? `${r.row.spec} + ${basename(r.row.config)}` : r.row.spec;
    const modelOk = r.status !== "skip" && matches(r.row.expected, r.actual) || (r.row.table !== null && r.actual === "table");
    let verdict = "";
    if (r.status !== "skip") {
      if (r.row.table) verdict = modelOk ? `  table ${r.row.table} matches the model` : `  table ${r.row.table}`;
      else if (modelOk) verdict = `  ${r.actual}`;
      else verdict = `  expected ${r.row.expected}, got ${r.actual}`;
      if (modelOk && r.row.expected === "cex:*") {
        wildcard++;
        verdict += "  (wildcard cex:*: any counter-example accepted)";
      }
    }
    lines.push(`  ${mark}  ${what}${verdict}${r.note ? `\n        ${r.note}` : ""}`);
    for (const x of r.replays) {
      const how = x.ok ? (x.expect === "pass" ? "passes" : "fails, as declared") : `expected to ${x.expect}, exit ${x.code ?? "none"}`;
      lines.push(`        ${x.ok ? "ok  " : "FAIL"}  replay ${x.cmd}  ${how}${x.note ? `\n              ${x.note}` : ""}`);
    }
  }
  const passed = results.filter((r) => r.status === "pass").length;
  const failed = results.filter((r) => r.status === "fail").length;
  const skipped = results.filter((r) => r.status === "skip").length;
  lines.push("", `${passed} as expected, ${failed} failed, ${skipped} skipped.` +
    (wildcard ? ` ${wildcard} matched only the wildcard cex:* (name the property to make the row strict).` : ""));
  return lines.join("\n");
}
