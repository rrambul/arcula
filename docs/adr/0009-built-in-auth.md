# 0009. Auth built into the API

## Context

Fortuna used Supabase Auth. A self-hosted install should not depend on a third-party service or an
extra container for sign-in.

## Decision

The API owns accounts: argon2id password hashes; 15-minute HS256 access tokens pinned to issuer and
audience, kept in browser memory; 30-day refresh tokens in an httpOnly SameSite=Strict cookie,
stored as SHA-256 hashes, rotated on each use, with reuse detection that revokes the whole session
family (after a 10-second grace for benign races). The first account is the admin; others join by
single-use invites or open sign-up. The web app calls the API on its own origin.

## Consequences

The security-critical code is ours: it has integration tests for rotation, reuse, the setup race
and throttling, and `SECURITY.md` asks for private reports. A disabled or deleted user loses access
within 30 seconds (the guard's cache), at once on the same server.
