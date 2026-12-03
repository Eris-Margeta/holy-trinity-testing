------------------------------ MODULE Starter ------------------------------
(* Starter model. It checks out of the box so you can see the gate work;
   replace it with a model of YOUR protocol.

   MODELS: <path/to/file>:<function> at commit <hash>   <- fill this in.

   The pattern: a write reaches a volatile place first and a durable place
   later; the caller is acknowledged at some point; the process can crash at
   any time. The property says what an acknowledgement promises. *)

CONSTANT AckBeforeDurable   \* TRUE = deliberately broken (the negative control)

VARIABLES written,   \* the value is in volatile memory / page cache
          durable,   \* the value is on stable storage
          acked,     \* the caller was told "done"
          up         \* the process is running

vars == <<written, durable, acked, up>>

TypeOK == {written, durable, acked, up} \subseteq BOOLEAN

Init == written = FALSE /\ durable = FALSE /\ acked = FALSE /\ up = TRUE

Write == up /\ ~written /\ written' = TRUE /\ UNCHANGED <<durable, acked, up>>

Flush == up /\ written /\ ~durable /\ durable' = TRUE /\ UNCHANGED <<written, acked, up>>

Ack == /\ up /\ ~acked
       /\ IF AckBeforeDurable THEN written ELSE durable
       /\ acked' = TRUE /\ UNCHANGED <<written, durable, up>>

Crash == up /\ up' = FALSE /\ written' = FALSE /\ UNCHANGED <<durable, acked>>

Recover == ~up /\ up' = TRUE /\ written' = durable /\ UNCHANGED <<durable, acked>>

Next == Write \/ Flush \/ Ack \/ Crash \/ Recover

Spec == Init /\ [][Next]_vars

\* State the property in the product's own words, then formalise it.
\* "An acknowledged write is still there after a crash and restart."
AckedSurvivesCrash == (up /\ acked) => written
=============================================================================
