---------------------------- MODULE PlanApplyGc ----------------------------
(* MODELS: store.py:FixedStore.put, plan, apply at 728c6d7 *)
(* Two-phase garbage collection in a content-addressed store.

   - Put(o) stores object o and acknowledges it. If o is already stored the put
     is a dedup no-op on disk: nothing is written, the caller is still told "stored".
   - Drop(o) removes the caller's reference; the bytes stay until collected.
   - Plan records which stored objects are unreferenced, together with a
     fingerprint of the store listing at that moment.
   - Apply deletes the planned objects, but only if the listing fingerprint is
     unchanged (compare-and-swap). Otherwise it answers MISMATCH and the caller
     must plan again.

   The trap: a dedup put does not change the listing, so the fingerprint still
   matches, and Apply deletes an object whose put was just acknowledged.

   Fix (Revoke = TRUE): a put that names an object in a pending plan revokes
   the plan.

   Invariant AckedNeverCollected: every referenced object is still stored. *)
EXTENDS FiniteSets

CONSTANTS Objs,     \* the object addresses in the model
          Revoke    \* TRUE: Put revokes a pending plan that names the object

None == [del |-> {}, seen |-> {}, active |-> FALSE]

VARIABLES stored,   \* addresses whose bytes are on disk
          refd,     \* addresses with an acknowledged, not-dropped put
          plan      \* pending plan: objects to delete + listing seen at plan time

vars == <<stored, refd, plan>>

TypeOK == /\ stored \subseteq Objs
          /\ refd \subseteq Objs
          /\ plan.del \subseteq Objs /\ plan.seen \subseteq Objs
          /\ plan.active \in BOOLEAN

Init == stored = {} /\ refd = {} /\ plan = None

Put(o) == /\ stored' = stored \cup {o}
          /\ refd' = refd \cup {o}
          /\ plan' = IF Revoke /\ plan.active /\ o \in plan.del THEN None ELSE plan

Drop(o) == /\ o \in refd
           /\ refd' = refd \ {o}
           /\ UNCHANGED <<stored, plan>>

Plan == /\ ~plan.active
        /\ stored \ refd # {}
        /\ plan' = [del |-> stored \ refd, seen |-> stored, active |-> TRUE]
        /\ UNCHANGED <<stored, refd>>

\* The compare-and-swap looks only at the listing, exactly like a plan hash would.
Apply == /\ plan.active
         /\ stored' = IF stored = plan.seen THEN stored \ plan.del ELSE stored
         /\ plan' = None
         /\ UNCHANGED refd

Next == \/ \E o \in Objs : Put(o) \/ Drop(o)
        \/ Plan
        \/ Apply

Spec == Init /\ [][Next]_vars

AckedNeverCollected == refd \subseteq stored
=============================================================================
