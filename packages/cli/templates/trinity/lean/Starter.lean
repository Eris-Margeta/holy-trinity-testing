/-! Starter proof (Lean 4, core only: no Mathlib, no lakefile). Run: `lean Starter.lean`

    ABSTRACTS: <path/to/file>:<function> at commit <hash>   <- fill this in.

    The pattern: take ONE pure decision rule from your code (a guard, a bound, a
    selection rule), restate it as a small function, and prove what it must
    guarantee for ALL inputs. Replace `reserve` with your rule. -/
namespace Starter

/-- Reserve `qty` units from `stock`. Returns the new stock and whether it was accepted. -/
def reserve (stock qty : Nat) : Nat × Bool :=
  if qty ≤ stock then (stock - qty, true) else (stock, false)

/-- Stock never grows by reserving. -/
theorem reserve_never_grows (stock qty : Nat) : (reserve stock qty).1 ≤ stock := by
  unfold reserve
  split
  · exact Nat.sub_le stock qty
  · exact Nat.le_refl stock

/-- An accepted reservation removes exactly `qty`. -/
theorem reserve_exact (stock qty : Nat) (h : qty ≤ stock) :
    (reserve stock qty).1 + qty = stock := by
  unfold reserve
  rw [if_pos h]
  exact Nat.sub_add_cancel h

/-- A rejected reservation changes nothing. -/
theorem reserve_rejected (stock qty : Nat) (h : ¬ qty ≤ stock) :
    reserve stock qty = (stock, false) := by
  unfold reserve
  rw [if_neg h]

end Starter

-- The gate fails on any error and on `sorryAx` in these lines.
#print axioms Starter.reserve_never_grows
#print axioms Starter.reserve_exact
#print axioms Starter.reserve_rejected
