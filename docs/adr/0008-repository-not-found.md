# 0008. Repositories return null; use cases throw

## Context

About sixteen repository methods return `| null` for a missing row, and the use cases turn that
into a 404. A few places threw inside the repository instead.

## Decision

A repository's `find*` method returns `null` for a missing row and never throws for it. The use
case decides what a missing row means (usually `NotFoundException`, sometimes a no-op). Writes that
must affect exactly one row report it (a boolean or a count) and the use case throws.

## Consequences

Repositories stay free of HTTP concerns. Another user's id and an unknown id look the same: both are
`null`, both are 404 (`cross-user-access.int-spec.ts` checks every route).
