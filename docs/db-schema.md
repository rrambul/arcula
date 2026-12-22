# Database Schema

Entity-relationship diagram of the current database model.

**Source of truth:** [`packages/database/prisma/schema.prisma`](../packages/database/prisma/schema.prisma) — plain PostgreSQL 16, one baseline migration (`migrations/20261220000000_baseline`).

24 models, 15 enums. Everything hangs off `USER` (the login): `PROFILE` shares its id and cascade-deletes from it, and every finance table cascade-deletes from `PROFILE`, so deleting the `users` row removes the account and all its data in one statement. GitHub renders the Mermaid diagram below; there is no committed image.

```mermaid
erDiagram
    USER ||--o| PROFILE : "is (Cascade, same id)"
    USER ||--o{ REFRESH_TOKEN : "signs in with (Cascade)"
    USER ||--o{ PASSWORD_RESET_TOKEN : "resets with (Cascade)"
    USER ||--o{ INVITE : "created (Cascade)"

    PROFILE ||--o{ CATEGORY : owns
    PROFILE ||--o{ BUDGET_GROUP : owns
    PROFILE ||--o{ BUDGET_GROUP_MONTHLY_TARGET : owns
    PROFILE ||--o{ TRANSACTION : owns
    PROFILE ||--o{ CREDIT_CARD : owns
    PROFILE ||--o{ INSTALLMENT_PURCHASE : owns
    PROFILE ||--o{ INVESTMENT : owns
    PROFILE ||--o{ INVESTMENT_MOVEMENT : owns
    PROFILE ||--o{ FUND : owns
    PROFILE ||--o{ PURCHASE_WISHLIST_ITEM : owns
    PROFILE ||--o{ PURCHASE_LIST : owns
    PROFILE ||--o{ PURCHASE_LIST_ITEM : owns
    PROFILE ||--o{ CHAT_THREAD : owns
    PROFILE ||--o{ CHAT_MESSAGE : owns
    PROFILE ||--o{ ASSISTANT_MEMORY : owns
    PROFILE ||--o{ PROPOSED_ACTION : owns
    PROFILE ||--o| GOOGLE_DRIVE_CONNECTION : owns
    PROFILE ||--o{ DRIVE_MONTH_SHEET : owns

    BUDGET_GROUP ||--o{ CATEGORY : "groups (SetNull)"
    BUDGET_GROUP ||--o{ INVESTMENT : "groups (SetNull)"
    BUDGET_GROUP ||--o{ FUND : "groups (SetNull)"
    BUDGET_GROUP ||--o{ BUDGET_GROUP_MONTHLY_TARGET : "per-month target (Cascade)"
    CATEGORY ||--o{ TRANSACTION : "categorizes (Restrict)"
    CATEGORY ||--o{ FUND : "categorizes (SetNull)"

    CREDIT_CARD ||--o{ TRANSACTION : "charges (SetNull)"
    CREDIT_CARD ||--o{ INSTALLMENT_PURCHASE : "charges (SetNull)"

    INSTALLMENT_PURCHASE ||--o{ TRANSACTION : "splits into (Cascade)"
    FUND ||--o{ TRANSACTION : "spent from (SetNull)"
    FUND ||--o{ TRANSACTION : "deposit of (Cascade)"
    FUND ||--o{ INSTALLMENT_PURCHASE : "spent from (SetNull)"
    FUND ||--o{ PURCHASE_WISHLIST_ITEM : "saves for (SetNull)"
    TRANSACTION ||--o{ PURCHASE_WISHLIST_ITEM : "scheduled as (SetNull)"
    PURCHASE_LIST ||--o{ PURCHASE_LIST_ITEM : "holds (Cascade)"
    PURCHASE_LIST ||--o| PURCHASE_WISHLIST_ITEM : "planned as (Cascade)"

    INVESTMENT ||--o{ INVESTMENT : "contributions (Cascade, self)"
    INVESTMENT ||--o{ INVESTMENT_MOVEMENT : "moves (Cascade)"
    INVESTMENT ||--o{ TRANSACTION : "opening amount (Cascade)"
    INVESTMENT_MOVEMENT ||--o{ TRANSACTION : "aporte/resgate (Cascade)"
    FUND ||--o{ FUND : "contributions (Cascade, self)"

    CHAT_THREAD ||--o{ CHAT_MESSAGE : "holds (Cascade)"
    CHAT_THREAD ||--o{ PROPOSED_ACTION : "proposed in (SetNull)"
    GOOGLE_DRIVE_CONNECTION ||--o{ DRIVE_MONTH_SHEET : "wrote (Cascade)"

    USER {
        uuid id PK
        varchar_320 email "unique, stored lowercase and trimmed"
        string password_hash "argon2id, PHC string"
        enum role "ADMIN | MEMBER, MEMBER default"
        datetime disabled_at "nullable, a disabled user can't sign in or refresh"
        datetime tokens_valid_after "nullable, access tokens issued before it are refused"
    }

    REFRESH_TOKEN {
        uuid id PK
        uuid user_id FK
        char_64 token_hash "unique, SHA-256 of the cookie value"
        uuid family_id "every token rotated from one sign-in"
        datetime expires_at
        datetime revoked_at "nullable"
        varchar_500 user_agent "nullable"
    }

    PASSWORD_RESET_TOKEN {
        uuid id PK
        uuid user_id FK
        char_64 token_hash "unique, SHA-256 of the link token"
        datetime expires_at
        datetime used_at "nullable, one-time"
    }

    INVITE {
        uuid id PK
        varchar_320 email "nullable, only this email can use it"
        char_64 token_hash "unique, SHA-256 of the link token"
        enum role "ADMIN | MEMBER, MEMBER default"
        datetime expires_at
        datetime used_at "nullable, one-time"
        uuid created_by_id FK
    }

    INSTANCE_SETTINGS {
        int id PK "always 1"
        enum signup_mode "INVITE_ONLY | OPEN, INVITE_ONLY default"
    }

    PROFILE {
        uuid id PK "= users.id (FK, Cascade)"
        string display_name
        varchar_3 currency "BRL default"
        datetime onboarded_at "nullable"
    }

    CATEGORY {
        uuid id PK
        uuid user_id FK
        uuid budget_group_id FK "nullable"
        varchar_50 name
        enum type "EXPENSE | RECEIVABLE"
        varchar_50 icon "nullable"
        varchar_7 color "nullable"
        varchar_30 starter_key "nullable"
    }

    BUDGET_GROUP {
        uuid id PK
        uuid user_id FK
        varchar_50 name
        varchar_50 icon "nullable"
        varchar_7 color "nullable"
        decimal monthly_target "standing default"
        decimal_5_2 income_pct "nullable, INVESTMENTS only: share of income"
        decimal stretch_target "nullable, INVESTMENTS only: meta estendida"
        enum source_type "CATEGORIES | INVESTMENTS | FUND_DEPOSITS"
        int position "0 default"
    }

    BUDGET_GROUP_MONTHLY_TARGET {
        uuid id PK
        uuid user_id FK
        uuid budget_group_id FK "unique with month"
        varchar_7 month "YYYY-MM"
        decimal amount "overrides the default for this month"
    }

    TRANSACTION {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        uuid credit_card_id FK "nullable"
        uuid installment_purchase_id FK "nullable"
        int installment_number "nullable"
        uuid recurring_group_id "nullable"
        enum recurrence_frequency "MONTHLY | YEARLY, nullable"
        uuid fund_id FK "nullable, money spent from a goal"
        uuid investment_id FK "nullable, the investment this row is the opening amount of"
        uuid investment_movement_id FK "nullable, the aporte/resgate this row stands for"
        uuid fund_contribution_id FK "nullable, the goal row this row is the deposit of"
        varchar_100 title
        varchar_500 description "nullable"
        decimal amount
        date date
        enum type "EXPENSE | RECEIVABLE"
        enum status "PLANNED | PAID | RECEIVED | OVERDUE"
        string_array tags "[] default"
    }

    CREDIT_CARD {
        uuid id PK
        uuid user_id FK
        varchar_50 name
        varchar_30 brand "nullable"
        decimal credit_limit
        int closing_day
        int due_day
        varchar_7 color "nullable"
        varchar_50 icon "nullable"
    }

    INSTALLMENT_PURCHASE {
        uuid id PK
        uuid user_id FK
        uuid credit_card_id FK "nullable"
        uuid fund_id FK "nullable"
        varchar_100 title
        varchar_500 description "nullable"
        decimal total_amount
        int num_installments
        date first_installment_date
        boolean is_planned "false default, purchase not made yet"
    }

    INVESTMENT {
        uuid id PK
        uuid user_id FK
        uuid parent_id FK "nullable, self"
        uuid budget_group_id FK "nullable"
        varchar_100 name
        enum type "InvestmentType"
        decimal amount
        date date
        boolean is_planned "false default"
        varchar_500 notes "nullable"
        decimal current_value "nullable"
        datetime value_updated_at "nullable"
        decimal target_value "nullable"
        varchar_100 institution "nullable"
        date maturity_date "nullable"
        enum liquidity "DAILY | AT_MATURITY, nullable"
        decimal_18_8 quantity "nullable"
        decimal_18_8 unit_price "nullable"
        enum benchmark_type "CDI | IPCA | PREFIXED | IBOV, nullable"
        decimal_7_4 benchmark_value "nullable"
    }

    INVESTMENT_MOVEMENT {
        uuid id PK
        uuid user_id FK
        uuid investment_id FK
        enum type "APORTE | RESGATE | PROVENTO | MARCACAO"
        decimal amount
        date date
        boolean is_planned "false default"
        varchar_500 notes "nullable"
    }

    FUND {
        uuid id PK
        uuid user_id FK
        uuid parent_id FK "nullable, self"
        uuid category_id FK "nullable"
        uuid budget_group_id FK "nullable"
        varchar_100 name
        varchar_500 description "nullable"
        decimal amount
        decimal target_amount "nullable"
        date deadline "nullable"
        date date
        boolean is_planned "false default"
    }

    PURCHASE_WISHLIST_ITEM {
        uuid id PK
        uuid user_id FK
        uuid fund_id FK "nullable"
        uuid transaction_id FK "nullable, the transaction it is scheduled as"
        uuid purchase_list_id FK "nullable, unique, the list it stands for"
        varchar_100 title
        varchar_500 description "nullable"
        decimal price
        date planned_date
        varchar_20 category "SHORT_TERM default (UI: term)"
        varchar_20 tier "ESSENTIAL default (UI: category)"
        varchar_20 payment_method "nullable, null = not decided"
        int installments "1 default, 1 = paid in one go"
        int position "0 default"
        boolean purchased "false default"
        datetime purchased_at "nullable, when purchased was set"
    }

    PURCHASE_LIST {
        uuid id PK
        uuid user_id FK
        varchar_100 name
        varchar_500 notes "nullable"
    }

    PURCHASE_LIST_ITEM {
        uuid id PK
        uuid user_id FK
        uuid list_id FK
        varchar_100 name
        decimal unit_price
        int quantity "1 default"
        boolean bought "false default"
        varchar_100 store "nullable"
        varchar_2000 link "nullable"
        varchar_500 notes "nullable"
        int position "0 default"
    }

    CHAT_THREAD {
        uuid id PK
        uuid user_id FK
        varchar_120 title
    }

    CHAT_MESSAGE {
        uuid id PK
        uuid user_id FK
        uuid thread_id FK
        enum role "USER | ASSISTANT"
        text content
    }

    ASSISTANT_MEMORY {
        uuid id PK
        uuid user_id FK
        enum kind "GOAL | PREFERENCE | FACT | CONSTRAINT"
        varchar_300 content
        uuid source_thread_id "nullable, no FK; null when written by hand"
    }

    PROPOSED_ACTION {
        uuid id PK
        uuid user_id FK
        uuid thread_id FK "nullable"
        varchar_60 kind "action-registry key"
        json payload "validated, id-resolved input run on confirm"
        json preview "field-by-field rendering"
        varchar_300 summary
        enum status "ProposedActionStatus, PENDING default"
        uuid result_id "nullable"
        int affected_count "nullable"
        text error "nullable"
        datetime expires_at
        datetime decided_at "nullable"
    }

    GOOGLE_DRIVE_CONNECTION {
        uuid id PK
        uuid user_id FK "unique"
        varchar_320 google_email
        text refresh_token "AES-256-GCM ciphertext"
        varchar_128 folder_id "nullable until the first sync"
        boolean auto_sync "true default"
        varchar_5 locale "pt-BR default, sheet label language"
        enum status "ACTIVE | REVOKED"
        datetime last_synced_at "nullable"
        varchar_300 last_error "nullable"
        datetime sync_locked_until "nullable, sync lock"
    }

    DRIVE_MONTH_SHEET {
        uuid id PK
        uuid user_id FK "unique with month"
        uuid connection_id FK
        varchar_7 month "YYYY-MM"
        varchar_128 spreadsheet_id
        varchar_64 fingerprint
        datetime synced_at
    }
```

