"""A tiny simulated disk with a page cache.

Real filesystems hide the difference between "written" and "durable" until the
power goes out. This simulation makes the difference explicit so a test can cut
power at any step:

  write(name, data)  reaches the page cache only
  fsync(name)        makes the file's content durable
  fsync_dir()        makes the directory entries (file names) durable
  crash()            drops the page cache; only durable state remains
"""


class PowerCut(Exception):
    """Raised when the injected crash point is reached."""


class SimDisk:
    def __init__(self, crash_after_ops=None):
        self.cache = {}          # name -> bytes, what the running process sees
        self.disk_data = {}      # name -> bytes, durable content
        self.disk_names = set()  # durable directory entries
        self.ops = 0
        self.crash_after_ops = crash_after_ops

    def _step(self):
        if self.crash_after_ops is not None and self.ops >= self.crash_after_ops:
            self.crash()
            raise PowerCut()
        self.ops += 1

    def create(self, name):
        self._step()
        self.cache[name] = b""

    def write(self, name, data):
        self._step()
        self.cache[name] += data

    def fsync(self, name):
        self._step()
        self.disk_data[name] = self.cache[name]

    def fsync_dir(self):
        self._step()
        self.disk_names = set(self.cache)

    def crash(self):
        """Power loss, then restart: the process sees exactly what was durable."""
        self.cache = {n: self.disk_data.get(n, b"") for n in self.disk_names}
        self.crash_after_ops = None

    def read(self, name):
        return self.cache.get(name)
