# 0008. Repositories return null; use cases throw

## Context

About sixteen repository methods return `| null` for a missing row, and the use cases turn that
into a 404. A few places threw inside the repository instead.

## Decision

A repository's `find*` method returns `null` for a missing row and never throws for it. The use
case decides what a missing row means (usually `NotFoundException`, sometimes a no-op). Writes that
must affect exactly one row report it (a boolean or a count, or `null` in place of the row an
`update` returns) and the use case throws. Prisma throws P2025 when an `update` or `delete` by id
finds no row; `nullIfMissing` (`src/infrastructure/prisma/missing-row.ts`) turns that into `null`.

## Consequences

Repositories stay free of HTTP concerns. Another user's id and an unknown id look the same: both are
`null`, both are 404 (`cross-user-access.int-spec.ts` checks every route). A row deleted between a
use case's read and its write (another tab, a double click) is a 404 too, not a 500
(`src/modules/repository-not-found.spec.ts` checks every such write). Not converted yet: the auth
module's writes to the `users` row by id, the batch writes behind a reorder or an assignment (their
ids are checked by `OwnedRefsService` first), and `markConfirmed` on a proposed action the caller
has just claimed.
