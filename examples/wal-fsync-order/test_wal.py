"""Failing test first: the TLC counter-example, replayed on real code.

    python3 -m unittest -v test_wal.py               # fixed implementation: OK
    IMPL=buggy python3 -m unittest -v test_wal.py    # the hole: FAILED

Pinned to hole H-01 in ../README.md (config WalFsyncOrder_NoDirFsync.cfg,
invariant AckedDataSurvivesCrash).
"""
import importlib
import os
import unittest

from simdisk import PowerCut, SimDisk

wal = importlib.import_module("wal_" + os.environ.get("IMPL", "fixed"))
RECORD = b"put k=v\n"


class AckedDataSurvivesCrash(unittest.TestCase):
    def test_counterexample_trace(self):
        """H-01: CreateFile, WriteData, FsyncFile, Ack, Crash, Recover."""
        disk = SimDisk()
        acked = wal.commit_first_record(disk, RECORD)
        self.assertTrue(acked)
        disk.crash()
        self.assertEqual(
            wal.recover(disk), RECORD, "acknowledged record lost after power cut"
        )

    def test_every_crash_point(self):
        """Cut power after every possible number of disk operations."""
        for cut in range(0, 8):
            with self.subTest(crash_after_ops=cut):
                disk = SimDisk(crash_after_ops=cut)
                try:
                    acked = wal.commit_first_record(disk, RECORD)
                except PowerCut:
                    acked = False
                if acked:
                    disk.crash()
                    self.assertEqual(wal.recover(disk), RECORD)
                else:
                    # Not acknowledged: the record may or may not be there, but
                    # it must never be a partial or foreign value.
                    self.assertIn(wal.recover(disk), (None, b"", RECORD))


if __name__ == "__main__":
    unittest.main()
