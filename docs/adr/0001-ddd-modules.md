# 0001. Four-layer DDD modules, and read-only modules without a domain

## Context

The API has modules that own data with rules (transactions, installments, investments) and modules
that only read and compute (summary, allowance, the AI features). Forcing entities and repositories
on the second kind adds classes that hold no rule.

## Decision

A module that owns writable data has four layers: `domain/` (entities, repository interfaces),
`application/` (use cases, DAOs), `infrastructure/` (Prisma implementations, mappers) and
`presentation/` (controllers). A read-only or AI module has `application/` and `presentation/`
only, and reads through DAOs or another module's exported repository. `domain/` imports nothing
from the other layers.

## Consequences

`pnpm depcruise` enforces the import directions; `pnpm check:layout` enforces the folder shapes.
A read-only module without a domain is by design, not debt.
