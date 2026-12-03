#!/usr/bin/env node
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ALL_TARGETS, planAgent, type AgentTarget } from "./agent.js";
import { checkHeaders, checkPairs, formatCheck, parseExpected, runCheck, type Tool } from "./check.js";
import { detect, formatAssessment } from "./detect.js";
import { doctor, formatDoctor } from "./doctor.js";
import { checkHoles } from "./holes.js";
import { formatResults, planScaffold, writePlanned } from "./scaffold.js";

const HELP = `holy-trinity: TLA+, Lean and Bend2 applied to real code.

Usage: npx holy-trinity <command> [options]      (installed command: trinity)

Commands
  init      Assess fit per directory, then scaffold trinity/ (PLAN.md, HOLES.md,
            expected.tsv, starter specs, a CI workflow). Says "not a good fit"
            and scaffolds nothing when the scan finds no suitable code.
  doctor    Check for Java, tla2tools.jar, Lean, Lake and Bend; print install hints.
  agent     Write the skill and prompt for your coding agent, tailored to this
            repository: .claude/skills/, an AGENTS.md section, a generic prompt.
  check     Run the gate: every row of trinity/expected.tsv must report exactly
            what the file says (TLC's exit code must agree with its output);
            replay tests listed in columns 4-5 must pass / fail as declared;
            prediction tables (table:<file>) must equal the model's output;
            every green row needs a negative control; each model's MODELS:
            header must name the current commit of the code it models;
            HOLES.md index and entries must agree.

Options
  --dry-run            Show what would happen; write and run nothing.
  --force              Overwrite existing files (default: keep them).
  --cwd <dir>          Repository root (default: current directory).
  --json               init: print the assessment as JSON and exit.
  --area <dir>         init: add a directory to the plan by hand (repeatable).
  --scaffold-anyway    init: scaffold even when the scan says "not a good fit".
  --only <target>      agent: claude | agents-md | prompt (repeatable).
                       check: tla | lean | bend.
  --dir <dir>          check: directory holding expected.tsv (default: trinity).
  --skip-missing       check: report rows whose tool is not installed as SKIP
                       instead of failing. A skip never fails the gate.
  --pairs <mode>       check: strict (default) | warn | off. Every green row
                       needs a cex: row for the same model.
  --headers <mode>     check: strict (default) | warn | off. MODELS: header
                       commit must be current for the code it names.
  --no-replay          check: do not run the replay commands (columns 4-5).
  --write-tables       check: write each table:<file> from the model's output.
  --strict             doctor: exit 1 when a core tool is missing.
  -h, --help           Show this help.     -v, --version   Show the version.

Nothing here guarantees a result. What the tools find depends on what you
model. Docs: https://github.com/Eris-Margeta/holy-trinity-testing
`;

interface Args {
  command: string | null;
  flags: Set<string>;
  values: Map<string, string[]>;
  errors: string[];
}

const BOOLEAN_FLAGS = new Set([
  "dry-run", "force", "json", "scaffold-anyway", "skip-missing", "strict", "help", "version", "no-replay", "write-tables",
]);
const VALUE_FLAGS = new Set(["cwd", "area", "only", "dir", "pairs", "headers"]);

export function parseArgs(argv: string[]): Args {
  const args: Args = { command: null, flags: new Set(), values: new Map(), errors: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h") args.flags.add("help");
    else if (a === "-v") args.flags.add("version");
    else if (a.startsWith("--")) {
      const [name, inline] = a.slice(2).split(/=(.*)/s, 2);
      if (BOOLEAN_FLAGS.has(name)) args.flags.add(name);
      else if (VALUE_FLAGS.has(name)) {
        const value = inline ?? argv[++i];
        if (value === undefined || value.startsWith("--")) args.errors.push(`--${name} needs a value`);
        else args.values.set(name, [...(args.values.get(name) ?? []), value]);
      } else args.errors.push(`unknown option --${name}`);
    } else if (args.command === null) args.command = a;
    else args.errors.push(`unexpected argument "${a}"`);
  }
  return args;
}

function version(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  return JSON.parse(readFileSync(join(here, "..", "..", "package.json"), "utf8")).version;
}

