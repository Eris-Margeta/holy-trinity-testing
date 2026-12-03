# Starter executable model (Bend 2; pin the version you install, the language is young).
# Run: bend Starter.bend      Pass = "ALL PROOFS CHECK".
#
# MODELS: <path/to/file>:<function> at commit <hash>   <- fill this in.
#
# The pattern: the model of a mechanism is ordinary code. A `law` states that a
# concrete scenario evaluates to a fixed value; the checker proves it by
# normalisation. Then replay the SAME scenarios against the real code in a test,
# so the model and the program cannot drift apart.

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

# What recovery returned is a prefix of what was written.
law recovered_is_prefix:
  {is_prefix([10n, 20n], [10n, 20n, 30n]) == True{} : Bool}

def recovered_is_prefix():
  {==}

# Negative control: a state with a gap is NOT a prefix (the checker can say False).
law gap_is_not_prefix:
  {is_prefix([10n, 30n], [10n, 20n, 30n]) == False{} : Bool}

def gap_is_not_prefix():
  {==}
