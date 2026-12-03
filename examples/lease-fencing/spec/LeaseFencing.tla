---------------------------- MODULE LeaseFencing ----------------------------
(* MODELS: lease.py:FencedResource.write at 728c6d7 *)
(* Time-limited lease with fencing tokens and client clock skew.
   - A lock server grants the lease to one client at a time; each grant gets a larger token.
   - The lease expires on the SERVER clock (true time `now`).
   - Client 1's local clock runs `Skew` ticks behind true time, so it can keep believing
     it holds the lease after the server has expired it and granted it to client 2.
   - The protected resource optionally rejects writes whose token is older than the
     newest token it has accepted (fencing).
   Invariant NoStaleWrite: a write from an older lease generation never lands after a
   write from a newer one (that is what mutual exclusion is for). *)
EXTENDS Integers

CONSTANTS MaxNow,      \* model horizon for true time
          LeaseLen,    \* lease duration in ticks
          Skew,        \* how far behind client 1's clock is (client 2 is exact)
          UseFencing   \* TRUE: resource checks tokens

Clients == {1, 2}

VARIABLES now, srvExp, srvTok,   \* true time, server-side lease expiry, last issued token
          myTok, myExp,          \* each client's last grant (0 = none)
          lastTok,               \* newest token the resource accepted
          bad                    \* a stale write was accepted


LocalClock(c) == IF c = 1 THEN now - Skew ELSE now

vars == <<now, srvExp, srvTok, myTok, myExp, lastTok, bad>>

TypeOK == /\ now \in 0..MaxNow /\ bad \in BOOLEAN

Init == /\ now = 0 /\ srvExp = 0 /\ srvTok = 0
        /\ myTok = [c \in Clients |-> 0] /\ myExp = [c \in Clients |-> 0]
        /\ lastTok = 0 /\ bad = FALSE

Tick == /\ now < MaxNow /\ now' = now + 1
        /\ UNCHANGED <<srvExp, srvTok, myTok, myExp, lastTok, bad>>

\* The server grants only when the previous lease has expired on the server clock.
Grant(c) == /\ srvExp <= now
            /\ srvTok' = srvTok + 1 /\ srvExp' = now + LeaseLen
            /\ myTok' = [myTok EXCEPT ![c] = srvTok + 1]
            /\ myExp' = [myExp EXCEPT ![c] = now + LeaseLen]
            /\ UNCHANGED <<now, lastTok, bad>>

\* A client writes if, by ITS clock, it still holds the lease.
Write(c) == /\ myTok[c] > 0 /\ LocalClock(c) < myExp[c]
            /\ IF UseFencing /\ myTok[c] < lastTok
                 THEN UNCHANGED <<lastTok, bad>>          \* rejected by the resource
                 ELSE /\ bad' = (bad \/ myTok[c] < lastTok)
                      /\ lastTok' = IF myTok[c] > lastTok THEN myTok[c] ELSE lastTok
            /\ UNCHANGED <<now, srvExp, srvTok, myTok, myExp>>

Next == Tick \/ \E c \in Clients : Grant(c) \/ Write(c)

Spec == Init /\ [][Next]_vars

NoStaleWrite == ~bad
=============================================================================
