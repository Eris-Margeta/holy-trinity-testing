# Negative control for Starter.bend. Run: bend Starter_Broken.bend
# Must print SOME PROOFS FAIL at the law below; expected.tsv says
# cex:recovered_with_gap_is_prefix. If it ever checks, the gate fails: the model
# no longer notices a gap. Replace it with the broken version of YOUR rule.
#
# MODELS: <path/to/file>:<function> at commit <hash>   <- fill this in.

import Base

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

# Deliberately false: recovery that skipped record 20 is claimed to be a prefix.
law recovered_with_gap_is_prefix:
  {is_prefix([10n, 30n], [10n, 20n, 30n]) == True{} : Bool}

def recovered_with_gap_is_prefix():
  {==}
