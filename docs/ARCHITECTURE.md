# Architecture & Data Model

_Contract for all developers and reviewers. Follow this exactly; propose changes here before
deviating._

## 1. Runtime layout

```
src/
  app/
    (auth)/login/page.tsx              # sign in / sign up (public)
    auth/callback/route.ts             # Supabase email-confirmation callback
    (app)/layout.tsx                   # protected shell: sidebar (desktop) + bottom nav (mobile)
    (app)/dashboard/page.tsx
    (app)/income/page.tsx
    (app)/expenses/page.tsx            # Food / Travel / Fuel / Other tabs
    (app)/bills/page.tsx               # Rent, Home Internet, Mobile Package
    (app)/credit-cards/page.tsx
    (app)/credit-cards/[id]/page.tsx   # card details, statements, payments, documents
    (app)/loans/page.tsx
    (app)/loans/[id]/page.tsx
    (app)/committees/page.tsx
    (app)/savings/page.tsx
    (app)/settings/page.tsx            # profile, reminder channels, categories
    api/cron/reminders/route.ts        # Vercel Cron (daily)
    api/documents/[id]/route.ts        # signed-URL redirect for PDF preview
  components/
    ui/                                # shadcn primitives (do not hand-edit except documented)
    shared/                            # ResponsiveDialog, StatusBadge, Money, MonthPicker, ...
    layout/                            # Sidebar, BottomNav, PageHeader
    <module>/                          # feature components (income/, bills/, credit-cards/ ...)
  lib/
    db/schema.ts                       # Drizzle schema (single source of truth)
    db/index.ts                        # db client (server only)
    supabase/{server,client,middleware}.ts
    auth.ts                            # requireUser(), ensureProfile()
    actions/<module>.ts                # 'use server' mutations
    queries/<module>.ts                # server-only reads returning DTOs
    validations/<module>.ts            # zod schemas shared by forms + actions
    banks.ts                           # Pakistani bank registry
    money.ts, dates.ts, status.ts      # formatting + derived-status helpers
    categories.ts                      # system category seed definitions
    category-options.ts, forms.ts      # server-safe select options; applyFieldErrors for react-hook-form
    redirect.ts                        # safeRedirectPath (post-login destinations)
    committees/periods.ts              # ensureCommitteePeriods (server-only helper, NOT an action)
    loans/schedule.ts                  # buildSchedule (pure helper, NOT an action)
    db/seed-user.ts                    # idempotent profile + system-category seeding
drizzle/                               # generated SQL migrations (committed)
supabase/setup.sql                     # storage bucket + policies (run once in SQL editor)
docs/                                  # PLAN, ARCHITECTURE, REQUIREMENTS, DESIGN, TODO
```

## 2. Conventions (mandatory)

- **Server Actions** live in `src/lib/actions/<module>.ts` with `'use server'` at the top. Each
  action: `requireUser()` → zod `safeParse` → Drizzle write scoped by `userId` → `revalidatePath`
  → return `ActionResult<T>`:
  ```ts
  type ActionResult<T = void> =
    | { ok: true; data: T }
    | { ok: false; error: string; fieldErrors?: Record<string, string[]> };
  ```
  Never throw to the client. Never trust `userId` from the client.
- **Queries** live in `src/lib/queries/<module>.ts`, `import 'server-only'`, take `userId` as the
  first argument, and return plain serialisable DTOs (numbers, ISO date strings) — no Drizzle rows
  with `Date` objects or numeric strings.
- **Validation schemas** live in `src/lib/validations/<module>.ts` and are imported by both the
  form (react-hook-form `zodResolver`) and the action.
- **Money** is `numeric(14,2)` in Postgres, `number` in TS. Use the `money` custom column type from
  `schema.ts`. Format with `formatMoney(n)` → `Rs 1,250,000`. Amounts must be `> 0` at validation.
- **Dates** are Postgres `date` columns handled as `YYYY-MM-DD` strings. `todayISO()` returns today
  in `Asia/Karachi`. Never use `new Date().toISOString().slice(0,10)` (UTC drift).
- **Status**: columns store `'paid' | 'unpaid'`. Use `deriveStatus(status, dueDate)` →
  `'paid' | 'unpaid' | 'overdue'` for display and summaries. Use `isOverdue(status, dueDate)` in
  SQL via `and(eq(status,'unpaid'), lt(dueDate, todayISO()))`.
- **Paying anything** goes through one of the `pay*` actions which, in a single transaction:
  marks the record paid, inserts an expense `transactions` row (`source_type`, `source_id` set),
  and updates derived balances (card outstanding, loan remaining). Un-paying reverses all of it.
