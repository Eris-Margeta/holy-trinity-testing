import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { findTlaJar } from "./doctor.js";

export type Tool = "tla" | "lean" | "bend";

export interface Row {
  line: number;
  spec: string;
  config: string | null;
  /** "green" or "cex:<name>" ("cex:*" accepts any counter-example). */
  expected: string;
  tool: Tool;
}

export interface RowResult {
  row: Row;
  /** What the tool reported: "green", "cex:<name>", "error", or "skip". */
  actual: string;
  ok: boolean;
  note: string;
}

export function parseExpected(text: string): { rows: Row[]; errors: string[] } {
  const rows: Row[] = [];
  const errors: string[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const cols = raw.split("\t").map((c) => c.trim());
    if (cols.length !== 3) {
      errors.push(`line ${i + 1}: expected 3 TAB-separated columns, found ${cols.length}`);
      return;
    }
    const [spec, config, expected] = cols;
    const ext = extname(spec).toLowerCase();
    const tool: Tool | null = ext === ".tla" ? "tla" : ext === ".lean" ? "lean" : ext === ".bend" ? "bend" : null;
    if (!tool) {
      errors.push(`line ${i + 1}: unknown spec type "${spec}" (use .tla, .lean or .bend)`);
      return;
    }
    if (expected !== "green" && !/^cex:(\*|[\w.']+)$/.test(expected)) {
      errors.push(`line ${i + 1}: third column must be "green" or "cex:<Name>", found "${expected}"`);
      return;
    }
    if (tool === "tla" && (config === "-" || config === "")) {
      errors.push(`line ${i + 1}: a .tla row needs a .cfg file in the second column`);
      return;
    }
    rows.push({ line: i + 1, spec, config: config === "-" || config === "" ? null : config, expected, tool });
  });
  return { rows, errors };
}

/** Turn raw tool output into "green" | "cex:<name>" | "error". */
export function classify(tool: Tool, exitCode: number | null, output: string): string {
  if (tool === "tla") {
    const inv = output.match(/Invariant (\S+) is violated/);
    if (inv) return `cex:${inv[1]}`;
    const act = output.match(/Action property (\S+) is violated/);
    if (act) return `cex:${act[1]}`;
    if (/Temporal properties were violated/.test(output)) return "cex:Temporal";
    if (/Deadlock reached/.test(output)) return "cex:Deadlock";
    if (/Model checking completed\. No error has been found/.test(output)) return "green";
    return "error";
  }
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

export function matches(expected: string, actual: string): boolean {
  if (expected === actual) return true;
  return expected === "cex:*" && actual.startsWith("cex:");
}

export interface CheckOptions {
  dir: string;
  root: string;
  only: Tool | null;
  skipMissing: boolean;
  dryRun: boolean;
  env?: NodeJS.ProcessEnv;
}

function available(cmd: string, args: string[]): boolean {
  const r = spawnSync(cmd, args, { encoding: "utf8", timeout: 60_000 });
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

export function runCheck(opts: CheckOptions): { results: RowResult[]; errors: string[] } {
  const file = join(opts.dir, "expected.tsv");
  if (!existsSync(file)) return { results: [], errors: [`no expected.tsv in ${opts.dir}`] };
  const { rows, errors } = parseExpected(readFileSync(file, "utf8"));
  if (errors.length) return { results: [], errors };

  const jar = findTlaJar(opts.root, opts.env);
  const have: Record<Tool, boolean> = { tla: false, lean: false, bend: false };
  if (!opts.dryRun) {
    have.tla = jar !== null && available("java", ["-version"]);
    have.lean = available("lean", ["--version"]);
    have.bend = available("bend", ["--help"]);
  }

  const results: RowResult[] = [];
  const scratch = opts.dryRun ? "" : mkdtempSync(join(tmpdir(), "htt-"));
  try {
    rows.forEach((row, i) => {
      if (opts.only && row.tool !== opts.only) return;
      const missing = [row.spec, row.config].filter((p): p is string => !!p && !existsSync(resolve(opts.dir, p)));
      if (missing.length) {
        results.push({ row, actual: "error", ok: false, note: `file not found: ${missing.join(", ")}` });
        return;
      }
      const c = commandFor(row, opts.dir, jar, join(scratch || "<tmp>", `m${i}`));
      if (opts.dryRun) {
        results.push({ row, actual: "skip", ok: true, note: `would run: ${c.cmd} ${c.args.join(" ")}` });
        return;
      }
      if (!have[row.tool]) {
        results.push({
          row, actual: "skip", ok: opts.skipMissing,
          note: `${row.tool === "tla" ? "java or tla2tools.jar" : row.tool} not installed (run \`doctor\`)`,
        });
        return;
      }
      const before = row.tool === "tla" ? new Set(readdirSync(c.cwd)) : null;
      const r = spawnSync(c.cmd, c.args, { cwd: c.cwd, encoding: "utf8", timeout: 30 * 60_000, maxBuffer: 64 * 1024 * 1024 });
      if (before) {
        // Newer TLC builds drop a trace spec beside the model on every counter-example.
        for (const f of readdirSync(c.cwd)) {
          if (!before.has(f) && /_TTrace_\d+\.(tla|bin)$/.test(f)) rmSync(join(c.cwd, f), { force: true });
        }
      }
      const output = `${r.stdout ?? ""}${r.stderr ?? ""}`;
      const actual = r.error ? "error" : classify(row.tool, r.status, output);
      const ok = matches(row.expected, actual);
      let note = "";
      if (!ok) {
        const tail = output.trim().split("\n").filter((l) => /error|violated|fail/i.test(l)).slice(0, 3).join(" | ");
        note = r.error ? String(r.error.message) : tail.slice(0, 300);
      }
      results.push({ row, actual, ok, note });
    });
  } finally {
    if (scratch) rmSync(scratch, { recursive: true, force: true });
  }
  return { results, errors: [] };
}

export function formatCheck(results: RowResult[]): string {
  const lines = results.map((r) => {
    const mark = r.actual === "skip" ? (r.ok ? "SKIP" : "MISS") : r.ok ? "ok  " : "FAIL";
    const what = r.row.config ? `${r.row.spec} + ${basename(r.row.config)}` : r.row.spec;
    const verdict = r.actual === "skip" ? "" : r.ok ? `  ${r.actual}` : `  expected ${r.row.expected}, got ${r.actual}`;
    return `  ${mark}  ${what}${verdict}${r.note ? `\n        ${r.note}` : ""}`;
  });
  const failed = results.filter((r) => !r.ok).length;
  const skipped = results.filter((r) => r.actual === "skip").length;
  const passed = results.length - failed - (results.filter((r) => r.actual === "skip" && r.ok).length);
  lines.push("", `${passed} as expected, ${failed} not, ${skipped} skipped.`);
  return lines.join("\n");
}
