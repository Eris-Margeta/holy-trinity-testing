---- MODULE Live ----
EXTENDS Naturals
VARIABLE x
Init == x = 0
Next == x' = IF x < 2 THEN x + 1 ELSE x
Spec == Init /\ [][Next]_x
Inv == x < 2
Eventually3 == <>(x = 3)
Stays == [](x = 0)
Never == <>(x = 5)
====
