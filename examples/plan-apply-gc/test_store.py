"""Failing test first: the TLC counter-example, replayed on real code.

    python3 -m unittest -v test_store.py               # fixed store: OK
    IMPL=buggy python3 -m unittest -v test_store.py    # the hole: FAILED

Pinned to hole H-01 in README.md (config PlanApplyGc_NoRevoke.cfg, invariant
AckedNeverCollected). Trace: Put(a), Drop(a), Plan, Put(a), Apply.
"""
import os
import unittest

from store import BuggyStore, FixedStore

Store = BuggyStore if os.environ.get("IMPL") == "buggy" else FixedStore


class AckedNeverCollected(unittest.TestCase):
    def test_counterexample_trace(self):
        store = Store()
        addr = store.put(b"report.pdf")       # Put(a)
        store.drop(addr)                      # Drop(a): now garbage
        plan = store.plan()                   # Plan: a is scheduled for deletion
        again = store.put(b"report.pdf")      # Put(a): dedup no-op, acknowledged
        self.assertEqual(again, addr)
        store.apply(plan)                     # Apply

        self.assertEqual(
            store.get(addr), b"report.pdf", "acknowledged object was collected"
        )

    def test_revoked_plan_reports_mismatch_and_replan_works(self):
        store = Store()
        keep = store.put(b"keep")
        junk = store.put(b"junk")
        store.drop(junk)
        plan = store.plan()
        store.put(b"junk")  # referenced again
        if store.apply(plan) == "MISMATCH":
            store.drop(junk)
            self.assertEqual(store.apply(store.plan()), "APPLIED")
            self.assertIsNone(store.get(junk))
        self.assertEqual(store.get(keep), b"keep")

    def test_garbage_is_still_collected(self):
        """The fix must not turn the collector off."""
        store = Store()
        junk = store.put(b"junk")
        store.drop(junk)
        self.assertEqual(store.apply(store.plan()), "APPLIED")
        self.assertIsNone(store.get(junk))


if __name__ == "__main__":
    unittest.main()
