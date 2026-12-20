# 0002. A DAO read side next to repositories

## Context

Some reads aggregate over tables no single repository owns (the monthly summary, the trend, the
allowance) or need rows shaped for one query. Adding such methods to repositories mixes the
database's language into the domain's.

## Decision

A DAO (`I<Name>Dao` in `application/daos/`, `Prisma<Name>Dao` in `infrastructure/daos/`) speaks
the database's language and only reads. It returns plain read-model rows, converts `Decimal` with
`Number()`, never returns entities and has no write method. One DAO per use case or aggregate,
never one per table.

## Consequences

Repositories stay small and own the writes. Specs mock the DAO interface; the where-clause
assertions live in `prisma-<name>.dao.spec.ts`.
