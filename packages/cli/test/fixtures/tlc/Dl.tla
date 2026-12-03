---- MODULE Dl ----
EXTENDS Naturals
VARIABLE x
Init == x = 0
Next == x < 2 /\ x' = x + 1
Spec == Init /\ [][Next]_x
Mono == [][x' > x]_x
Down == [][x' < x]_x
Ok == x \in 0..2
ASSUME 1 = 2
====
