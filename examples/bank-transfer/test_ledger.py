"""Failing test first: the Lean theorems, turned into tests on real code.

    python3 -m unittest -v test_ledger.py               # fixed ledger: OK
    IMPL=buggy python3 -m unittest -v test_ledger.py    # the hole: FAILED

Pinned to hole H-01 in README.md (theorem replay_after_any_history).
"""
import os
import unittest

from ledger import BuggyLedger, FixedLedger

Ledger = BuggyLedger if os.environ.get("IMPL") == "buggy" else FixedLedger


class Transfers(unittest.TestCase):
    def test_conserves_total(self):  # theorem apply_conserves
        ledger = Ledger(100, 50)
        for tid, amount in enumerate([30, 500, 70, 1, 0]):
            ledger.apply(tid, amount)
            self.assertEqual(ledger.total(), 150)

    def test_overdraft_rejected(self):  # theorem transfer_rejects
        ledger = Ledger(10, 0)
        ledger.apply(1, 11)
        self.assertEqual((ledger.a, ledger.b), (10, 0))

    def test_immediate_retry_is_a_no_op(self):  # theorem apply_idempotent
        ledger = Ledger(100, 0)
        ledger.apply(1, 30)
        ledger.apply(1, 30)
        self.assertEqual((ledger.a, ledger.b), (70, 30))

    def test_retry_after_any_history(self):  # theorem replay_after_any_history
        """H-01: the retry arrives late, after other transfers."""
        for others in range(0, 12):
            with self.subTest(transfers_in_between=others):
                ledger = Ledger(1000, 0)
                ledger.apply(1, 30)
                for k in range(others):
                    ledger.apply(100 + k, 1)
                before = (ledger.a, ledger.b)
                ledger.apply(1, 30)  # the late retry
                self.assertEqual((ledger.a, ledger.b), before, "transfer applied twice")


if __name__ == "__main__":
    unittest.main()
