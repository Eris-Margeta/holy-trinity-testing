"""Failing test first: the model's prediction table, replayed on real code.

    python3 -m unittest -v test_replay.py               # fixed replay: OK
    IMPL=buggy python3 -m unittest -v test_replay.py    # the hole: FAILED

Pinned to hole H-01 in README.md (law torn_middle_stops_replay).
"""
import json
import os
import pathlib
import unittest

import replay as impl

replay = impl.replay_buggy if os.environ.get("IMPL") == "buggy" else impl.replay_fixed
TABLE = json.loads(pathlib.Path(__file__).with_name("scenarios.json").read_text())


def image_of(records):
    """Build the on-disk bytes; a torn record is a frame cut short."""
    out = b""
    for i, r in enumerate(records):
        if r is not None:
            out += impl.encode([r])
            continue
        frame = bytearray(impl.encode([99]))
        if i == len(records) - 1:
            out += bytes(frame[:-2])  # cut short by the crash
        else:
            frame[-1] ^= 0xFF  # damaged in place; later frames follow it
            out += bytes(frame)
    return out


def is_prefix(a, b):
    return a == b[: len(a)]


class ReplayMatchesModel(unittest.TestCase):
    def test_prediction_table(self):
        for row in TABLE["scenarios"]:
            with self.subTest(law=row["law"], records=row["records"]):
                self.assertEqual(replay(image_of(row["records"])), row["state"])

    def test_every_byte_cut_is_prefix_consistent(self):
        """Stronger than the table: cut the image at EVERY byte, not only at
        record boundaries. The recovered state must be a prefix of the full one."""
        full = [10, 20, 30, 40, 50]
        image = impl.encode(full)
        for cut in range(len(image) + 1):
            with self.subTest(cut_at_byte=cut):
                self.assertTrue(is_prefix(replay(image[:cut]), full))


if __name__ == "__main__":
    unittest.main()
