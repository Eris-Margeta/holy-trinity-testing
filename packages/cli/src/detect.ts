import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import {
  CATEGORIES, FRAMEWORKS, LANGUAGES, SKIP_DIRS, TEST_COMMANDS, UI_EXTENSIONS,
  type SignalCategory,
} from "./signals.js";

export type Verdict = "strong" | "possible" | "poor";

export interface AreaSignal {
  category: SignalCategory;
  hits: number;
  keywords: string[];
  files: string[];
}

export interface Area {
  /** Directory relative to the repository root, "." for the root itself. */
  path: string;
  sourceFiles: number;
  uiFiles: number;
  score: number;
  verdict: Verdict;
  signals: AreaSignal[];
  reasons: string[];
}

export interface Detection {
  root: string;
  languages: { name: string; files: number }[];
  frameworks: string[];
  testCommand: string | null;
  filesScanned: number;
  truncated: boolean;
  areas: Area[];
  overall: "good" | "partial" | "poor";
}

const MAX_FILES = 6000;
const MAX_BYTES = 256 * 1024;
const TEST_PATH = /(^|[\\/._-])(tests?|spec|specs|__tests__|testdata|fixtures|mocks?|e2e)([\\/._-]|$)/i;

export const STRONG = 60;
export const POSSIBLE = 35;

interface Bucket {
  sourceFiles: number;
  uiFiles: number;
  hits: Map<string, { hits: number; keywords: Set<string>; files: Set<string> }>;
}

function* walk(root: string, dir: string): Generator<string> {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const e of entries) {
    if (e.isSymbolicLink()) continue;
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name) || e.name.startsWith(".")) continue;
      yield* walk(root, full);
    } else if (e.isFile()) {
      yield full;
    }
  }
}

export function scoreOf(raw: number): number {
  // Saturating curve: several independent signals matter more than one repeated word.
  return Math.round(100 * (1 - Math.exp(-raw / 16)));
}

export function verdictOf(score: number): Verdict {
  return score >= STRONG ? "strong" : score >= POSSIBLE ? "possible" : "poor";
}

function detectFrameworks(root: string): string[] {
  const found = new Set<string>();
  for (const [manifest, needles] of Object.entries(FRAMEWORKS)) {
    const p = join(root, manifest);
    if (!existsSync(p)) continue;
    let text = "";
    try {
      text = readFileSync(p, "utf8").toLowerCase();
    } catch {
      continue;
    }
    for (const [needle, name] of needles) if (text.includes(needle.toLowerCase())) found.add(name);
  }
  return [...found].sort();
}

function detectTestCommand(root: string): string | null {
  for (const [manifest, command] of TEST_COMMANDS) {
    if (!existsSync(join(root, manifest))) continue;
    if (manifest === "package.json") {
      try {
        const pkg = JSON.parse(readFileSync(join(root, manifest), "utf8"));
        if (!pkg?.scripts?.test) continue;
      } catch {
        continue;
      }
    }
    return command;
  }
  return null;
}

