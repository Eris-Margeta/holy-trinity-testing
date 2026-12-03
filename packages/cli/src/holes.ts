// HOLES.md consistency: the index table and the per-hole entries must agree.
// A stale index ("open" beside a fixed entry) is the most common way a holes
// ledger starts to lie, so the gate checks it.

export type HoleStatus = "open" | "assumption" | "fixed";

export interface HolesReport {
  index: Map<string, HoleStatus>;
  entries: Map<string, HoleStatus | null>;
  problems: string[];
}

const STATUSES: HoleStatus[] = ["open", "assumption", "fixed"];

export function checkHoles(markdown: string): HolesReport {
  const text = markdown.replace(/<!--[\s\S]*?-->/g, "");
  const index = new Map<string, HoleStatus>();
  const entries = new Map<string, HoleStatus | null>();
  const problems: string[] = [];

  let current: string | null = null;
  for (const line of text.split(/\r?\n/)) {
    const row = line.match(/^\|\s*(H-\d+)\s*\|(.*)\|\s*$/);
    if (row) {
      const cells = row[2].split("|").map((c) => c.trim().toLowerCase());
      const status = cells.find((c): c is HoleStatus => (STATUSES as string[]).includes(c));
      if (!status) problems.push(`${row[1]}: index row has no status (open, assumption or fixed)`);
      else if (index.has(row[1])) problems.push(`${row[1]}: listed twice in the index`);
      else index.set(row[1], status);
      continue;
    }
    const heading = line.match(/^##\s+(H-\d+)\b/);
    if (heading) {
      current = heading[1];
      if (entries.has(current)) problems.push(`${current}: has two entries`);
      entries.set(current, null);
      continue;
    }
    if (/^##\s/.test(line)) current = null;
    if (current && entries.get(current) === null) {
      const m = line.match(/^\*\*(OPEN|ASSUMPTION|FIXED)\*\*/);
      if (m) entries.set(current, m[1].toLowerCase() as HoleStatus);
    }
  }

  for (const [id, status] of index) {
    if (!entries.has(id)) problems.push(`${id}: in the index but has no "## ${id}" entry`);
    else if (entries.get(id) === null) problems.push(`${id}: entry has no **OPEN** / **ASSUMPTION** / **FIXED** status line`);
    else if (entries.get(id) !== status) problems.push(`${id}: index says ${status}, entry says ${entries.get(id)}`);
  }
  for (const id of entries.keys()) {
    if (!index.has(id)) problems.push(`${id}: has an entry but no row in the index`);
  }
  return { index, entries, problems };
}
