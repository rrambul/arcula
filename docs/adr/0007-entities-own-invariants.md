# 0007. Entities own their invariants

## Context

Entities hold data and `toPlain()`; most rules live in use cases ("a parcela of a planned purchase
is never PAID", "a purchase with paid parcelas can't go back to planned"). A rule checked in one use
case and forgotten in another is a bug waiting to happen.

## Decision

A rule about one aggregate lives in an entity method that refuses an invalid change (for example,
a method on the installment purchase entity that confirms it, and refuses when the rule says no).
Use cases call the method instead of checking the rule themselves. The method throws
`DomainRuleViolation` (`src/shared/domain/`), which knows nothing about HTTP; `AllExceptionsFilter`
answers it as 400 Bad Request with its message.

## Consequences

The rules of installments, transactions, funds, investments, purchase lists, the wishlist, credit
cards, budget groups and categories moved into their entities in December 2026; new rules go into
entities from now on. What stays in use cases: a missing or foreign row (a 404 is the use case's
call, ADR 0008), checks that need another aggregate's rows (a category in use answers 409 with its
transaction count), the series cap in `transactions/application/recurrence.ts` (a rule over many
rows, with no aggregate entity), and the auth, chat and Google Drive flows (credentials, tokens and
locks rather than rules of one entity). A use case that needs the same rule with its own wording
asks the entity's predicate (`allowsParcelaStatus`) and throws its own message.
