# MODELS: replay.py:replay_fixed at 728c6d7
# The prediction table: the model itself says what replay returns for each crash image.
# `bend WalReplayTable.bend` prints one (records, state) pair per scenario. The gate row
#   spec/WalReplayTable.bend  -  table:predictions.txt
# makes `npx holy-trinity check` fail when predictions.txt differs from this output byte
# for byte; `check --write-tables` writes the file. test_replay.py replays every row on
# the real code. Nobody edits predictions.txt by hand.
import Base
import ./WalReplay.bend as W

# Scenario inputs are functions: lists are linear, so each use needs a fresh copy.
def torn_middle() -> List<W.Rec>:
  [W.Ok{1n}, W.Ok{2n}, W.Torn{}, W.Ok{4n}]

def full() -> List<W.Rec>:
  W.log5()

def full_torn() -> List<W.Rec>:
  W.append_torn(W.log5())

def cut(k: Nat) -> List<W.Rec>:
  W.append_torn(W.take(k, W.log5()))

def none() -> List<W.Rec>:
  []

def main() -> List<(List<W.Rec> & List<Nat>)>:
  [ (torn_middle(), W.replay(torn_middle()))
  , (full(), W.replay(full()))
  , (full_torn(), W.replay(full_torn()))
  , (cut(4n), W.replay(cut(4n)))
  , (cut(3n), W.replay(cut(3n)))
  , (cut(2n), W.replay(cut(2n)))
  , (cut(1n), W.replay(cut(1n)))
  , (cut(0n), W.replay(cut(0n)))
  , (none(), W.replay(none()))
  ]
