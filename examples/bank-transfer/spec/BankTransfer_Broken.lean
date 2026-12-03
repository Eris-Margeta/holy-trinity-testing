/-! Negative control for BankTransfer.lean (kept in the gate on purpose).
    MODELS: ledger.py:BuggyLedger.apply at 728c6d7
    The ledger as it was before the fix: a retry is applied again, because the
    applied-id check is missing. The idempotence law is stated on a concrete
    history and must NOT check: `lean` reports an error, expected.tsv says
    `cex:error`. If this file ever checks, the gate fails: either the law got
    weaker or the broken model got fixed by accident. -/
namespace BankTransferBroken

abbrev Bank := Nat × Nat

def transfer (amt : Nat) (s : Bank) : Bank :=
  if amt ≤ s.1 then (s.1 - amt, s.2 + amt) else s

structure Ledger where
  bank    : Bank
  applied : List Nat
deriving DecidableEq

/-- The bug: no `id ∈ applied` check, so a retried id is applied a second time. -/
def apply (id amt : Nat) (l : Ledger) : Ledger :=
  { bank := transfer amt l.bank, applied := id :: l.applied }

/-- Same law as `BankTransfer.apply_idempotent`, on one history: must fail. -/
theorem apply_idempotent_broken :
    apply 1 10 (apply 1 10 ⟨(100, 0), []⟩) = apply 1 10 ⟨(100, 0), []⟩ := by
  decide

end BankTransferBroken
