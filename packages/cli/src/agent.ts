import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { candidates, type Detection } from "./detect.js";
import { readTemplate, type PlannedFile } from "./scaffold.js";

export const START = "<!-- holy-trinity-testing:start -->";
export const END = "<!-- holy-trinity-testing:end -->";

export type AgentTarget = "claude" | "agents-md" | "prompt";
export const ALL_TARGETS: AgentTarget[] = ["claude", "agents-md", "prompt"];

/** The part that makes the generic skill specific to the scanned repository. */
export function repositorySection(d: Detection, hasTrinityDir: boolean): string {
  const lines = [
    "## This repository",
    "",
    "Written by `holy-trinity-testing agent` from a keyword scan. It is a hint about",
    "where to look, not an assessment. Read the code before acting on it.",
    "",
    `- Languages: ${d.languages.map((l) => l.name).join(", ") || "not recognised"}`,
    `- Frameworks: ${d.frameworks.join(", ") || "none recognised"}`,
    `- Test command: ${d.testCommand ? `\`${d.testCommand}\`` : "not detected; find it before writing the failing test"}`,
    `- \`trinity/\` directory: ${hasTrinityDir ? "present; read PLAN.md and HOLES.md first" : "absent; run `npx holy-trinity-testing init` if the fit is confirmed"}`,
  ];
  const picked = candidates(d);
  if (picked.length === 0) {
    lines.push(
      "- Scan result: **no area with crash, ordering or retry signals.** Unless the user",
      "  points at specific code, the honest answer here is likely \"not a good fit\".",
    );
  } else {
    lines.push(`- Scan result: ${d.overall === "good" ? "good fit in some areas" : "partial fit"}. Candidates, strongest first:`);
    for (const a of picked) {
      lines.push(`  - \`${a.path}\` (${a.verdict}, ${a.score}): ${a.reasons.slice(0, 2).join("; ")}`);
      const top = a.signals[0];
      if (top) lines.push(`    Start with ${top.category.startWith}; property to adapt: "${top.category.property}".`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

/** Insert or replace the marked block; everything outside it is untouched. */
export function upsertBlock(existing: string | null, block: string): string {
  const wrapped = `${START}\n${block.trim()}\n${END}\n`;
  if (existing === null || existing.trim() === "") return wrapped;
  const s = existing.indexOf(START);
  const e = existing.indexOf(END);
  if (s !== -1 && e !== -1 && e > s) {
    const after = existing.slice(e + END.length).replace(/^\r?\n/, "");
    return existing.slice(0, s) + wrapped + after;
  }
  return `${existing.replace(/\s*$/, "")}\n\n${wrapped}`;
}

export function planAgent(root: string, d: Detection, targets: AgentTarget[] = ALL_TARGETS): {
  files: PlannedFile[];
  /** Files that are merged into (marked block), so they are safe to write without --force. */
  merged: PlannedFile[];
} {
  const section = repositorySection(d, existsSync(join(root, "trinity")));
  const files: PlannedFile[] = [];
  const merged: PlannedFile[] = [];
  if (targets.includes("claude")) {
    files.push({
      path: ".claude/skills/holy-trinity-testing/SKILL.md",
      content: `${readTemplate("SKILL.md").replace(/\s*$/, "")}\n\n${section}`,
    });
  }
  if (targets.includes("prompt")) {
    files.push({
      path: "trinity/AGENT-PROMPT.md",
      content: `${readTemplate("PROMPT.md").replace(/\s*$/, "")}\n\n---\n\n${section}`,
    });
  }
  if (targets.includes("agents-md")) {
    const path = join(root, "AGENTS.md");
    const existing = existsSync(path) ? readFileSync(path, "utf8") : null;
    const block = `${readTemplate("AGENTS-section.md").trim()}\n\n${section.replace(/^## /, "### ")}`;
    merged.push({ path: "AGENTS.md", content: upsertBlock(existing, block) });
  }
  return { files, merged };
}
