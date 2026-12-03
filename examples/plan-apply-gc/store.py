"""A content-addressed store with two-phase garbage collection.

    put(data)    store bytes under their hash; acknowledge with the address.
                 Storing bytes that are already there is a dedup no-op.
    drop(addr)   release the caller's reference.
    plan()       list unreferenced objects + a fingerprint of the store listing.
    apply(plan)  delete the planned objects if the fingerprint still matches,
                 otherwise answer "MISMATCH" so the caller plans again.

Mirrors spec/PlanApplyGc.tla.
"""
import hashlib


def address(data):
    return hashlib.sha256(data).hexdigest()[:12]


class BuggyStore:
    def __init__(self):
        self.objects = {}   # address -> bytes on disk
        self.refs = set()   # addresses with an acknowledged, not-dropped put
        self.pending = None

    def _fingerprint(self):
        return hashlib.sha256("\n".join(sorted(self.objects)).encode()).hexdigest()

    def put(self, data):
        addr = address(data)
        if addr not in self.objects:
            self.objects[addr] = data
        # BUG: when the bytes were already stored nothing on disk changes, so a
        # pending plan that names this address still passes its fingerprint check.
        self.refs.add(addr)
        return addr

    def drop(self, addr):
        self.refs.discard(addr)

    def get(self, addr):
        return self.objects.get(addr)

    def plan(self):
        self.pending = {
            "delete": sorted(set(self.objects) - self.refs),
            "fingerprint": self._fingerprint(),
        }
        return self.pending

    def apply(self, plan):
        if self.pending is not plan or plan["fingerprint"] != self._fingerprint():
            self.pending = None
            return "MISMATCH"
        for addr in plan["delete"]:
            del self.objects[addr]
        self.pending = None
        return "APPLIED"


class FixedStore(BuggyStore):
    """The fix: a put that names an address in the pending plan revokes the plan."""

    def put(self, data):
        if self.pending is not None and address(data) in self.pending["delete"]:
            self.pending = None
        return super().put(data)
