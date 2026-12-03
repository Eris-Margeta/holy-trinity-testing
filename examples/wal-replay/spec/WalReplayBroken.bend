# MODELS: replay.py:replay_buggy at 728c6d7
# Replay of an append-only log over every crash prefix is prefix-consistent.
# A crash leaves the first k records intact, optionally followed by one torn (partial) record.
# replay() applies records until the first torn one and stops.
# Property: for every k (and with/without a torn tail), replay(image) is a prefix of the
# state produced by replaying the full log, and it never contains a value that was not written.
# The laws are closed computations: `bend WalReplay.bend` normalizes them, `{==}` proves them.

import Base

type Rec is Data:
  Ok{v: Nat}
  Torn{}

def take(n: Nat, xs: List<Rec>) -> List<Rec>:
  match n:
    case 0n:
      []
    case 1n+p:
      match xs:
        case Nil{}:
          []
        case Con{h, t}:
          Con{h, take(p, t)}

# State = list of applied values; stop at the first torn record.
def replay(xs: List<Rec>) -> List<Nat>:
  match xs:
    case Nil{}:
      []
    case Con{h, t}:
      match h:
        case Ok{v}:
          Con{v, replay(t)}
        case Torn{}:
          replay(t)

def is_prefix(a: List<Nat>, b: List<Nat>) -> Bool:
  match a:
    case Nil{}:
      True{}
    case Con{x, xt}:
      match b:
        case Nil{}:
          False{}
        case Con{y, yt}:
          Bool.and(Nat.is_eq(x, y), is_prefix(xt, yt))

def len(xs: List<Nat>) -> Nat:
  match xs:
    case Nil{}:
      0n
    case Con{_, t}:
      1n+len(t)

def append_torn(xs: List<Rec>) -> List<Rec>:
  match xs:
    case Nil{}:
      [Torn{}]
    case Con{h, t}:
      Con{h, append_torn(t)}

# The log under test (a function, so every use gets a fresh copy: lists are linear in Bend 2).
def log5() -> List<Rec>:
  [Ok{10n}, Ok{20n}, Ok{30n}, Ok{40n}, Ok{50n}]

# Check every crash prefix k = n, n-1, ..., 1 (k = 0 is the empty image), with and without a torn record after it.
def all_prefixes(+n: Nat) -> Bool:
  match n:
    case 0n:
      True{}
    case 1n+p:
      Bool.and(Bool.and(
          is_prefix(replay(take(n, log5())), replay(log5())),
          is_prefix(replay(append_torn(take(n, log5()))), replay(log5()))),
        all_prefixes(p))

# Every crash image of a 5-record log replays to a prefix of the full state.
law every_crash_prefix_consistent:
  {all_prefixes(5n) == True{} : Bool}

def every_crash_prefix_consistent():
  {==}

# A torn record in the middle hides everything after it: replay stops there (state length 2).
law torn_middle_stops_replay:
  {len(replay([Ok{1n}, Ok{2n}, Torn{}, Ok{4n}])) == 2n : Nat}

def torn_middle_stops_replay():
  {==}

# Negative control: a state that skips a record is NOT a prefix (the checker can say False).
law gap_is_not_prefix:
  {is_prefix([10n, 30n], [10n, 20n, 30n]) == False{} : Bool}

def gap_is_not_prefix():
  {==}