## Enums

| Enum | Values |
|---|---|
| `TransactionType` | EXPENSE, RECEIVABLE |
| `TransactionStatus` | PLANNED, PAID, RECEIVED, OVERDUE |
| `CategoryType` | EXPENSE, RECEIVABLE |
| `InvestmentType` | TREASURY, FIXED_INCOME, STOCKS, FUNDS, OTHER, FII, ETF, CRYPTO, POUPANCA, PREVIDENCIA, COE |
| `MovementType` | APORTE, RESGATE, PROVENTO, MARCACAO |
| `Liquidity` | DAILY, AT_MATURITY |
| `BenchmarkType` | CDI, IPCA, PREFIXED, IBOV |
| `RecurrenceFrequency` | MONTHLY, YEARLY |
| `BudgetGroupSource` | CATEGORIES, INVESTMENTS, FUND_DEPOSITS |
| `UserRole` | ADMIN, MEMBER |
| `SignupMode` | INVITE_ONLY, OPEN |
| `ChatRole` | USER, ASSISTANT |
| `AssistantMemoryKind` | GOAL, PREFERENCE, FACT, CONSTRAINT |
| `ProposedActionStatus` | PENDING, EXECUTING, CONFIRMED, REJECTED, EXPIRED, FAILED |
| `DriveConnectionStatus` | ACTIVE, REVOKED |

