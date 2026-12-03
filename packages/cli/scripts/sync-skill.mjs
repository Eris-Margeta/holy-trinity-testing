// Copies the canonical skill files from <repo>/skill into packages/cli/templates
// so the published package carries them. In a checkout without ../../skill
// (for example the unpacked npm tarball) it does nothing.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "..", "..", "..", "skill");
const target = join(here, "..", "templates");
const files = ["SKILL.md", "AGENTS-section.md", "PROMPT.md"];

if (existsSync(source)) {
  mkdirSync(target, { recursive: true });
  for (const f of files) copyFileSync(join(source, f), join(target, f));
}
