"""Failing test first: the TLC counter-example, replayed on real code.

    python3 -m unittest -v test_lease.py               # fenced resource: OK
    IMPL=buggy python3 -m unittest -v test_lease.py    # the hole: FAILED

Pinned to hole H-01 in README.md (config LeaseFencing_Broken.cfg, invariant
NoStaleWrite). Trace: Grant(1), Tick, Tick, Grant(2), Write(2), Write(1).
"""
import os
import unittest

from lease import BuggyResource, Client, Clock, FencedResource, LockServer

Resource = BuggyResource if os.environ.get("IMPL") == "buggy" else FencedResource


def world(skew):
    clock = Clock()
    server = LockServer(clock, lease_len=2)
    slow = Client("client-1", clock, skew=skew)
    exact = Client("client-2", clock)
    return clock, server, slow, exact, Resource()


class NoStaleWrite(unittest.TestCase):
    def test_counterexample_trace(self):
        clock, server, c1, c2, resource = world(skew=2)

        self.assertTrue(server.grant(c1))    # Grant(1)
        clock.tick()                         # Tick
        clock.tick()                         # Tick: expired on the server clock
        self.assertTrue(server.grant(c2))    # Grant(2)
        self.assertTrue(c2.write(resource, "from client-2"))  # Write(2)

        # Client 1's clock is 2 ticks behind: it still believes it holds the lease.
        self.assertTrue(c1.believes_it_holds_lease())
        c1.write(resource, "from client-1")  # Write(1)

        self.assertFalse(resource.stale_write_accepted, "stale write accepted")
        self.assertEqual(resource.value, "from client-2")

    def test_no_skew_is_safe_even_without_fencing(self):
        """Mirrors LeaseFencing_NoSkew.cfg: the skew is what breaks it."""
        clock, server, c1, c2, resource = world(skew=0)
        server.grant(c1)
        clock.tick(2)
        server.grant(c2)
        c2.write(resource, "from client-2")
        self.assertFalse(c1.write(resource, "from client-1"))
        self.assertFalse(resource.stale_write_accepted)


if __name__ == "__main__":
    unittest.main()
