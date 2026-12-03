"""Write-ahead log, fixed: acknowledge only after BOTH fsyncs.

Matches spec/WalFsyncOrder.tla with AckPolicy = "AfterBothFsyncs".
"""

LOG = "wal-000001.log"


def commit_first_record(disk, record):
    """Create the log, store `record`, return True once it is acknowledged."""
    disk.create(LOG)
    disk.write(LOG, record)
    disk.fsync(LOG)
    disk.fsync_dir()  # the fix: the file name must survive too
    return True


def recover(disk):
    return disk.read(LOG)