- **Deleting a parent** cascades (FK `onDelete: 'cascade'`). Deleting a payment also deletes its
  linked transaction and restores balances.
- **UI**: every create/edit form opens in `ResponsiveDialog` (Dialog ≥ `md`, vaul Drawer below).
  Lists use `<ResponsiveTable>` (table ≥ `md`, stacked cards below). Pages are Server
  Components; interactive parts are small `'use client'` components. Use `sonner` toasts for action
  results.
- **No horizontal overflow**: root uses `overflow-x-hidden`; wide content scrolls inside its own
  container; charts use `ResponsiveContainer`.
- **Security**: all data queries filter by `user_id`; storage paths start with `{userId}/`;
  cron route checks `Authorization: Bearer ${CRON_SECRET}`; no secrets in client code; only
  `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` are public.

## 3. Database schema (Postgres via Drizzle)

Enums: `transaction_type ('income','expense')`, `payment_status ('unpaid','paid')`,
`loan_type ('bank','personal','other')`, `payment_method ('bank_transfer','market','cash','other')`.
All tables have `id uuid pk default gen_random_uuid()`, `user_id uuid not null` (index), `created_at`,
`updated_at` (timestamptz). FKs to parents are `on delete cascade`.

| Table | Columns (beyond common) | Notes |
|---|---|---|
| `profiles` | `id` = auth user id, `email`, `display_name`, `currency='PKR'`, `settings jsonb` (`{reminderDays:3, email:true}`) | created by `ensureProfile()` on first visit |
| `categories` | `parent_id → categories`, `name`, `slug`, `kind transaction_type`, `icon`, `color`, `is_system bool`, `sort_order int` | `unique(user_id, slug)`; seeded per user (see §4) |
| `transactions` | `type transaction_type`, `category_id → categories (set null)`, `amount money`, `date`, `description`, `notes`, `source_type text`, `source_id uuid` | index `(user_id, date)`, `(user_id, type, date)`; `source_type ∈ bill, credit_card_payment, loan_installment, committee_payment, savings_contribution` |
| `bills` | `category_id → categories`, `title`, `provider`, `amount money`, `billing_date date?`, `due_date date`, `period_month int`, `period_year int`, `status payment_status`, `paid_at date?`, `paid_amount money?`, `transaction_id → transactions?`, `is_recurring bool`, `notes` | Rent / Internet / Mobile are bills distinguished by category |
| `credit_cards` | `bank_code text`, `last_four char(4)`, `cardholder_name`, `credit_limit money`, `outstanding_balance money`, `billing_day int 1–31`, `due_day int 1–31`, `annual_fee money`, `market_fee_percent numeric(4,2) 1.00–5.00`, `is_active bool`, `color?`, `notes` | `bank_code` references `src/lib/banks.ts` |
| `credit_card_statements` | `card_id → credit_cards`, `period_month`, `period_year`, `statement_date date`, `due_date date`, `total_due money`, `minimum_due money?`, `status`, `paid_at?`, `document_id → documents (set null)?`, `notes` | `unique(card_id, period_year, period_month)` |
| `credit_card_payments` | `card_id`, `statement_id → statements (set null)?`, `amount money`, `payment_date date`, `method payment_method`, `fee_percent numeric(4,2)`, `fee_amount money`, `total_paid money`, `transaction_id?`, `notes` | fee applies only when `method='market'`: `fee = round(amount × pct/100, 2)` |
| `documents` | `entity_type text`, `entity_id uuid`, `bucket text='documents'`, `storage_path text`, `file_name`, `mime_type`, `size_bytes int` | path `{userId}/{entity_type}/{entity_id}/{uuid}.pdf` |
| `loans` | `lender_name`, `loan_type`, `title?`, `principal_amount money`, `remaining_balance money`, `installment_amount money`, `installment_day int`, `start_date date`, `total_installments int?`, `status text ('active','closed')`, `notes` | |
| `loan_installments` | `loan_id → loans`, `installment_no int`, `due_date`, `amount money`, `status`, `paid_at?`, `paid_amount money?`, `transaction_id?`, `notes` | `unique(loan_id, installment_no)`; schedule generated on loan create |
| `committees` | `name`, `monthly_contribution money (default 30000)`, `total_months int?`, `members_count int?`, `start_date date`, `due_day int`, `payout_date date?`, `status text ('active','completed')`, `notes` | |
| `committee_payments` | `committee_id → committees`, `period_month`, `period_year`, `due_date`, `amount money`, `status`, `paid_at?`, `transaction_id?`, `notes` | `unique(committee_id, period_year, period_month)` |
| `savings_goals` | `name`, `target_amount money`, `deadline date?`, `color?`, `icon?`, `status text ('active','completed','archived')`, `notes` | `current_amount` = sum of contributions (deposit − withdrawal) |
| `savings_contributions` | `goal_id → savings_goals`, `kind text ('deposit','withdrawal')`, `amount money`, `date`, `notes`, `transaction_id?` | deposits create an expense transaction in `savings-transfer` |

