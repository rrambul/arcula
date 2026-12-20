# 0006. Planned purchases count in every aggregate

## Context

People want to know what a purchase would do to the coming months before they make it.

## Decision

A planned installment purchase generates its parcelas exactly like a real one, as PLANNED
transactions, and they count in the summary, the allowance, commitments and every other aggregate.
Nothing on a planned purchase is ever PAID.

## Consequences

Transaction queries never filter on `isPlanned`. The status endpoints refuse to mark a planned
purchase's parcela as paid, and the UIs hide that action.
