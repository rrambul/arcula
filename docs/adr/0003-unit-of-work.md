# 0003. One unit of work for writes that must land together

## Context

Several use cases write through more than one repository (a purchase and its parcelas, an
investment and its linked transaction). Passing a Prisma transaction client through every call
couples use cases to Prisma.

## Decision

`IUnitOfWork.run(work)` opens one transaction; the open client lives in `AsyncLocalStorage`. Every
Prisma repository and DAO queries through `PrismaUnitOfWork.client`, so it joins the open
transaction without knowing about it. Nested `run` calls join the outer one. Repositories use
`uow.transaction` and `uow.batch`, never `$transaction` directly.

## Consequences

A write that must be atomic is one `uow.run` in the use case. Keep calls to outside services out
of a unit of work: they would hold its locks and connection.
