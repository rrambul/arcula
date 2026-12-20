# Architecture decision records

One short record per decision that shapes the code: the context, the decision, and what follows
from it. A record is never edited to say something else; a later record supersedes it.

| # | Decision | Status |
|---|---|---|
| [0001](0001-ddd-modules.md) | Four-layer DDD modules, and read-only modules without a domain | Accepted |
| [0002](0002-dao-read-side.md) | A DAO read side next to repositories | Accepted |
| [0003](0003-unit-of-work.md) | One unit of work for writes that must land together | Accepted |
| [0004](0004-propose-only-agent-writes.md) | The assistant can only propose writes | Accepted |
| [0005](0005-linked-ledger-transactions.md) | Investments and goal deposits write linked transactions | Accepted |
| [0006](0006-planned-purchases-count.md) | Planned purchases count in every aggregate | Accepted |
| [0007](0007-entities-own-invariants.md) | Entities own their invariants | Accepted, migration in progress |
| [0008](0008-repository-not-found.md) | Repositories return null; use cases throw | Accepted |
| [0009](0009-built-in-auth.md) | Auth built into the API | Accepted |
| [0010](0010-no-rls.md) | Plain Postgres without row-level security | Accepted |
| [0011](0011-private-by-default.md) | Nothing leaves the server by default | Accepted |