`PurchaseWishlistItem.category` (SHORT_TERM / LONG_TERM), `.tier` (ESSENTIAL / QUALITY_OF_LIFE / LUXURY) and `.paymentMethod` (PIX / CREDIT_CARD / DEBIT_CARD / BOLETO / CASH, null = not decided) are `VARCHAR(20)` columns, not Postgres enums; the Zod schemas in `shared-validators` hold their allowed values (the payment methods come from `WISHLIST_PAYMENT_METHODS` in `shared-types`). `.installments` (1..48, default 1) is how many installments the price is split into. Both are a note on the item: nothing reads them when the item is scheduled as a transaction, and the wishlist's fit and monthly totals still count the full price in the planned month.

## Notes

- **Accounts.** `USER` is the login; `PROFILE` holds the person's settings and shares the user's id. Setup and sign-up create both in one write. `REFRESH_TOKEN`, `PASSWORD_RESET_TOKEN` and `INVITE` store only the SHA-256 of their tokens, so a leaked table holds no usable token; revoked and used rows are kept 7 days (refresh-token reuse detection needs them), then the daily purge deletes them. `INSTANCE_SETTINGS` is a single row (`id` 1) with the sign-up mode; the instance treats a missing row as `INVITE_ONLY`.
- **`TRANSACTION` is the hub.** It optionally links to a credit card, an installment purchase (Cascade: deleting the purchase removes its parcelas) and a goal it was spent from (`fund_id`, SetNull), and carries `recurring_group_id` + `recurrence_frequency` for recurring series. Its category link is required and has no `onDelete`, so Prisma's default `Restrict` applies: a category with transactions cannot be deleted.
- **Linked ledger rows.** `investment_id`, `investment_movement_id` and `fund_contribution_id` (all Cascade) mark the transaction that an investment's opening amount, an APORTE/RESGATE movement, or a goal deposit (opening amount or contribution) wrote into the month. Deleting the owning row deletes its transaction. `fund_id` is a different link (money spent *from* a goal) and is never set on a deposit.
- **Two self-referential trees:** `INVESTMENT` and `FUND` both use `parent_id` (the `contributions` relation), so a record can hold child contributions that cascade-delete with the parent.
- **`INVESTMENT_MOVEMENT`** records dated movements against an investment (APORTE / RESGATE / PROVENTO / MARCACAO) and cascade-deletes with it.
- **`INSTALLMENT_PURCHASE.is_planned`** marks a purchase the user is only considering. Its parcelas are ordinary PLANNED transactions and count in every aggregate.
- **`BUDGET_GROUP`** groups categories, investments, or funds, with `source_type` controlling whether the group's spend is computed from categories, investments, or fund deposits. Its `monthly_target` is the *standing default*. An INVESTMENTS group may instead define its target as `income_pct` percent of the month's expected income (`monthly_target` is the fallback for a month with no income on file) and carry an optional `stretch_target` ("meta estendida") — an extra aporte wanted when the month has slack, never claimed off the top of the allowance. Both are null on non-INVESTMENTS groups.
- **`BUDGET_GROUP_MONTHLY_TARGET`** is a sparse per-month override of a group's target, unique on `(budget_group_id, month)` where `month` is a `YYYY-MM` string. When a month has no row, the group's default target applies. The monthly summary resolves the effective target (override ?? default) for the requested month.
- **`PURCHASE_WISHLIST_ITEM`** can point at a goal that saves for it (`fund_id`) and at the transaction it was scheduled as (`transaction_id`); both are SetNull.
- **`PURCHASE_LIST`** is a named list of things to buy together; its `PURCHASE_LIST_ITEM` rows (unit price × quantity, `bought`, `position`) cascade-delete with it. Planning a list into a month creates one `PURCHASE_WISHLIST_ITEM` whose `purchase_list_id` points at it (unique: one month at a time), titled with the list name and priced at the list total. The API keeps that price (and the title, on a rename) in sync with every list change, and refuses a different price on the entry itself. Deleting the list deletes its entry (Cascade); deleting the entry only unplans the list.
- **Chat:** `CHAT_THREAD` holds `CHAT_MESSAGE` rows (Cascade). `ASSISTANT_MEMORY` stores durable facts; its `source_thread_id` is a plain column with no foreign key. `PROPOSED_ACTION` is a write the assistant proposed and the user must confirm by id; its thread link is SetNull, so a proposal outlives a deleted thread.
- **Google Drive sync:** `GOOGLE_DRIVE_CONNECTION` is one row per user (unique `user_id`). `DRIVE_MONTH_SHEET` is one row per synced month (unique `(user_id, month)`) and cascades from both Profile and its connection, so disconnecting or switching Google account drops it. See [`GOOGLE-DRIVE-SYNC.md`](./GOOGLE-DRIVE-SYNC.md).
- **UI vs internal naming:** the UI says Goals / Cofrinhos / Income / Budgets while the schema uses `Fund` / `RECEIVABLE` / `BudgetGroup`.
- **Delete behaviors:** `Cascade` from User to Profile, RefreshToken, PasswordResetToken and Invite (by creator); from Profile to everything it owns; from InstallmentPurchase, Investment, InvestmentMovement and Fund (contribution) to their linked transactions; from Investment → InvestmentMovement; from BudgetGroup → BudgetGroupMonthlyTarget; from PurchaseList → PurchaseListItem and → its PurchaseWishlistItem; from ChatThread → ChatMessage; from GoogleDriveConnection → DriveMonthSheet; and on the two self-relations. `SetNull` on the optional credit-card / fund / category / budget-group / wishlist-transaction links and on ProposedAction → ChatThread. `Restrict` on Transaction → Category.