Derived numbers (never stored): overdue status; savings current amount; loan progress; dashboard
totals; committee total paid / remaining = `monthly_contribution × total_months − paid`.

## 4. System categories (seeded per user)

Expense parents → children (slug): **Rent** → hostel-rent, house-rent · **Travel** → bus-tickets,
indrive, local-transport · **Fuel** → bike-fuel, car-fuel · **Food** → breakfast, lunch, dinner,
snacks · **Utilities** → home-internet, mobile-package · **Credit Card** → credit-card-payment ·
**Loan** → loan-installment · **Committee** → committee-contribution · **Savings** → savings-transfer
· **Other** → other-expense. Income: salary, other-income. Users may add more categories.

## 5. Module contracts (actions / queries)

Each module exposes:

- `queries/<module>.ts`: `list<Module>(userId, filters)`, `get<Module>(userId, id)`, plus
  summary helpers used by the dashboard.
- `actions/<module>.ts`: `create…`, `update…`, `delete…`, and for payables `pay…(id, {amount?, date})`
  and `unpay…(id)`.

Key calculations:

- **Dashboard (month, year)**: income = Σ transactions(type=income, date in month);
  expenses = Σ transactions(type=expense, date in month); remaining = income − expenses;
  card outstanding = Σ credit_cards.outstanding_balance (active); upcoming = unpaid statements /
  installments / bills / committee payments with due_date ≥ today, next 30 days; savings total = Σ
  deposits − withdrawals; breakdown = expenses grouped by parent category.
- **Card payment**: outstanding −= amount (floor at 0); if statement linked and Σ payments ≥
  total_due → statement paid; expense transaction = fee only for market-agent payments (outstanding unchanged), amount for own-funds payments (see §7.12).
- **Loan installment paid**: remaining_balance −= paid_amount (floor 0); if all installments paid →
  loan closed.
- **Bill copy to next month**: duplicates recurring bills with dates shifted +1 month, status unpaid.

## 6. Environment variables

| Name | Public | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase anon (publishable) key |
| `DATABASE_URL` | no | Postgres pooler URL (transaction mode, port 6543) |
| `CRON_SECRET` | no | Protects `/api/cron/reminders` |
| `RESEND_API_KEY`, `REMINDER_EMAIL_FROM` | no | Optional email reminders |
| `NEXT_PUBLIC_APP_URL` | yes | Absolute URL for links in reminders |

## 7. Amendments after architecture review (2026-11-28) — these override §2–§5 where they differ

Source: `docs/ARCHITECTURE-REVIEW.md`. All adopted unless noted.

