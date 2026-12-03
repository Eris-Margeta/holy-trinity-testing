#!/usr/bin/env bash
# Runs every example end to end:
#   1. the gate (expected.tsv) through the CLI, for the tools that are installed;
#   2. the real-code tests against the fixed implementation (must pass);
#   3. the same tests against the buggy implementation (must FAIL: this is the
#      negative control for the tests themselves).
#
# Usage: examples/run-all.sh            (from anywhere)
# Needs: python3; node + a built CLI (cd packages/cli && npm install && npm run build);
#        optionally java + tla2tools.jar (TLA2TOOLS_JAR), lean, bend.
set -u
cd "$(dirname "$0")"
CLI="../packages/cli/dist/src/cli.js"
fail=0

for dir in */; do
  name="${dir%/}"
  echo "== $name"

  if [ -f "$CLI" ]; then
    node "$CLI" check --cwd "$name" --skip-missing || fail=1
  else
    echo "  (CLI not built: skipping the gate)"
  fi

  if (cd "$name" && python3 -m unittest -q >/dev/null 2>&1); then
    echo "  ok    tests pass on the fixed implementation"
  else
    echo "  FAIL  tests should pass on the fixed implementation"
    fail=1
  fi

  if (cd "$name" && IMPL=buggy python3 -m unittest -q >/dev/null 2>&1); then
    echo "  FAIL  tests should fail on the buggy implementation"
    fail=1
  else
    echo "  ok    tests fail on the buggy implementation (the hole is pinned)"
  fi
done

if [ "$fail" -ne 0 ]; then
  echo "SOME EXAMPLES DID NOT BEHAVE AS DOCUMENTED"
  exit 1
fi
echo "ALL EXAMPLES BEHAVE AS DOCUMENTED"