export function main(argv: string[], out: (s: string) => void = console.log, env: NodeJS.ProcessEnv = process.env): number {
  const args = parseArgs(argv);
  if (args.flags.has("version")) return out(version()), 0;
  if (args.flags.has("help") || args.command === null) return out(HELP), args.command === null && !args.flags.has("help") ? 1 : 0;
  if (args.errors.length) return out(`${args.errors.join("\n")}\n\nRun with --help for usage.`), 2;

  const root = resolve(args.values.get("cwd")?.[0] ?? process.cwd());
  if (!existsSync(root)) return out(`No such directory: ${root}`), 2;
  const dryRun = args.flags.has("dry-run");
  const force = args.flags.has("force");
  const only = args.values.get("only") ?? [];

  switch (args.command) {
    case "init": {
      const d = detect(root);
      if (args.flags.has("json")) return out(JSON.stringify(d, null, 2)), 0;
      out(formatAssessment(d));
      const areas = args.values.get("area") ?? [];
      if (d.overall === "poor" && areas.length === 0 && !args.flags.has("scaffold-anyway")) {
        out("\nNothing was scaffolded. Use --area <dir> or --scaffold-anyway to scaffold regardless.");
        return 0;
      }
      out("\nScaffold:");
      out(formatResults(writePlanned(root, planScaffold(root, d, areas), { dryRun, force }), dryRun));
      if (!dryRun) {
        out("\nNext: read trinity/PLAN.md, then `npx holy-trinity doctor` and `npx holy-trinity agent`.");
      }
      return 0;
    }
    case "doctor": {
      const statuses = doctor(root);
      out(formatDoctor(statuses));
      return args.flags.has("strict") && statuses.some((s) => s.required && !s.found) ? 1 : 0;
    }
    case "agent": {
      const bad = only.filter((t) => !(ALL_TARGETS as string[]).includes(t));
      if (bad.length) return out(`--only for agent must be one of: ${ALL_TARGETS.join(", ")}`), 2;
      const d = detect(root);
      const plan = planAgent(root, d, only.length ? (only as AgentTarget[]) : ALL_TARGETS);
      const results = [
        ...writePlanned(root, plan.files, { dryRun, force }),
        // AGENTS.md is merged (marked block only), so it never loses user content.
        ...writePlanned(root, plan.merged, { dryRun, force: true }).map((r) =>
          r.status === "overwrite" ? { ...r, path: `${r.path} (marked section only)` } : r,
        ),
      ];
      out(formatResults(results, dryRun));
      if (d.overall === "poor") {
        out("\nNote: the scan found no suitable area. The skill tells the agent to assess fit first and to say so.");
      }
      return 0;
    }
    case "check": {
      if (only.length > 1 || (only[0] && !["tla", "lean", "bend"].includes(only[0]))) {
        return out("--only for check must be one of: tla, lean, bend"), 2;
      }
      const explicit = args.values.get("dir")?.[0];
      const dir = resolve(root, explicit ?? (existsSync(join(root, "trinity", "expected.tsv")) ? "trinity" : "."));
      const mode = (name: string) => args.values.get(name)?.[0] ?? "strict";
      for (const name of ["pairs", "headers"]) {
        if (!["strict", "warn", "off"].includes(mode(name))) return out(`--${name} must be one of: strict, warn, off`), 2;
      }
      const { results, errors } = runCheck({
        dir, root, only: (only[0] as Tool | undefined) ?? null,
        skipMissing: args.flags.has("skip-missing"), dryRun, env,
        replay: !args.flags.has("no-replay"), writeTables: args.flags.has("write-tables"),
      });
      if (errors.length) return out(errors.join("\n")), 2;
      out(formatCheck(results));
      let failed = results.some((r) => r.status === "fail");
      const { rows } = parseExpected(readFileSync(join(dir, "expected.tsv"), "utf8"));
      const rule = (name: string, title: string, problems: string[], warnings: string[] = []) => {
        if (mode(name) === "off") return;
        const strict = mode(name) === "strict";
        if (problems.length) {
          if (strict) failed = true;
          out(`\n${title} (${strict ? "fails the gate" : "warning only: --" + name + " warn"}):\n${problems.map((p) => `  - ${p}`).join("\n")}`);
        }
        if (warnings.length) out(`\n${title}, warnings:\n${warnings.map((p) => `  - ${p}`).join("\n")}`);
        if (!problems.length && !warnings.length) out(`${title}: ok.`);
      };
      rule("pairs", "Every green row has a negative control", checkPairs(rows));
      const headers = checkHeaders(dir, rows, env);
      rule("headers", "MODELS: headers", headers.problems, headers.warnings);
      const holesPath = join(dir, "HOLES.md");
      if (existsSync(holesPath)) {
        const report = checkHoles(readFileSync(holesPath, "utf8"));
        if (report.problems.length) {
          failed = true;
          out(`\nHOLES.md is inconsistent:\n${report.problems.map((p) => `  - ${p}`).join("\n")}`);
        } else {
          out(`HOLES.md: ${report.index.size} hole${report.index.size === 1 ? "" : "s"}, index and entries agree.`);
        }
      }
      return failed ? 1 : 0;
    }
    default:
      out(`Unknown command "${args.command}".\n\n${HELP}`);
      return 2;
  }
}

function isEntryPoint(): boolean {
  try {
    // npx runs the bin through a symlink: compare real paths.
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
}

if (isEntryPoint()) process.exitCode = main(process.argv.slice(2));