1. **RLS**: every table calls `.enableRLS()` (no policies) so the public anon key cannot read app data via PostgREST. Drizzle connects as `postgres` (bypasses RLS). `supabase/setup.sql` now only creates the Storage bucket + policies.
2. **Money**: `money` custom type on columns; **every aggregate** uses `sumMoney(col)` from `src/lib/db/filters.ts` (or `.mapWith(Number)`); JS arithmetic goes through `round2`; balance updates are SQL expressions (`greatest(0, col - $1)`), never read-modify-write.
3. **Dates**: all `date` columns use `{ mode: "string" }`; `todayISO()` (Asia/Karachi) is passed as a parameter into every overdue/upcoming query; day-of-month arithmetic uses `addMonthsClamped(iso, n, day)`. Columns are named `paid_on`.
4. **Status filters**: `overdueWhere`, `upcomingWhere`, `derivedStatusSql`, `statusRankSql` in `src/lib/db/filters.ts` — no inline copies.
5. **Pay/unpay integrity**: partial unique index `transactions(source_type, source_id)`; all `*.transaction_id` FKs are `restrict`; every `pay*`/`unpay*`/`delete*` runs in one `db.transaction`, locks the payable with `.for("update")`, is idempotent on status, and aborts by throwing `ActionError` (use `run()` from `actions/_shared.ts`, which maps it to `ActionResult`). Transactions with `source_type` set are read-only in the Transactions module (SQL `isNull(sourceType)` guard).
6. **Delete semantics**: collect linked transaction ids → delete parent (cascade) → delete those transactions, all in one tx. Cards/loans/committees/goals with paid history should be **archived** (`is_active=false` / `status`) by default; hard delete needs a confirm dialog stating how many expense transactions will also be removed.
7. **Users**: `profiles.id → auth.users.id (cascade)`; every `user_id → profiles.id (cascade)`. `ensureProfile` is idempotent (`onConflictDoNothing`) and runs after sign-in/sign-up and from the protected layout (one PK lookup per request, React-cached).
8. **PDF upload** (Vercel 4.5 MB body cap): browser → Storage directly. `createUploadTarget({statementId,fileName,sizeBytes,mimeType})` validates ownership + type + ≤ 10 MB and returns `{ path, token }` from `createSignedUploadUrl`; the browser calls `uploadToSignedUrl(path, token, file)`; `confirmDocument({statementId, storagePath, fileName, sizeBytes})` verifies the path prefix `{userId}/credit_card_statement/{statementId}/` and inserts the `documents` row (replacing any previous document for that statement: delete row, then remove old file after commit). Preview: `GET /api/documents/[id]` → ownership check → 60 s signed URL → 302, `Cache-Control: private, no-store`. No service-role key anywhere.
9. **Documents link**: `credit_card_statements.document_id` is dropped; `documents(entity_type, entity_id)` is the only link (one PDF per statement, replaceable).
10. **Loans**: new `total_payable` (defaults to principal in the form; for bank loans = installment × months). `remaining_balance = total_payable − Σ paid_amount`, recomputed in every loan tx. Schedule: `count = total_installments ?? ceil(total_payable / installment)`, due dates `addMonthsClamped(start_date, n, installment_day)`, last row = remainder so Σ = `total_payable`. Editing amount/day/count deletes **unpaid** rows and regenerates from `max(paid installment_no) + 1`.
11. **Committees**: `committee_payments` rows are pre-created on create for all `total_months` (when known); otherwise `ensureCommitteePeriods(committeeId, through = today + 3 months)` upserts with `onConflictDoNothing`, called from the committees page/dashboard. When `total_months` is null the DTO exposes `remaining: null` ("Open-ended").
12. **Credit cards**: `market_fee_percent` default **2.00** (1–5 allowed). Creating/updating a statement with `syncOutstanding` (default on) sets `outstanding_balance = total_due − Σ payments(statement)`, refused when `total_due` exceeds the credit limit (utilisation is capped at 100%). `createCardPayment` depends on the method (owner's rule, 2026-11-29): **market agent** — the agent settles the bill and swipes the card for the same amount, so `outstanding_balance` is **unchanged** and the expense transaction is the **fee only** (`round2(amount × pct/100)`); **bank transfer / cash / other** — own funds, `outstanding = greatest(0, outstanding − amount)`, no fee, expense = `amount`. In both cases the statement's Σ payments counts `amount`, so it becomes paid when Σ ≥ `total_due`. Deleting a payment removes its expense, adds `amount` back only for non-market methods, and re-derives the statement status in the same tx.
20. **Per-payment email alerts** (owner request, 2026-11-29): `payment_alerts(id, user_id, kind 'bill'|'statement'|'installment'|'committee', source_id, enabled, days_before 0–30, remind_when_overdue, last_sent_on, last_stage 'upcoming'|'due'|'overdue')`, unique `(user_id, kind, source_id)`, RLS, no FK on `source_id` (polymorphic). `savePaymentAlert` verifies the source belongs to the user, upserts, and clears `last_*` when the alert is switched on or `days_before` changes. The page `/settings/alerts` lists `getReminderItems(userId, 30)` (overdue + due within 30 days) joined to alerts. The cron calls `processPaymentAlerts(today, appUrl, send)` after the digest: per user it loads the same due lists, and for each enabled alert `planAlertStage()` (src/lib/payment-alerts.ts, pure) picks at most one email per day — **upcoming** once when `daysLeft ≤ days_before`, **due** once on the due date, **overdue** daily while `remind_when_overdue` — and marks `last_sent_on`/`last_stage` only after a successful send (a failed/unconfigured send is retried next run). A paid or deleted source drops out of the due lists, so its alert goes quiet without cleanup. Alerts are independent of the digest toggle; both need `RESEND_API_KEY`.
19. **User activity log** (owner request, 2026-11-29): `activity_logs(id, user_id, operation, status 'ok'|'error', message, created_at)` with index `(user_id, created_at)` and RLS. `run()`/`guard()` in `src/lib/actions/_shared.ts` call `recordActivity()` (src/lib/activity-log.ts) with the finished `ActionResult`; the row is written in `after()` so the response never waits for it (inline when there is no request scope, i.e. tests). Stored: operation name, outcome and the **user-facing** message only — never submitted values, amounts, names or digits. Read-only helpers (`count*Transactions`, `fetchReminders`) are skipped. `signIn` logs with the id returned by Supabase (the new session cookie is not visible to `guard()` in the same response); `signOut` logs before redirecting. ~5% of writes prune the user's rows older than 90 days. Friendly labels/modules live in `src/lib/activity.ts` (client-safe); page `/settings/activity` (`?status=error` filter, last 200 rows, 7-day counts).
12b. **Advance (down payment) on loans**: `loans.advance_amount` (numeric, not null, default 0, check ≥ 0) records what was handed to the store/lender up front. It is **informational**: not part of `total_payable`, the schedule or `remaining_balance`, and it creates no transaction. The form shows it (plus a read-only Total cost = advance + total payable) only for `loan_type = 'other'`; personal loans always store 0.
12a. **Friend (personal) loans** (owner's rule, 2026-11-29): `loan_type = 'personal'` has **no schedule**. The form takes only friend name (`lender_name`), loan amount (`principal_amount = total_payable = installment_amount`), date taken (`start_date`, `installment_day` = its day of month) and notes; `bank_code`/`borrower_name` are stored null and `total_installments` = number of payments recorded. `recordPersonalPayment({ id, paidOn, amount, notes })` inserts a **paid** `loan_installments` row (`installment_no` = max + 1, `due_date = paid_on`, `amount = paid_amount`) with its `loan-installment` expense, refused when `amount` exceeds `remaining_balance`; `unpayInstallment` **deletes** such a row (and its expense) instead of marking it unpaid. `recomputeLoan` closes a personal loan only when `remaining_balance = 0` (an empty schedule never auto-closes it); other types still close when no unpaid rows remain. UI: the detail page shows Remaining / Paid so far / Loan amount / Last payment plus a "Payments made" list with Record payment; Settle early is hidden (`months_remaining` is 0).
13. **Savings**: deposits create an expense transaction (`savings-transfer`); **withdrawals create no transaction** and only reduce the saved amount.
14. **Cron**: `GET` only, fail-closed `Authorization: Bearer ${CRON_SECRET}`, idempotent per day via `profiles.last_reminder_sent_on`, `export const dynamic = "force-dynamic"`; `vercel.json` schedule `0 3 * * *` (08:00 PKT).
15. **Pages**: `params`/`searchParams` are Promises; validate `searchParams` via `parsePeriod()`; dashboard queries run in `Promise.all`.
16. **Env**: `DATABASE_URL` (transaction pooler 6543) at runtime; `DIRECT_URL` (session pooler 5432) only for drizzle-kit. Keep the Vercel function region in the same AWS region as the Supabase project: the owner's project lives in `ap-southeast-1`, so `vercel.json` pins `"regions": ["sin1"]` (Vercel's default `iad1` would add ~230ms to every query). Moving the project to Mumbai (`ap-south-1`/`bom1`) only buys ~20-30ms per round trip from Pakistan and is not worth recreating it.
17. **Logging/URLs**: never put email, cardholder name, last four, storage paths, chat ids or amounts in URLs, cache keys or logs.
18. **Not adopted**: `period date` column (kept `period_month`/`period_year`); `z.coerce.number()` (forms already submit numbers via `MoneyInput`/`NumberInput`; zod 4 coerce types poorly with react-hook-form).

## 8. Local development & testing without Supabase

- `tests/setup/local-postgres.ts` boots an embedded PostgreSQL (`embedded-postgres` package, binaries fetched by npm), creates a stub `auth.users` table and applies `drizzle/*.sql` idempotently.
- `npm test` runs vitest with that database (port 5434). Server-only modules are aliased, `next/cache`, `next/navigation`, `@/lib/auth` and `@/lib/supabase/server` are mocked in `tests/setup/mocks.ts`; `authState.userId` switches the acting user to prove isolation.
- `npx tsx scripts/local-db.ts --seed` starts a persistent dev database on port 5433 with synthetic data; `LOCAL_DEV_USER_ID` (+ optional `LOCAL_DEV_USER_EMAIL`/`_NAME`) makes `getUser()` and the proxy treat requests as that user. The bypass is hard-disabled when `NODE_ENV === "production"`.
- PDF upload/preview needs real Supabase Storage and is not covered by the offline mode.
