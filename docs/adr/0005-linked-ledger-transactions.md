# 0005. Investments and goal deposits write linked transactions

## Context

Money moved into an investment or a savings goal leaves the account. Without a transaction for it,
the month's balance would not drop the way the account did.

## Decision

A new investment, an APORTE or RESGATE movement, a goal's opening amount and every goal deposit each
write one transaction in the same unit of work, linked by a Cascade foreign key and filed under a
per-user system category. Edits to the owning row sync it.

## Consequences

Readers that already count investments or funds directly must skip linked rows, with the helpers in
`infrastructure/ledger/linked-rows.ts`, or they count twice. The monthly summary keeps them on
purpose.
