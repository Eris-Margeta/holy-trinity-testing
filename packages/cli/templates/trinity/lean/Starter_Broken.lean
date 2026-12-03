/-! Negative control for Starter.lean. Run: `lean Starter_Broken.lean` (must report an error).

    ABSTRACTS: <path/to/file>:<function> at commit <hash>   <- fill this in.

    The same rule with its guard removed: every reservation is accepted, even
    one larger than the stock. The law "an accepted reservation removes exactly
    `qty`" is stated on one concrete case and must NOT check; expected.tsv
    says `cex:error`. If this file ever checks, the gate fails: the law has
    become too weak to notice a missing guard. Replace it with the broken
    version of YOUR rule. -/
namespace StarterBroken

/-- The bug: no `qty ≤ stock` guard. -/
def reserve (stock qty : Nat) : Nat × Bool :=
  (stock - qty, true)

/-- Must fail: reserving 2 from a stock of 1 is accepted, but removes only 1. -/
theorem reserve_exact_broken : (reserve 1 2).2 = true ∧ (reserve 1 2).1 + 2 = 1 := by
  decide

end StarterBroken
