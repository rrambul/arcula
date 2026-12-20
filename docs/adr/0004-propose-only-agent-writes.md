# 0004. The assistant can only propose writes

## Context

The chat assistant can be asked to add, change or delete data. A model that writes directly can be
talked into writing something the user did not ask for, and the user cannot see exactly what will
happen before it does.

## Decision

The model has read tools and `propose_*` tools only. A proposal is stored as a PENDING
`ProposedAction`; its summary and preview are rendered server-side from the resolved payload, never
from model text. Only `POST /api/chat/actions/:id/confirm`, after an atomic PENDING→EXECUTING
claim, executes it. New actions go into the action registry, never as direct tools.

## Consequences

"The user approved exactly this" stays true. The registry holds a literal NUL byte (the
fingerprint separator): edit it with a tool that keeps the byte.
