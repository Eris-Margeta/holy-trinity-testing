"""A lease (time-limited lock) around a shared resource.

One class per actor, mirroring spec/LeaseFencing.tla:

  LockServer  grants the lease to one client at a time, on TRUE time.
              Every grant carries a larger token.
  Client      decides "do I still hold the lease?" on its OWN clock,
              which may run behind true time (skew).
  Resource    the thing being protected. The fixed version rejects a write
              whose token is older than the newest token it has accepted
              (a fencing token). The buggy version trusts the client.
"""


class Clock:
    """True time, advanced explicitly so tests are deterministic."""

    def __init__(self):
        self.now = 0

    def tick(self, n=1):
        self.now += n


class LockServer:
    def __init__(self, clock, lease_len):
        self.clock = clock
        self.lease_len = lease_len
        self.expires_at = 0
        self.token = 0

    def grant(self, client):
        if self.clock.now < self.expires_at:
            return False  # someone else still holds it
        self.token += 1
        self.expires_at = self.clock.now + self.lease_len
        client.token = self.token
        client.expires_at = self.expires_at
        return True


class Client:
    def __init__(self, name, clock, skew=0):
        self.name = name
        self.clock = clock
        self.skew = skew  # how far behind true time this client's clock runs
        self.token = 0
        self.expires_at = 0

    def believes_it_holds_lease(self):
        return self.token > 0 and (self.clock.now - self.skew) < self.expires_at

    def write(self, resource, value):
        if not self.believes_it_holds_lease():
            return False
        return resource.write(self.token, value)


class BuggyResource:
    """Trusts the lease: whoever calls write() must be the holder. Right?"""

    def __init__(self):
        self.value = None
        self.last_token = 0
        self.stale_write_accepted = False

    def write(self, token, value):
        if token < self.last_token:
            self.stale_write_accepted = True  # recorded for the test, not prevented
        self.last_token = max(self.last_token, token)
        self.value = value
        return True


class FencedResource(BuggyResource):
    """The fix: reject any write older than the newest token already accepted."""

    def write(self, token, value):
        if token < self.last_token:
            return False
        return super().write(token, value)
