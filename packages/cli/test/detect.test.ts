import assert from "node:assert/strict";
import { test } from "node:test";
import { candidates, detect, formatAssessment, scoreOf, verdictOf } from "../src/detect.js";
import { BUTTON_TSX, cleanup, CRUD_PY, fixture, LEASE_GO, STORAGE_RS } from "./helpers.js";

test("detects languages, frameworks and the test command", () => {
  const root = fixture({
    "Cargo.toml": '[dependencies]\ntokio = "1"\nrocksdb = "0.22"\n',
    "src/storage/wal.rs": STORAGE_RS,
    "src/main.rs": "fn main() {}\n",
    "web/package.json": "{}",
    "web/src/Button.tsx": BUTTON_TSX,
  });
  try {
    const d = detect(root);
    assert.deepEqual(d.languages.map((l) => l.name), ["Rust", "TypeScript"]);
    assert.deepEqual(d.frameworks, ["RocksDB", "Tokio"]);
    assert.equal(d.testCommand, "cargo test");
    assert.equal(d.truncated, false);
  } finally {
    cleanup(root);
  }
});

test("a write-ahead log directory is a strong fit, with reasons", () => {
  const root = fixture({ "src/storage/wal.rs": STORAGE_RS, "src/main.rs": "fn main() {}\n" });
  try {
    const d = detect(root);
    const area = d.areas.find((a) => a.path === "src/storage");
    assert.ok(area, "src/storage should be an area");
    assert.equal(area.verdict, "strong");
    assert.equal(area.signals[0].category.id, "durability");
    assert.match(area.reasons[0], /durability and crash recovery: \d+ hits \(.*fsync.*\) in wal\.rs/);
    assert.equal(d.overall, "good");
    assert.equal(candidates(d)[0].path, "src/storage");
  } finally {
    cleanup(root);
  }
});

test("leases and retries are recognised in another language", () => {
  const root = fixture({ "go.mod": "module x\nrequire go.etcd.io/etcd v3\n", "internal/lock/lease.go": LEASE_GO });
  try {
    const d = detect(root);
    const area = d.areas.find((a) => a.path === "internal/lock");
    assert.ok(area);
    assert.notEqual(area.verdict, "poor");
    const ids = area.signals.map((s) => s.category.id);
    assert.ok(ids.includes("distributed") && ids.includes("idempotency"));
    assert.deepEqual(d.frameworks, ["etcd"]);
    assert.equal(d.testCommand, "go test ./...");
  } finally {
    cleanup(root);
  }
});

test("a UI and CRUD repository is reported as not a good fit", () => {
  const root = fixture({
    "package.json": JSON.stringify({ dependencies: { react: "18" }, scripts: { test: "vitest" } }),
    "src/components/Button.tsx": BUTTON_TSX,
    "api/users.py": CRUD_PY,
  });
  try {
    const d = detect(root);
    assert.equal(d.overall, "poor");
    assert.equal(candidates(d).length, 0);
    assert.match(formatAssessment(d), /NOT A GOOD FIT/);
    assert.deepEqual(d.frameworks, ["React"]);
    assert.equal(d.testCommand, "npm test");
  } finally {
    cleanup(root);
  }
});

test("UI directories are penalised even when they mention risky words", () => {
  const words = "// retry queue transition state machine ledger balance\n".repeat(3);
  const root = fixture({
    "ui/A.tsx": words, "ui/B.tsx": words, "ui/c.css": "a{}",
    "core/a.ts": words, "core/b.ts": words,
  });
  try {
    const d = detect(root);
    const ui = d.areas.find((a) => a.path === "ui");
    const core = d.areas.find((a) => a.path === "core");
    assert.ok(ui && core);
    assert.ok(ui.score < core.score, `ui ${ui.score} should score below core ${core.score}`);
    assert.ok(ui.reasons.some((r) => /mostly UI/.test(r)));
  } finally {
    cleanup(root);
  }
});

test("tests, vendored code and build output are not scored", () => {
  const root = fixture({
    "tests/wal_test.rs": STORAGE_RS,
    "node_modules/pkg/wal.js": STORAGE_RS,
    "target/debug/wal.rs": STORAGE_RS,
    "trinity/notes.py": STORAGE_RS,
    "src/lib.rs": "pub fn add(a: u32, b: u32) -> u32 { a + b }\n",
  });
  try {
    const d = detect(root);
    assert.equal(d.overall, "poor");
    assert.deepEqual(d.areas.map((a) => a.path).sort(), ["src", "tests"]);
    assert.equal(d.areas.find((a) => a.path === "tests")?.score, 0);
  } finally {
    cleanup(root);
  }
});

test("package.json without a test script gives no test command", () => {
  const root = fixture({ "package.json": "{}", "index.js": "console.log(1)\n" });
  try {
    assert.equal(detect(root).testCommand, null);
  } finally {
    cleanup(root);
  }
});

test("score curve is monotonic and bounded", () => {
  assert.equal(scoreOf(0), 0);
  assert.ok(scoreOf(10) < scoreOf(20) && scoreOf(20) < scoreOf(60));
  assert.ok(scoreOf(1000) <= 100);
  assert.equal(verdictOf(60), "strong");
  assert.equal(verdictOf(59), "possible");
  assert.equal(verdictOf(29), "poor");
});
