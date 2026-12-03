# wal-fsync-order (TLA+)

**The promise:** once the caller is told "committed", the record survives a
power cut.

**The bug:** the code creates a log file, writes the record, calls `fsync` on
the file and acknowledges. The file's *content* is durable. The *directory
entry* that names the file is not: it becomes durable only when the parent
directory is synced. Cut the power and the bytes are on disk with no name
pointing at them.

Tests on a real filesystem do not see this. Without a real power cut the page
cache hides it, and "we do call fsync" is true.

## 1. The model

[`spec/WalFsyncOrder.tla`](spec/WalFsyncOrder.tla) has six boolean variables:
what the running process sees (`vData`, `vDirent`), what is durable (`dData`,
`dDirent`), whether the caller was acknowledged, whether the process is up.
`Crash` drops the volatile view; `Recover` restores it from the durable one.
The acknowledgement rule is a config switch:

| Config | `AckPolicy` | Meaning |
|---|---|---|
| `WalFsyncOrder.cfg` | `AfterBothFsyncs` | the fixed behaviour |
| `WalFsyncOrder_NoDirFsync.cfg` | `AfterFileFsync` | the code as first written |
| `WalFsyncOrder_Broken.cfg` | `AfterWrite` | no fsync at all (sanity control) |

## 2. The counter-example

```sh
cd spec
java -cp tla2tools.jar tlc2.TLC -config WalFsyncOrder_NoDirFsync.cfg WalFsyncOrder.tla
```

```
Error: Invariant AckedDataSurvivesCrash is violated.
...
26 states generated, 17 distinct states found, 2 states left on queue.
```

The trace TLC prints is the shortest one:
`CreateFile → WriteData → FsyncFile → Ack → Crash → Recover`, ending with
`acked = TRUE`, `dData = TRUE`, `vDirent = FALSE`. Acknowledged, durable bytes,
no file.

## 3. The failing test

[`test_wal.py`](test_wal.py) replays that trace on the implementation, using a
small simulated disk ([`simdisk.py`](simdisk.py)) that keeps "written" and
"durable" apart and can cut power after any operation.

```sh
IMPL=buggy python3 -m unittest test_wal.py
```

```
FAIL: test_counterexample_trace (test_wal.AckedDataSurvivesCrash.test_counterexample_trace)
AssertionError: None != b'put k=v\n' : acknowledged record lost after power cut
...
FAILED (failures=6)
```

(One failure for the trace, five sub-test failures for the crash points at or
after the acknowledgement.)

## 4. The fix

[`wal_fixed.py`](wal_fixed.py) adds one line: `disk.fsync_dir()` before
returning. Compare with [`wal_buggy.py`](wal_buggy.py).

```sh
python3 -m unittest test_wal.py
```

```
Ran 2 tests in 0.001s

OK
```

## 5. The model, re-checked

```sh
cd spec
java -cp tla2tools.jar tlc2.TLC -config WalFsyncOrder.cfg WalFsyncOrder.tla
```

```
Model checking completed. No error has been found.
25 states generated, 14 distinct states found, 0 states left on queue.
```

## 6. The gate

[`expected.tsv`](expected.tsv) keeps all three results pinned. The two broken
configs stay forever as negative controls: if someone "simplifies" the model
until it can no longer find the bug, the gate fails.

```sh
npx holy-trinity check
```

```
  ok    spec/WalFsyncOrder.tla + WalFsyncOrder.cfg  green
  ok    spec/WalFsyncOrder.tla + WalFsyncOrder_NoDirFsync.cfg  cex:AckedDataSurvivesCrash
        ok    replay python3 -m unittest -q test_wal.AckedDataSurvivesCrash.test_counterexample_trace  passes
        ok    replay IMPL=buggy python3 -m unittest -q test_wal.AckedDataSurvivesCrash.test_counterexample_trace  fails, as declared
  ok    spec/WalFsyncOrder.tla + WalFsyncOrder_Broken.cfg  cex:AckedDataSurvivesCrash

3 as expected, 0 failed, 0 skipped.
Every green row has a negative control: ok.
MODELS: headers: ok.
```

## Holes

| ID | Found by | Status | One line |
|---|---|---|---|
| H-01 | `WalFsyncOrder_NoDirFsync.cfg` (`AckedDataSurvivesCrash`); `test_wal.py::test_counterexample_trace` | fixed | Acknowledged record lost when power fails before the directory is synced. |

## What the model does not cover

One file, one record, no torn writes, no fsync failures, and a filesystem that
follows the POSIX rule about directory entries. Each of those is a switch you
could add. The model checks the design; the test checks this code.
