"""Failing test first: the model's prediction table, replayed on real code.

    python3 -m unittest -v test_replay.py               # fixed replay: OK
    IMPL=buggy python3 -m unittest -v test_replay.py    # the hole: FAILED

Pinned to hole H-01 in README.md (law torn_middle_stops_replay).
"""
import json
import re
import os
import pathlib
import unittest

import replay as impl

replay = impl.replay_buggy if os.environ.get("IMPL") == "buggy" else impl.replay_fixed


def load_predictions():
    """predictions.txt is what spec/WalReplayTable.bend prints (the gate keeps the two equal).
    Bend's notation -> JSON: WalReplay.Ok{10n} -> 10, WalReplay.Torn{} -> null, 3n -> 3, (a, b) -> [a, b]."""
    text = pathlib.Path(__file__).with_name("predictions.txt").read_text()
    text = re.sub(r"\w+\.Ok\{(\d+)n\}", r"\1", text)
    text = re.sub(r"\w+\.Torn\{\}", "null", text)
    text = re.sub(r"\b(\d+)n\b", r"\1", text)
    text = text.replace("(", "[").replace(")", "]")
    return [{"records": records, "state": state} for records, state in json.loads(text)]


TABLE = load_predictions()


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
        self.assertEqual(len(TABLE), 9, "the model prints nine scenarios")
        for row in TABLE:
            with self.subTest(records=row["records"]):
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
