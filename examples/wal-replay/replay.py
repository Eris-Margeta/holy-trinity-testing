"""Replay of an append-only log after a crash.

A record on disk is: 1 length byte, the payload, 1 checksum byte (sum mod 256).
A crash can leave the last record torn (partial). Recovery must stop at the
first record that does not verify: everything after it is of unknown origin.

spec/WalReplay.bend is the executable model of `replay`; its laws are the same
scenarios in spec/WalReplayTable.bend, which prints them to predictions.txt; test_replay.py runs them against this code.
"""


def encode(values):
    out = bytearray()
    for v in values:
        payload = str(v).encode()
        out += bytes([len(payload)]) + payload + bytes([sum(payload) % 256])
    return bytes(out)


def _records(image):
    """Yield (ok, value, next_offset) for each record frame in the image."""
    pos = 0
    while pos < len(image):
        size = image[pos]
        end = pos + 1 + size + 1
        if end > len(image):
            yield False, None, len(image)
            return
        payload = image[pos + 1 : pos + 1 + size]
        ok = image[end - 1] == sum(payload) % 256
        yield ok, int(payload) if ok else None, end
        pos = end


def replay_buggy(image):
    """Skips a bad record and keeps going: "recover as much as possible".

    BUG: whatever follows a torn record was never acknowledged in this order.
    Applying it produces a state with a gap, which no run of the program wrote.
    """
    state = []
    for ok, value, _ in _records(image):
        if ok:
            state.append(value)
    return state


def replay_fixed(image):
    """Stops at the first record that does not verify (the model's rule)."""
    state = []
    for ok, value, _ in _records(image):
        if not ok:
            break
        state.append(value)
    return state
