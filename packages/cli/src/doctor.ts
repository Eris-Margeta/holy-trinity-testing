import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface ToolStatus {
  id: "java" | "tlc" | "lean" | "lake" | "bend";
  label: string;
  found: boolean;
  required: boolean;
  detail: string;
  hint: string;
}

export type Runner = (cmd: string, args: string[]) => { ok: boolean; output: string };

export const realRunner: Runner = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", timeout: 60_000 });
  if (r.error) return { ok: false, output: "" };
  return { ok: r.status === 0, output: `${r.stdout ?? ""}${r.stderr ?? ""}` };
};

export const TLA_VERSION = "v1.7.4";
export const LEAN_VERSION = "v4.22.0";

/** Where `check` and `doctor` look for tla2tools.jar, in order. */
export function tlaJarCandidates(root: string, env: NodeJS.ProcessEnv = process.env): string[] {
  const list = [
    env.TLA2TOOLS_JAR,
    join(root, "trinity", "tools", "tla2tools.jar"),
    join(root, "tla2tools.jar"),
    join(homedir(), ".holy-trinity", "tla2tools.jar"),
  ];
  return list.filter((p): p is string => Boolean(p));
}

export function findTlaJar(root: string, env: NodeJS.ProcessEnv = process.env): string | null {
  return tlaJarCandidates(root, env).find((p) => existsSync(p)) ?? null;
}

export function javaMajor(versionOutput: string): number | null {
  const m = versionOutput.match(/version "(\d+)(?:\.(\d+))?/);
  if (!m) return null;
  const major = Number(m[1]);
  return major === 1 && m[2] ? Number(m[2]) : major; // "1.8.0" -> 8
}

export function doctor(root: string, run: Runner = realRunner, env: NodeJS.ProcessEnv = process.env): ToolStatus[] {
  const out: ToolStatus[] = [];

  const java = run("java", ["-version"]);
  const major = java.ok ? javaMajor(java.output) : null;
  out.push({
    id: "java",
    label: "Java (runs TLC)",
    found: java.ok && major !== null && major >= 11,
    required: true,
    detail: java.ok ? `version ${major ?? "unknown"}${major !== null && major < 11 ? " (too old, need 11+)" : ""}` : "not found",
    hint: "Install a JDK, 17 or newer recommended: https://adoptium.net (or `apt install default-jre-headless`, `brew install temurin`).",
  });

  const jar = findTlaJar(root, env);
  out.push({
    id: "tlc",
    label: "TLC model checker (tla2tools.jar)",
    found: jar !== null,
    required: true,
    detail: jar ?? "not found",
    hint:
      `mkdir -p ~/.holy-trinity && curl -fsSL -o ~/.holy-trinity/tla2tools.jar ` +
      `https://github.com/tlaplus/tlaplus/releases/download/${TLA_VERSION}/tla2tools.jar` +
      `   (or set TLA2TOOLS_JAR to an existing jar)`,
  });

  const lean = run("lean", ["--version"]);
  out.push({
    id: "lean",
    label: "Lean 4",
    found: lean.ok,
    required: true,
    detail: lean.ok ? lean.output.trim().split("\n")[0].slice(0, 70) : "not found",
    hint:
      `curl -fsSL https://raw.githubusercontent.com/leanprover/elan/master/elan-init.sh | sh -s -- -y ` +
      `--default-toolchain leanprover/lean4:${LEAN_VERSION}`,
  });

  const lake = run("lake", ["--version"]);
  out.push({
    id: "lake",
    label: "Lake (Lean build tool, only for multi-file proofs)",
    found: lake.ok,
    required: false,
    detail: lake.ok ? lake.output.trim().split("\n")[0].slice(0, 70) : "not found",
    hint: "Installed together with Lean by elan. Single-file proofs do not need it.",
  });

  const bend = run("bend", ["--help"]);
  out.push({
    id: "bend",
    label: "Bend 2",
    found: bend.ok || bend.output.length > 0,
    required: false,
    detail: bend.ok || bend.output.length > 0 ? "found on PATH" : "not found",
    hint:
      "See https://github.com/HigherOrderCO/Bend for the current installer. Bend 2 is young: pin the version " +
      "you install (this project's examples were checked with 2.0.40). Make sure it is Bend 2, not Bend 1 (`bend run`).",
  });

  return out;
}

export function formatDoctor(statuses: ToolStatus[]): string {
  const lines: string[] = [];
  for (const s of statuses) {
    const mark = s.found ? "ok     " : s.required ? "MISSING" : "absent ";
    lines.push(`  ${mark}  ${s.label}: ${s.detail}`);
    if (!s.found) lines.push(`           ${s.hint}`);
  }
  const missing = statuses.filter((s) => !s.found && s.required);
  const optional = statuses.filter((s) => !s.found && !s.required);
  lines.push("");
  if (missing.length === 0 && optional.length === 0) lines.push("All tools found.");
  else if (missing.length === 0) lines.push("Core tools found. Optional tools are absent; rows that need them can be skipped with `check --skip-missing`.");
  else lines.push(`${missing.length} core tool${missing.length === 1 ? "" : "s"} missing. You can still start with the tools you have: each one is useful alone.`);
  return lines.join("\n");
}
