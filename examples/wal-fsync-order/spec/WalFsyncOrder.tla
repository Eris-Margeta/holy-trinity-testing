------------------------- MODULE WalFsyncOrder -------------------------
(* MODELS: wal_fixed.py:commit_first_record, recover at 728c6d7 *)
(* A write-ahead log file that is created, written, fsynced, and acknowledged.
   Two things must reach the disk before the client may be told "done":
     - the file data      (fsync of the file), and
     - the directory entry (fsync of the parent directory) that names the new file.
   Crash drops everything that is only in the volatile page cache.
   Invariant AckedDataSurvivesCrash: after recovery, acknowledged data is still there. *)
EXTENDS Naturals

CONSTANT AckPolicy   \* "AfterBothFsyncs": ack only when data and dirent are durable
                     \* "AfterFileFsync":  ack after fsync(file), directory not synced
                     \* "AfterWrite":      ack as soon as the write call returns

VARIABLES
  vData,     \* data visible to the running process (page cache view)
  vDirent,   \* directory entry visible to the running process
  dData,     \* data durable on disk
  dDirent,   \* directory entry durable on disk
  acked,     \* client was told the write is committed
  up         \* process is running (FALSE between crash and recovery)

vars == <<vData, vDirent, dData, dDirent, acked, up>>

TypeOK == /\ {vData, vDirent, dData, dDirent, acked, up} \subseteq BOOLEAN

Init == /\ vData = FALSE /\ vDirent = FALSE /\ dData = FALSE /\ dDirent = FALSE
        /\ acked = FALSE /\ up = TRUE

CreateFile == /\ up /\ ~vDirent /\ vDirent' = TRUE
              /\ UNCHANGED <<vData, dData, dDirent, acked, up>>

WriteData == /\ up /\ vDirent /\ ~vData /\ vData' = TRUE
             /\ UNCHANGED <<vDirent, dData, dDirent, acked, up>>

FsyncFile == /\ up /\ vData /\ ~dData /\ dData' = TRUE
             /\ UNCHANGED <<vData, vDirent, dDirent, acked, up>>

FsyncDir == /\ up /\ vDirent /\ ~dDirent /\ dDirent' = TRUE
            /\ UNCHANGED <<vData, vDirent, dData, acked, up>>

AckGuard == CASE AckPolicy = "AfterBothFsyncs" -> dData /\ dDirent
              [] AckPolicy = "AfterFileFsync"  -> dData
              [] OTHER                         -> vData

Ack == /\ up /\ ~acked /\ AckGuard /\ acked' = TRUE
       /\ UNCHANGED <<vData, vDirent, dData, dDirent, up>>

\* Power loss: the cache is gone, only the durable state remains.
Crash == /\ up /\ up' = FALSE
         /\ vData' = FALSE /\ vDirent' = FALSE
         /\ UNCHANGED <<dData, dDirent, acked>>

\* Recovery: the process sees exactly what was durable.
Recover == /\ ~up /\ up' = TRUE
           /\ vData' = dData /\ vDirent' = dDirent
           /\ UNCHANGED <<dData, dDirent, acked>>

Next == CreateFile \/ WriteData \/ FsyncFile \/ FsyncDir \/ Ack \/ Crash \/ Recover

Spec == Init /\ [][Next]_vars

\* The property: once acknowledged and the process is running again, the data is visible.
AckedDataSurvivesCrash == (up /\ acked) => (vData /\ vDirent)
=======================================================================
