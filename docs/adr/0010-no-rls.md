# 0010. Plain Postgres without row-level security

## Context

Fortuna ran RLS on every table because Supabase exposes the database to browsers through PostgREST.
Arcula has no PostgREST: the API is the only database client.

## Decision

No RLS policies. Every query filters by the user id the access token carries, and every route that
takes an id answers 404 for another user's id.

## Consequences

The API's filters are the only wall between users of one install, so
`cross-user-access.int-spec.ts` must have a case for every route that takes an id. Postgres is not
exposed outside the Docker network.
