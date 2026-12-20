# 0007. Entities own their invariants

## Context

Entities hold data and `toPlain()`; most rules live in use cases ("a parcela of a planned purchase
is never PAID", "a purchase with paid parcelas can't go back to planned"). A rule checked in one use
case and forgotten in another is a bug waiting to happen.

## Decision

A rule about one aggregate lives in an entity method that refuses an invalid change (for example,
a method on the installment purchase entity that confirms it, and refuses when the rule says no).
Use cases call the method instead of checking the rule themselves.

## Consequences

The move happens one module per pull request, starting with installments. Until a module is moved,
its rules stay in its use cases; new rules go into entities from now on.
