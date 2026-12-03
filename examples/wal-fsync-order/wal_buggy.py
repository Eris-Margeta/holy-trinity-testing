"""Write-ahead log, as first written. Passes every ordinary test.

The file content is fsynced, so "we do call fsync" is true. The directory entry
that names the new file is not. After a power cut the bytes are on the disk and
no file name points at them.
"""

LOG = "wal-000001.log"


def commit_first_record(disk, record):
    """Create the log, store `record`, return True once it is acknowledged."""
    disk.create(LOG)
    disk.write(LOG, record)
    disk.fsync(LOG)
    return True  # BUG: acknowledged before the directory entry is durable


def recover(disk):
    return disk.read(LOG)
