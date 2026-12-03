"""A two-account ledger with idempotent transfers.

Every transfer carries an id. A client that does not hear back retries with the
same id; the ledger must apply it at most once, no matter how late the retry
arrives. spec/BankTransfer.lean proves this for the rule (`apply`) and for every
history length (`replay_after_any_history`).
"""
from collections import deque


def transfer(amount, a, b):
    """Move `amount` from A to B; reject (no change) if A cannot cover it."""
    if amount <= a:
        return a - amount, b + amount
    return a, b


class BuggyLedger:
    """Remembers only the most recent ids "to keep memory bounded".

    An immediate retry is deduplicated, so the obvious test passes. A retry that
    arrives after a few other transfers finds its id evicted and is applied again.
    """

    REMEMBER = 3

    def __init__(self, a, b):
        self.a, self.b = a, b
        self.applied = deque(maxlen=self.REMEMBER)  # BUG: ids fall out

    def apply(self, transfer_id, amount):
        if transfer_id in self.applied:
            return
        self.a, self.b = transfer(amount, self.a, self.b)
        self.applied.append(transfer_id)

    def total(self):
        return self.a + self.b


class FixedLedger(BuggyLedger):
    """The fix: an applied id is never forgotten (the Lean model's `applied` list).

    A real system that must bound this set needs an explicit rule the model also
    has, for example "reject ids older than the retention window".
    """

    def __init__(self, a, b):
        super().__init__(a, b)
        self.applied = set()

    def apply(self, transfer_id, amount):
        if transfer_id in self.applied:
            return
        self.a, self.b = transfer(amount, self.a, self.b)
        self.applied.add(transfer_id)
