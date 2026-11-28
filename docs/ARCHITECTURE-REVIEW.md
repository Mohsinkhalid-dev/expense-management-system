# Architecture Review — Expense Management System

_Reviewer: software-architect · 2026-11-28 · Scope: ARCHITECTURE.md §2–§6 and PLAN.md. Stack decisions are
fixed and not re-litigated. This file corrects/extends ARCHITECTURE.md; where they conflict, this file wins
until ARCHITECTURE.md is updated by the lead._

Severity: **Blocker** = will ship wrong data or will not deploy/build; **Should fix** = do before the module is
marked done; **Nice to have** = do if cheap, otherwise log in TODO.

## 1. Corrections and additions

| # | Area | Severity | Exact change | Why |
|---|---|---|---|---|
| 1 | Money / Drizzle | **Blocker** | Define `money` as `customType<{data:number; driverData:string}>` (`dataType: 'numeric(14,2)'`, `fromDriver: Number`, `toDriver: v => v.toFixed(2)`); every aggregate must be ``sql`coalesce(sum(${t.amount}),0)`.mapWith(Number)``; add `check(amount > 0)` on all amount columns and `roundMoney(n) = Math.round(n*100)/100` in `money.ts` for any JS arithmetic (fees). | postgres-js returns `numeric` as `string`; `"1000"+"500"` silently becomes `"1000500"`. `customType` does not apply to `sum()` results, so aggregates need `mapWith`. |
| 2 | Pooler / driver | **Blocker** | `postgres(DATABASE_URL, { prepare:false, max:3, idle_timeout:20, connect_timeout:10 })` behind a `globalThis` singleton in `db/index.ts`. Add `DIRECT_URL` (session pooler, port 5432, same host) used **only** by `drizzle.config.ts` (`dbCredentials.url`, `schemaFilter:['public']`, `strict:true`). Migrations run locally/CI via `drizzle-kit migrate`, never at runtime, never `push` against prod. | Supavisor transaction mode rejects named prepared statements; drizzle-kit is unreliable over 6543; the free-tier direct host is IPv6-only, so the session pooler is the IPv4 path for migrations. `max:3` keeps per-lambda connections small while allowing `Promise.all` on the dashboard. |
| 3 | Security / RLS | **Blocker** | Call `.enableRLS()` on every `pgTable` in `schema.ts` (no policies needed) and keep Storage policies as designed. Document in `supabase/setup.sql` that app data is read only through Drizzle (role `postgres`, which has `bypassrls`), never through PostgREST. | `NEXT_PUBLIC_SUPABASE_ANON_KEY` is public by definition; without RLS, anyone with the URL + key reads every `public` table via the REST API. |
| 4 | PDF upload | **Blocker** | Do **not** push files through a Server Action. Flow: action `createUploadTarget({statementId, fileName, sizeBytes, mimeType})` validates ownership, `mime === 'application/pdf'`, `size ≤ 10 MB`, returns `{path, token}` from `supabase.storage.from('documents').createSignedUploadUrl(path)`; browser calls `uploadToSignedUrl(path, token, file)`; action `confirmDocument({statementId, path})` checks the object exists and inserts the `documents` row. | Vercel serverless request bodies are capped at 4.5 MB (and Server Actions default to 1 MB); a 10 MB cap through the function is impossible on Hobby. Direct-to-Storage also keeps the file off Vercel entirely. |
| 5 | Pay/unpay integrity | **Blocker** | (a) Partial unique index ``uniqueIndex('transactions_source_uq').on(t.sourceType, t.sourceId).where(sql`source_id is not null`)``. (b) All `*.transaction_id` FKs are `onDelete:'restrict'`. (c) Every `pay*` does `select … .for('update')` on the payable row first, returns early if already `paid`. (d) Transactions with `source_type is not null` are **locked**: `updateTransaction`/`deleteTransaction` add `isNull(transactions.sourceType)` to the `where`; UI shows them read-only with "unpay from source". (e) Inside `db.transaction` abort by `throw`, never by returning `{ok:false}`; the action wraps the tx in try/catch and maps to `ActionResult`. | Double-submit must not create two expenses (index + lock); a user deleting a linked transaction from the Expenses page must not leave a bill "paid" with no expense (lock + restrict); a returned error inside a Drizzle tx still commits. |
| 6 | Delete semantics | Should fix | Order inside one tx: collect linked `transaction_id`s (parent + children, e.g. loan → installments), delete the parent (FK cascade removes children), then `delete from transactions where id in (…)`. Cards/loans/committees/goals with any paid record default to **archive** (`is_active=false` / `status='archived'`); hard delete requires a confirm dialog stating "also deletes N expense transactions". | `transactions.source_id` is polymorphic (no FK), so cascade cannot reach it; hard-deleting a card silently changes past-month expense totals. |
| 7 | Next.js 16 | **Blocker** | Root file is `src/proxy.ts` exporting `export async function proxy(request: NextRequest)` (Supabase `updateSession` lives in `lib/supabase/proxy.ts`, not `middleware.ts`). Pages/layouts/route handlers type `params`/`searchParams` as `Promise<…>` and `await` them; `cookies()`/`headers()` are awaited. Install the `server-only` package explicitly. | `middleware.ts` is deprecated in 16; non-Promise `params` fails `next build` type-check; `server-only` is not bundled with Next. |
| 8 | Dates | Should fix | All `date` columns declared `date('…', { mode:'string' })`. `todayISO()` = `new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi'}).format(new Date())`. Every overdue/upcoming query receives `today` as a **parameter** from the action/page (never `current_date` in SQL). Add `addMonthsClamped(iso, n, day)` in `dates.ts` (Jan 31 + 1 → Feb 28). Rename `paid_at` → `paid_on date`. | Vercel and Supabase run in UTC; Karachi is UTC+5 with no DST, so "today" differs for 5 hours a day. Clamping is needed for `billing_day`/`due_day`/`installment_day` of 29–31. |
| 9 | Overdue in SQL | Should fix | Add `src/lib/db/filters.ts`: `overdueWhere(t, today) = and(eq(t.status,'unpaid'), lt(t.dueDate, today))`, `upcomingWhere(t, today, days)`, and ``derivedStatusSql(t, today) = sql<'paid'\|'unpaid'\|'overdue'>`case when ${t.status}='paid' then 'paid' when ${t.dueDate} < ${today} then 'overdue' else 'unpaid' end` `` for sorting/grouping in list queries. | One place to get the rule right; list pages can order by derived status without loading everything into JS. |
| 10 | `profiles` FK | Should fix | `profiles.id uuid primary key references authUsers.id onDelete cascade` using `import { authUsers } from 'drizzle-orm/supabase'`; every `user_id` references `profiles.id onDelete cascade`. | Deleting the auth user wipes all rows in one step; inserting data before a profile exists fails loudly instead of orphaning rows. |
| 11 | `ensureProfile` | Should fix | Run `ensureProfile(userId, email)` only from `signIn`/`signUp` actions and `auth/callback/route.ts`, implemented as `insert … onConflictDoNothing()` for the profile and `onConflictDoNothing({target:[categories.userId, categories.slug]})` for seed categories, inside one tx. `requireUser()` never touches the DB and is wrapped in `React.cache`. Alternative (equally acceptable): a `security definer` trigger on `auth.users` in a custom migration. | Per-request seeding adds a DB round trip to every page; post-auth placement is idempotent and runs once per login. |
| 12 | Loans | Should fix | Add `total_payable money not null` (defaults to `principal_amount`; user enters installment × months for bank loans). `remaining_balance` is **recomputed** in every loan tx as `total_payable − Σ paid_amount`, never decremented. Schedule: `count = total_installments ?? ceil(total_payable / installment_amount)`, due dates via `addMonthsClamped(start_date, n, installment_day)`, last row = remainder so Σ = `total_payable`. On `updateLoan` that changes amount/day/count: delete `status='unpaid'` rows (they have no transaction), regenerate from `max(paid installment_no)+1`, recompute balance. | EMI totals exceed principal; decrementing a cached balance drifts after edits/unpays; regenerating only unpaid rows preserves paid history and the `unique(loan_id, installment_no)` constraint. |
| 13 | Committees | Should fix | When `total_months` is null, DTO `remaining: number \| null` and `monthsRemaining: number \| null`; UI shows "Open-ended" and only `totalPaid`/`monthsPaid`. Default `total_months = members_count` in the form. Rows in `committee_payments` are created on create (all months when `total_months` known) and otherwise by `ensureCommitteePeriods(committeeId, throughMonth)` (`onConflictDoNothing` on `(committee_id, period_year, period_month)`) called from the committees page for `today + 3 months`. | `monthly_contribution × null` is `null`, not 0; without pre-created rows the current month never shows as unpaid/overdue on the dashboard. |
| 14 | Documents link | Should fix | Keep `documents.entity_type/entity_id` as the **only** link; drop `credit_card_statements.document_id`. Index `(user_id, entity_type, entity_id)`, `unique(storage_path)`, `check(entity_type in ('credit_card_statement'))`. Statement page `leftJoin(documents, and(eq(documents.entityType,'credit_card_statement'), eq(documents.entityId, statements.id)))`. Delete: remove DB rows in the tx, then `storage.remove(paths)` after commit; log failures (orphan file is acceptable, orphan row is not). | Two links = two sources of truth; polymorphic owner link matches the storage path layout and allows receipts later. |
| 15 | Storage / signed URLs | Should fix | Path `{userId}/credit_card_statement/{statementId}/{uuid}.pdf` — never `last_four`, bank or name in the path. Policies on `storage.objects` for select/insert/delete: `bucket_id='documents' and (storage.foldername(name))[1] = auth.uid()::text`. `GET /api/documents/[id]` → `requireUser` → load row by `id` + `user_id` → `createSignedUrl(path, 60)` → 302 with `Cache-Control: private, no-store`. No `SUPABASE_SERVICE_ROLE_KEY` anywhere in the app. | The user's session client is enough for every storage call; a service key in Vercel env is a needless blast radius. Statement PDFs contain full account data. |
| 16 | Cron | Should fix | `GET` only; ``if (!process.env.CRON_SECRET \|\| req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return 401`` (fail closed when unset). Add `profiles.last_reminder_sent_on date` and skip if `= today`. `vercel.json`: `{"crons":[{"path":"/api/cron/reminders","schedule":"0 3 * * *"}]}` (03:00 UTC = 08:00 PKT). | Vercel may retry; Hobby cron can be delayed up to an hour and runs once per day, so the job must be idempotent per day. |
| 17 | Vercel region | Should fix | Create the Supabase project in `ap-south-1` (Mumbai) or `ap-southeast-1` and set the matching Vercel function region (`bom1`/`sin1`) in project settings; dashboard queries run with `Promise.all`. | Hobby allows one function region; cross-continent round trips × 8 dashboard queries ≈ 1.5 s per page. |
| 18 | Auth hardening | Should fix | After creating the owner account, turn off "Allow new users to sign up" in Supabase Auth and keep email confirmation on; `requireUser()` uses `supabase.auth.getUser()` (or `getClaims()` if JWT signing keys are enabled), never `getSession()` for authorisation. | The login page is public; `getSession()` trusts an unverified cookie. |
| 19 | Indexes / checks | Should fix | Add: `bills(user_id, status, due_date)`, `credit_card_statements(user_id, status, due_date)`, `credit_card_payments(card_id, payment_date)`, `credit_card_payments(statement_id)`, `loan_installments(user_id, status, due_date)`, `committee_payments(user_id, status, due_date)`, `savings_contributions(goal_id, date)`, `transactions(user_id, category_id)`. Checks: `*_day between 1 and 31`, `period_month between 1 and 12`, `market_fee_percent between 0 and 5`, `outstanding_balance >= 0`, `credit_limit >= 0`. `bills.category_id` → `onDelete:'restrict'`; `categories.parent_id` → `onDelete:'restrict'`; system categories cannot be deleted (action guard on `is_system`). | Every dashboard/list query filters on `(user_id, status, due_date)`; fee percent must allow 0 for non-market cards; deleting a category under a bill must fail, not null out. |
| 20 | Card balances | Should fix | `outstanding_balance` is a user-maintained cache: creating/updating the **latest** statement sets it to `total_due − Σ payments(statement)`; `createCardPayment` does ``set({ outstandingBalance: sql`greatest(0, ${c.outstandingBalance} - ${amount})` })`` (amount, not `total_paid`); deleting a payment adds `amount` back and recomputes the statement status in the same tx. | Purchases are not tracked, so outstanding cannot be derived; arithmetic in SQL avoids float drift and lost updates. |
| 21 | Savings withdrawal | Should fix (decision) | Deposits create an expense transaction (`savings-transfer`) as designed; **withdrawals create no transaction** (they return money to the spendable pool and are not income). Confirm with the user. | Recording a withdrawal as income inflates the month's income KPI. |
| 22 | Validation | Should fix | `validations/common.ts`: `moneySchema = z.coerce.number().positive().max(999_999_999_999).transform(roundMoney)`, `isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)`, `monthYearSchema` for `searchParams`. Actions assert `category.kind === transaction.type` and `category.user_id === userId`. | `multipleOf(0.01)` is unreliable on floats; category ownership/kind is not enforceable in the DB. |
| 23 | Period columns | Nice to have | Replace `period_month int + period_year int` with `period date` (first of month, `check(period = date_trunc('month', period))`). | One column, trivially indexable, `+ interval '1 month'` for copy-to-next-month. |
| 24 | Small types | Nice to have | `last_four varchar(4) check (last_four ~ '^[0-9]{4}$')`; per-table statuses (`loans.status`, `committees.status`, `savings_goals.status`, `documents.entity_type`, `transactions.source_type`) as `text` + `check(in (…))` instead of four more enums; `updated_at` with `.$onUpdate(() => new Date())`. | `char(4)` pads; enum value changes need `ALTER TYPE` migrations. |
| 25 | Bill copy guard | Nice to have | `copyBillsToNextMonth` skips when a bill with the same `(category_id, title, period)` already exists; add `copied_from_id → bills (set null)`. | Prevents double copy if the button is pressed twice. |

## 2. Reference snippets (canonical shapes for the backend agent)

```ts
// src/lib/db/schema.ts (excerpt)
export const money = customType<{ data: number; driverData: string }>({
  dataType: () => 'numeric(14,2)', fromDriver: Number, toDriver: (v) => v.toFixed(2),
});
export const transactions = pgTable('transactions', {
  id: uuid().primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  amount: money('amount').notNull(),
  date: date('date', { mode: 'string' }).notNull(),
  sourceType: text('source_type'), sourceId: uuid('source_id'),
  // …
}, (t) => [
  index('transactions_user_date_idx').on(t.userId, t.date),
  uniqueIndex('transactions_source_uq').on(t.sourceType, t.sourceId).where(sql`source_id is not null`),
  check('transactions_amount_positive', sql`${t.amount} > 0`),
]).enableRLS();

// src/lib/db/index.ts
import 'server-only';
const g = globalThis as unknown as { __sql?: ReturnType<typeof postgres> };
const client = g.__sql ?? postgres(process.env.DATABASE_URL!, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10 });
if (process.env.NODE_ENV !== 'production') g.__sql = client;
export const db = drizzle(client, { schema });

// src/lib/actions/bills.ts — payBill shape (synthetic example: bill "Hostel rent", Rs 18,000)
export async function payBill(input: unknown): Promise<ActionResult<{ transactionId: string }>> {
  const { id: userId } = await requireUser();
  const parsed = payBillSchema.safeParse(input);
  if (!parsed.success) return fail('Invalid input', parsed.error.flatten().fieldErrors);
  const { id, amount, date } = parsed.data;
  try {
    const result = await db.transaction(async (tx) => {
      const [bill] = await tx.select().from(bills).where(and(eq(bills.id, id), eq(bills.userId, userId))).for('update');
      if (!bill) throw new ActionError('Bill not found');
      if (bill.status === 'paid') return { transactionId: bill.transactionId! };          // idempotent
      const [trx] = await tx.insert(transactions).values({
        userId, type: 'expense', categoryId: bill.categoryId, amount: amount ?? bill.amount, date,
        description: bill.title, sourceType: 'bill', sourceId: bill.id,
      }).returning({ id: transactions.id });
      await tx.update(bills).set({ status: 'paid', paidOn: date, paidAmount: amount ?? bill.amount, transactionId: trx.id })
        .where(eq(bills.id, id));
      return { transactionId: trx.id };
    });
    revalidatePath('/bills'); revalidatePath('/dashboard');
    return ok(result);
  } catch (e) { return fail(e instanceof ActionError ? e.message : 'Could not mark bill as paid'); }
}
```

Unpay mirrors it: lock → require `paid` → set `status:'unpaid', paidOn:null, paidAmount:null, transactionId:null` →
`delete from transactions where id = ?` → recompute balances (`loan.remaining_balance`, `card.outstanding_balance`,
statement status) in the same tx.

## 3. Standards for developers (extends ARCHITECTURE.md §2)

1. Money columns use the `money` custom type; every `sum()`/`sql` aggregate ends with `.mapWith(Number)`; JS arithmetic on money goes through `roundMoney`; balance updates are SQL expressions (`greatest(0, col - $1)`), never read-modify-write.
2. Dates are `YYYY-MM-DD` strings end to end (`date(…, { mode:'string' })`); "today" is always `todayISO()` (Asia/Karachi) passed as a parameter; use `addMonthsClamped` for any day-of-month arithmetic.
3. Overdue/upcoming/derived status come only from `src/lib/db/filters.ts` (`overdueWhere`, `upcomingWhere`, `derivedStatusSql`) and `status.ts` (`deriveStatus`) — no inline copies.
4. Every `pay*`/`unpay*`/`delete*` on a payable runs in one `db.transaction`, locks the payable with `.for('update')`, is idempotent on status, and aborts by throwing `ActionError`; the action converts to `ActionResult` outside the tx.
5. Transactions with `source_type` set are read-only in the Transactions module; their lifecycle belongs to the source module's `pay*`/`unpay*`/`delete*`.
6. Delete order: collect linked transaction ids → delete parent (cascade) → delete transactions. Prefer archive over hard delete when paid records exist.
7. `requireUser()` is `React.cache`d, calls `auth.getUser()`, and does no DB work; `ensureProfile()` runs only post-auth (sign in/up, callback).
8. Queries: `import 'server-only'`, `userId` first argument, `where` always includes `eq(t.userId, userId)` even when joining by id; return DTOs only.
9. Pages use `await params` / `await searchParams`; validate `searchParams` with zod and default month/year from `todayISO()`.
10. File uploads go browser → Storage via signed upload URL; the server only issues the target and records the row. Signed download URLs are 60 s, served only via `/api/documents/[id]` after an ownership check, `Cache-Control: private, no-store`.
11. Never put `email`, `cardholder_name`, `last_four`, `storage_path`, Telegram chat id or amounts in URLs, query strings, cache keys or logs; log `{ action, userId, entityId, message }` only.
12. Env: `DATABASE_URL` (6543) for runtime, `DIRECT_URL` (5432) for drizzle-kit only; no service-role key; `.env.example` committed, `.env.local` ignored. Migrations are generated with `drizzle-kit generate`, reviewed, committed, applied with `drizzle-kit migrate`.
13. Every table: `.enableRLS()`, `user_id` FK → `profiles.id` cascade, `created_at`/`updated_at` (`$onUpdate`), and the indexes in row 19.
14. Cron route: `GET`, fail-closed secret check, idempotent per day (`last_reminder_sent_on`), `export const dynamic = 'force-dynamic'`.
15. Seed and test fixtures use synthetic names/amounts only (e.g. "Sample Bank", `last_four` `0000`); never a real statement PDF in the repo.

## 4. Top risks

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| 1 | Numeric-as-string bugs slip past type-checks (`string` in a `number` DTO looks fine until it is summed). | Dashboard totals wrong; silent. | Row 1 + a unit test per query module asserting `typeof dto.amount === 'number'`; functional QA checks month totals against hand-summed synthetic data. |
| 2 | Public anon key + no RLS exposes all tables through PostgREST. | Full data disclosure of statements, balances. | Row 3; Lead QA gate includes `curl` against `/rest/v1/transactions` with the anon key expecting an empty/denied result. |
| 3 | Upload path breaks on Vercel (4.5 MB) only in production, not locally. | Phase 3 feature dead on deploy. | Row 4; test a 9 MB synthetic PDF on the Vercel preview deployment before Phase 3 is accepted. |
| 4 | Cached balances (`remaining_balance`, `outstanding_balance`, statement status) drift after edits/unpays/deletes. | Wrong "remaining" numbers over months of use. | Rows 12 and 20: recompute (not decrement) inside the same tx; a `queries/integrity.ts` check (Σ linked transactions vs paid records) shown on Settings as a Nice to have. |
| 5 | Supabase free project pauses after 7 idle days; direct host IPv6-only; pooler quirks. | App down until manual restore; migrations fail on dev machine. | Daily cron DB hit (verify it counts as activity; if not, also ping REST with the anon key); `DIRECT_URL` via session pooler; `prepare:false`; README runbook for "Restore project". |

## 5. Decisions routed to the user (not decided here)

- Savings withdrawals: no transaction (recommended) vs income transaction (row 21).
- Hard delete vs archive for cards/loans/committees with history (row 6).
- Supabase/Vercel region pairing (row 17) — pick once; moving a Supabase project later is a manual export/import.
- Whether to adopt `period date` (row 23) now, before the first migration is generated, or never.
