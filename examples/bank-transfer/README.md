# bank-transfer (Lean 4)

**The promise:** a transfer carries an id. If the client does not hear back and
sends it again, the money moves once. However late the retry arrives.

**The bug:** the ledger remembers the ids it has applied, in a bounded cache
"to keep memory under control". An immediate retry is deduplicated, so the
obvious test passes. A retry that arrives after a few other transfers finds its
id evicted, and the transfer is applied a second time.

This is a rule that is right for the inputs someone thought of. Lean is the
tool for "right for **all** inputs".

## 1. The proof

[`spec/BankTransfer.lean`](spec/BankTransfer.lean) restates the rule as two
small functions (`transfer`, `apply`) and proves ten theorems about them. Core
Lean only: no Mathlib, no build file. The ones that matter here:

| Theorem | Says |
|---|---|
| `transfer_conserves` | a transfer never changes the total |
| `transfer_rejects` | an overdraft is rejected and changes nothing |
| `apply_idempotent` | applying the same id twice in a row equals applying it once |
| `replay_after_any_history` | replaying an id after **any list** of other operations, with any amount, changes nothing |

The last one is quantified over every possible history. No test can enumerate
that; a proof does not have to.

```sh
cd spec
lean BankTransfer.lean
```

```
'BankTransfer.transfer_conserves' depends on axioms: [propext, Quot.sound]
'BankTransfer.transfer_debit_exact' depends on axioms: [propext, Quot.sound]
'BankTransfer.transfer_rejects' does not depend on any axioms
'BankTransfer.transfer_debit_sound' does not depend on any axioms
'BankTransfer.apply_idempotent' depends on axioms: [propext, Quot.sound]
'BankTransfer.apply_conserves' depends on axioms: [propext, Quot.sound]
'BankTransfer.apply_records' depends on axioms: [propext, Quot.sound]
'BankTransfer.applied_mono' depends on axioms: [propext, Quot.sound]
'BankTransfer.applied_after_all' depends on axioms: [propext, Quot.sound]
'BankTransfer.replay_after_any_history' depends on axioms: [propext, Quot.sound]
```

No errors, and no `sorryAx` in the axiom lists: every proof is complete.
(`propext` and `Quot.sound` are standard axioms of Lean's logic.)

## 2. From theorem to gap

A proof does not print a counter-example. It gives you something else: a
precise statement to hold the code against. The proof of
`replay_after_any_history` rests on the lemma `applied_mono`: **an applied id is
never forgotten**. Read the implementation with that sentence in hand and the
bounded cache stands out at once. The model has no eviction; the code does.

That is how Lean usually earns its place: less by finding bugs alone, more by
making the rule exact enough that the difference between rule and code becomes
visible.

## 3. The failing test

[`test_ledger.py`](test_ledger.py) has one test per theorem. The one for
`replay_after_any_history` tries 0 to 11 transfers between the original and the
retry.

```sh
IMPL=buggy python3 -m unittest test_ledger.py
```

```
FAIL: test_retry_after_any_history (test_ledger.Transfers.test_retry_after_any_history) (transfers_in_between=3)
AssertionError: Tuples differ: (937, 63) != (967, 33)
...
FAILED (failures=9)
```

With 0, 1 or 2 transfers in between it passes. From 3 on, the 30 is moved
twice. Note that the total is still conserved (937 + 63 = 1000): a check on
the total alone would not notice.

## 4. The fix

`FixedLedger` in [`ledger.py`](ledger.py) never forgets an applied id, exactly
like the model. A system that truly must bound that set needs a rule the model
also has, for example "reject ids older than the retention window", and then
the theorem changes with it.

```sh
python3 -m unittest test_ledger.py
```

```
Ran 4 tests in 0.001s

OK
```

## 5. The gate

```sh
npx holy-trinity check
```

```
  ok    spec/BankTransfer.lean  green
  ok    spec/BankTransfer_Broken.lean  cex:error
        ok    replay python3 -m unittest -q test_ledger.Transfers.test_retry_after_any_history  passes
        ok    replay IMPL=buggy python3 -m unittest -q test_ledger.Transfers.test_retry_after_any_history  fails, as declared

2 as expected, 0 failed, 0 skipped.
Every green row has a negative control: ok.
MODELS: headers: ok.
```

For a Lean row, `green` means: exit code 0, no errors, no `sorry`.

[`spec/BankTransfer_Broken.lean`](spec/BankTransfer_Broken.lean) is the
negative control for the green row: the ledger without the applied-id check,
and the idempotence law on one concrete history, which must **not** check
(`cex:error`). The two replay commands run the hole's test on the fixed code
(must pass) and on the buggy code (must fail).

## Holes

| ID | Found by | Status | One line |
|---|---|---|---|
| H-01 | `BankTransfer.lean` (`replay_after_any_history`, `applied_mono`); `test_ledger.py::test_retry_after_any_history` | fixed | A retry arriving after three other transfers is applied twice. |

## What the proof does not cover

Two accounts, natural-number balances, one transfer at a time. There is no
concurrency and no crash here: Lean has no notion of time. Two transfers racing
on the same account is a question for TLA+. And the proof is about `apply` as
written in Lean; the test is what ties it to `apply` as written in Python.
