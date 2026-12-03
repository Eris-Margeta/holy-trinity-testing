/-! Bank transfer, core Lean 4 only (no Mathlib).
    MODELS: ledger.py:FixedLedger.apply at 728c6d7
    Balances are natural numbers, so "never negative" is expressed as: a transfer that
    would overdraw is rejected and leaves the state unchanged. -/
namespace BankTransfer

abbrev Bank := Nat × Nat  -- (balance of A, balance of B)

def total (s : Bank) : Nat := s.1 + s.2

/-- Move `amt` from A to B; reject (no change) if A cannot cover it. -/
def transfer (amt : Nat) (s : Bank) : Bank :=
  if amt ≤ s.1 then (s.1 - amt, s.2 + amt) else s

/-- A transfer never changes the total. -/
theorem transfer_conserves (amt : Nat) (s : Bank) :
    total (transfer amt s) = total s := by
  unfold transfer total
  split
  · rename_i h; simp only []; omega
  · rfl

/-- If the transfer is accepted, A is debited exactly `amt`, so A never goes below zero. -/
theorem transfer_debit_exact (amt : Nat) (s : Bank) (h : amt ≤ s.1) :
    (transfer amt s).1 + amt = s.1 := by
  unfold transfer
  rw [if_pos h]
  simp only []
  omega

/-- A rejected transfer (insufficient funds) leaves the state unchanged. -/
theorem transfer_rejects (amt : Nat) (s : Bank) (h : ¬ amt ≤ s.1) :
    transfer amt s = s := by
  unfold transfer
  rw [if_neg h]

/-- Never negative, stated on the arithmetic: the debited side is the true difference
    `s.1 - amt` only when it is covered; otherwise it is untouched. -/
theorem transfer_debit_sound (amt : Nat) (s : Bank) :
    (transfer amt s).1 = if amt ≤ s.1 then s.1 - amt else s.1 := by
  unfold transfer
  split <;> rfl

/-! Idempotent replay: each transfer carries an id; the applied-id set makes a replay a no-op. -/

structure Ledger where
  bank    : Bank
  applied : List Nat  -- ids already applied

def apply (id amt : Nat) (l : Ledger) : Ledger :=
  if id ∈ l.applied then l
  else { bank := transfer amt l.bank, applied := id :: l.applied }

/-- Replaying the same (id, amount) twice equals applying it once. -/
theorem apply_idempotent (id amt : Nat) (l : Ledger) :
    apply id amt (apply id amt l) = apply id amt l := by
  unfold apply
  by_cases h : id ∈ l.applied
  · simp [h]
  · simp [h]

/-- Replay never changes the total either. -/
theorem apply_conserves (id amt : Nat) (l : Ledger) :
    total (apply id amt l).bank = total l.bank := by
  unfold apply
  by_cases h : id ∈ l.applied
  · simp [h]
  · simp only [h, if_false]
    exact transfer_conserves amt l.bank

/-! Replay after ANY history. Tests usually retry immediately; real retries arrive after
    an unknown number of other operations. These theorems cover every history length. -/

/-- Apply a list of `(id, amount)` operations in order. -/
def applyAll (ops : List (Nat × Nat)) (l : Ledger) : Ledger :=
  ops.foldl (fun acc op => apply op.1 op.2 acc) l

/-- After applying an id, it is recorded. -/
theorem apply_records (id amt : Nat) (l : Ledger) :
    id ∈ (apply id amt l).applied := by
  unfold apply
  by_cases h : id ∈ l.applied
  · simp [h]
  · simp [h]

/-- A recorded id is never forgotten by a later operation. -/
theorem applied_mono (id j amt : Nat) (l : Ledger) (h : id ∈ l.applied) :
    id ∈ (apply j amt l).applied := by
  unfold apply
  by_cases hj : j ∈ l.applied
  · simp [hj, h]
  · simp [hj, h]

/-- ...nor by any sequence of later operations. -/
theorem applied_after_all (id : Nat) (ops : List (Nat × Nat)) (l : Ledger)
    (h : id ∈ l.applied) : id ∈ (applyAll ops l).applied := by
  induction ops generalizing l with
  | nil => exact h
  | cons op rest ih =>
    show id ∈ (applyAll rest (apply op.1 op.2 l)).applied
    exact ih _ (applied_mono id op.1 op.2 l h)

/-- The retry theorem: replaying an id after any number of other operations, with any
    amount, changes nothing. -/
theorem replay_after_any_history (id amt amt' : Nat) (ops : List (Nat × Nat)) (l : Ledger) :
    apply id amt' (applyAll ops (apply id amt l)) = applyAll ops (apply id amt l) := by
  have h := applied_after_all id ops (apply id amt l) (apply_records id amt l)
  unfold apply at h ⊢
  simp [h]

end BankTransfer

#print axioms BankTransfer.transfer_conserves
#print axioms BankTransfer.transfer_debit_exact
#print axioms BankTransfer.transfer_rejects
#print axioms BankTransfer.transfer_debit_sound
#print axioms BankTransfer.apply_idempotent
#print axioms BankTransfer.apply_conserves
#print axioms BankTransfer.apply_records
#print axioms BankTransfer.applied_mono
#print axioms BankTransfer.applied_after_all
#print axioms BankTransfer.replay_after_any_history