## Mapping conventions

- **Primary keys:** UUID everywhere — `@id @default(uuid()) @db.Uuid`.
- **Naming:** camelCase fields `@map` to snake_case columns; models `@@map` to snake_case table names: `users`, `refresh_tokens`, `password_reset_tokens`, `invites`, `instance_settings`, `profiles`, `categories`, `budget_groups`, `budget_group_monthly_targets`, `transactions`, `credit_cards`, `installment_purchases`, `investments`, `investment_movements`, `funds`, `purchase_wishlist` (note: not `purchase_wishlist_items`), `purchase_lists`, `purchase_list_items`, `chat_threads`, `chat_messages`, `assistant_memories`, `proposed_actions`, `google_drive_connections`, `drive_month_sheets`.
- **Money:** `Decimal(12,2)`. Exceptions: `Investment.quantity` and `Investment.unitPrice` are `Decimal(18,8)`; `Investment.benchmarkValue` is `Decimal(7,4)`; `PurchaseListItem.unitPrice` is the usual `Decimal(12,2)` and its `quantity` an `Int`; `BudgetGroup.incomePct` is `Decimal(5,2)`.
- **Dates:** business dates use `@db.Date` (date-only, no time) — `date`, `deadline`, `plannedDate`, `maturityDate`, `firstInstallmentDate`. Month keys (`BudgetGroupMonthlyTarget.month`, `DriveMonthSheet.month`) are `YYYY-MM` strings so lookups are exact matches. Other timestamps (`onboardedAt`, `valueUpdatedAt`, `purchasedAt`, `expiresAt`, `revokedAt`, `disabledAt`, `syncLockedUntil`, …) are full `DateTime`.
- **Timestamps:** every model has `createdAt` (`@default(now())`) and `updatedAt` (`@updatedAt`), except `ChatMessage`, `PasswordResetToken` and `Invite`, which only have `createdAt`, and `InstanceSettings`, which only has `updatedAt`. `PurchaseWishlistItem.purchasedAt` is stamped when the item is marked purchased — `updatedAt` can't stand in for it, since a reorder rewrites every row. Omitted from the diagram for brevity.

## User isolation (no RLS)

The database has no row-level security. Only the API reaches it, over the compose network, and it connects as the table owner; the browser never talks to Postgres. So the API's own filters are the only wall between the users of one install:

- every repository and DAO query on user data filters by `user_id` (including `updateMany`, `deleteMany`, counts and raw SQL);
- every id a client sends for another row (category, card, goal, transaction, installment purchase) is checked by `OwnedRefsService` before a write stores it;
- `apps/api/test/integration/cross-user-access.int-spec.ts` proves, for every route that takes an id, that another user's id answers 404 and changes nothing.

**Convention:** a new user-owned table has a `user_id` relation to `Profile` with `onDelete: Cascade`, and every route that touches it by id gets a case in the cross-user-access suite. A table that must survive a restore also goes in `BACKUP_TABLES` and `RESTORE_ORDER` (`apps/api/src/modules/backup/`); tables of short-lived or secret data (sessions, reset links, invites, `proposed_actions`, the Google Drive tables) stay out.