export function detect(root: string): Detection {
  const languages = new Map<string, number>();
  const buckets = new Map<string, Bucket>();
  let filesScanned = 0;
  let truncated = false;

  for (const file of walk(root, root)) {
    const ext = extname(file).toLowerCase();
    const isUi = UI_EXTENSIONS.has(ext);
    const language = LANGUAGES[ext];
    if (!language && !isUi) continue;
    if (filesScanned >= MAX_FILES) {
      truncated = true;
      break;
    }
    filesScanned++;
    const rel = relative(root, file).split(sep).join("/");
    const dir = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : ".";
    let bucket = buckets.get(dir);
    if (!bucket) buckets.set(dir, (bucket = { sourceFiles: 0, uiFiles: 0, hits: new Map() }));
    if (isUi) bucket.uiFiles++;
    if (!language) continue;
    languages.set(language, (languages.get(language) ?? 0) + 1);
    bucket.sourceFiles++;
    if (TEST_PATH.test(rel)) continue; // tests describe the code, they are not the risky surface

    let text: string;
    try {
      if (statSync(file).size > MAX_BYTES) continue;
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    for (const category of CATEGORIES) {
      const matches = text.match(category.pattern);
      if (!matches) continue;
      let entry = bucket.hits.get(category.id);
      if (!entry) bucket.hits.set(category.id, (entry = { hits: 0, keywords: new Set(), files: new Set() }));
      entry.hits += Math.min(matches.length, 8); // one chatty file must not dominate
      for (const m of matches.slice(0, 20)) entry.keywords.add(m.toLowerCase());
      entry.files.add(rel);
    }
  }

  const areas: Area[] = [];
  for (const [path, bucket] of buckets) {
    const signals: AreaSignal[] = [];
    let raw = 0;
    for (const category of CATEGORIES) {
      const entry = bucket.hits.get(category.id);
      if (!entry) continue;
      raw += category.weight * Math.log2(1 + entry.hits);
      signals.push({
        category,
        hits: entry.hits,
        keywords: [...entry.keywords].sort().slice(0, 4),
        files: [...entry.files].sort().slice(0, 3),
      });
    }
    signals.sort((a, b) => b.category.weight * Math.log2(1 + b.hits) - a.category.weight * Math.log2(1 + a.hits));
    const reasons = signals.slice(0, 3).map(
      (s) =>
        `${s.category.label}: ${s.hits} hit${s.hits === 1 ? "" : "s"} (${s.keywords.join(", ")}) in ${s.files
          .map((f) => f.slice(f.lastIndexOf("/") + 1))
          .join(", ")}`,
    );
    const total = bucket.sourceFiles + bucket.uiFiles;
    const mostlyUi = total > 0 && bucket.uiFiles / total > 0.5;
    if (mostlyUi) {
      raw *= 0.3;
      reasons.push("mostly UI files: rendering code is a poor fit for this method");
    }
    if (signals.length === 0) reasons.push("no ordering, crash or retry signals found");
    const score = scoreOf(raw);
    areas.push({
      path, sourceFiles: bucket.sourceFiles, uiFiles: bucket.uiFiles,
      score, verdict: verdictOf(score), signals, reasons,
    });
  }
  areas.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path));

  const overall = areas.some((a) => a.verdict === "strong")
    ? "good"
    : areas.some((a) => a.verdict === "possible")
      ? "partial"
      : "poor";

  return {
    root,
    languages: [...languages].map(([name, files]) => ({ name, files })).sort((a, b) => b.files - a.files),
    frameworks: detectFrameworks(root),
    testCommand: detectTestCommand(root),
    filesScanned,
    truncated,
    areas,
    overall,
  };
}

export function candidates(d: Detection, limit = 6): Area[] {
  return d.areas.filter((a) => a.verdict !== "poor").slice(0, limit);
}

export function formatAssessment(d: Detection): string {
  const lines: string[] = [];
  const langs = d.languages.map((l) => `${l.name} (${l.files})`).join(", ") || "none recognised";
  lines.push(`Languages:   ${langs}`);
  lines.push(`Frameworks:  ${d.frameworks.join(", ") || "none recognised"}`);
  lines.push(`Test command: ${d.testCommand ?? "not detected"}`);
  lines.push(`Files scanned: ${d.filesScanned}${d.truncated ? " (limit reached, large repository)" : ""}`);
  lines.push("");
  const shown = d.areas.filter((a) => a.verdict !== "poor").slice(0, 8);
  if (shown.length === 0) {
    lines.push("Fit: NOT A GOOD FIT (as far as a keyword scan can tell).");
    lines.push("No directory shows the signals this method is for: crash recovery, concurrent");
    lines.push("writers, retries, leases, two-phase operations, ledgers. Ordinary tests are");
    lines.push("probably the better investment here. If you know of such code that the scan");
    lines.push("missed, point at it: `init --area <dir>`.");
    return lines.join("\n");
  }
  lines.push(d.overall === "good" ? "Fit: GOOD FIT in the areas below." : "Fit: PARTIAL. Worth a look, start small.");
  lines.push("");
  for (const a of shown) {
    lines.push(`  ${a.verdict === "strong" ? "STRONG  " : "POSSIBLE"}  ${String(a.score).padStart(3)}  ${a.path}`);
    for (const r of a.reasons) lines.push(`                 - ${r}`);
  }
  const poor = d.areas.length - shown.length;
  if (poor > 0) lines.push(`\n  ${poor} other director${poor === 1 ? "y" : "ies"} scored as a poor fit (not listed).`);
  lines.push("");
  lines.push("Scores are a keyword scan, not a verdict. Read the code before you model it.");
  return lines.join("\n");
}
