# Expense Management System

Personal finance web app for one person (PKR, Pakistan). Mobile-first (380 px and up), runs entirely on
free tiers: Next.js 16 on Vercel Hobby, Supabase Postgres + Auth + Storage, Resend for reminders.
Decision-support only: it records what you enter, it does not advise.

## Features

- **Dashboard** — monthly KPIs (income, expenses, remaining, card outstanding, savings), expense donut by
  category, daily trend, upcoming payables, paid / unpaid / overdue summary, month-year filter.
- **Income** — salary and other income, monthly summary.
- **Expenses** — categorised daily entries (Food, Travel, Fuel, Other tabs; Rent, Utilities, etc. seeded
  per user), monthly totals. Every payment below also writes an expense transaction so totals stay consistent.
- **Bills** — rent (hostel/house), home internet, mobile package; mark paid/unpaid; copy recurring bills
  to next month; overdue derived from due date (never stored).
- **Credit cards** — Pakistani bank cards with logos, monthly statements with **PDF upload and in-app
  preview**, payments by bank transfer or **market agent with 1–5 % fee**, outstanding balance auto-updated.
- **Loans / EMI** — bank or personal loans, generated installment schedule, remaining balance, auto-close.
- **Committee (ROSCA)** — monthly contributions (default Rs 30,000), paid / remaining totals.
- **Savings** — goals, deposits / withdrawals, progress bars.
- **Reminders** — daily "overdue / due soon" email digest, in-app reminders panel, configurable
  lead days in Settings.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, React Server Components, Server Actions), React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui (Radix), lucide-react, vaul bottom sheets, sonner toasts |
| Charts / forms | Recharts; react-hook-form + zod 4 (same schemas on client and server) |
| Database | Supabase Postgres via Drizzle ORM + drizzle-kit; `pg` (node-postgres) driver through the Supavisor transaction pooler — one round trip per query, no prepared statements |
| Auth / storage | Supabase Auth (email + password, `@supabase/ssr`); Supabase Storage private bucket `documents` |
| Reminders | Vercel Cron → `/api/cron/reminders` → Resend (email) |
| Hosting | Vercel Hobby + GitHub |

## Free-tier limits that shape the app

| Service | Limit | Consequence |
|---|---|---|
| Supabase Free | 500 MB database, 1 GB storage, 50k MAU, 2 projects; **project pauses after 7 idle days** | PDFs capped at 10 MB; the daily cron query helps keep the project awake; see Troubleshooting |
| Vercel Hobby | **One cron run per day per job**; **4.5 MB request body**; one function region; non-commercial use only | Reminders are a daily digest, not real-time; PDF uploads go **browser → Supabase Storage** via signed upload URL, never through a Vercel function |
| Resend Free | 3,000 emails/month, 100/day; **without a verified domain you can only send to your own Resend account email**, from `onboarding@resend.dev` | Fine for a personal app; verify a domain only if you want another recipient |
| Bank logos | Google / DuckDuckGo favicon services and optional logo.dev are best-effort | Brand-coloured monogram fallback always renders |

## Local setup

Prerequisites: Node.js **20 or newer** (`engines` in `package.json`), npm, a free Supabase account.

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Create a Supabase project.** Pick a region close to you (the owner's project is in
   `ap-southeast-1`, Singapore) and keep Vercel's function region in the same place — `vercel.json`
   pins `sin1`. Moving a project between regions later is a manual export/import, so pick once. Note
   the database password you set.
3. **Create `.env.local`** from the template and fill in the values.
   ```bash
   cp .env.example .env.local
   ```
   | Variable | Where it comes from |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → API → Project URL (`https://<ref>.supabase.co`) |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API → anon / publishable key |
   | `DATABASE_URL` | Project Settings → Database → Connection string → **Transaction pooler, port 6543**. Used by the app at runtime. |
   | `DIRECT_URL` | Same screen → **Session pooler, port 5432**. Used only by `drizzle-kit` (migrations, studio). The "direct" host `db.<ref>.supabase.co` is **IPv6-only** on the free tier, so use the pooler host for both. |
   | `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` locally; your Vercel URL in production. Used for links in reminder messages and the sign-up confirmation redirect. |
   | `CRON_SECRET`, `RESEND_API_KEY`, `REMINDER_EMAIL_FROM`, `NEXT_PUBLIC_LOGO_DEV_TOKEN` | Optional — see Reminders and Bank logos below. The app runs without them. |

   Replace `[YOUR-PASSWORD]` in both connection strings with the database password. Example (synthetic):
   `postgresql://postgres.abcdefghijklmnop:s3cret-example@aws-0-ap-south-1.pooler.supabase.com:6543/postgres`
4. **Apply the database migration** (creates all tables, indexes, enums and enables Row Level Security):
   ```bash
   npm run db:migrate
   ```
   This runs `drizzle/*.sql` over `DIRECT_URL`. Never run `drizzle-kit push` against this database.
5. **Create the storage bucket and policies.** In the Supabase dashboard open SQL Editor and run the
   whole of `supabase/setup.sql` once. It creates the private `documents` bucket (10 MB, PDF only) and
   per-user folder policies on `storage.objects`.
6. **Start the app**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` → redirected to `/login`. Use the **Create account** tab. Your profile
   and system categories are seeded on first visit to the app shell.
   Keep using plain `npm run dev` between restarts: Turbopack's persistent cache lives in `.next/dev/cache`,
   and `npm run dev:clean` / `npm run clean` (`rm -rf .next`) throw it away, so the next visit to each
   route is a full cold compile (≈4.5s for the dashboard). Reach for them only after changing
   `next.config.ts`, Tailwind or dependencies. The dev server also compiles every route on first visit
   and serves unminified React — judge real speed with `npm run build && npm start`.
7. **Lock the app down (personal use).** In Supabase → Authentication → Providers → Email:
   - Turn **off** "Allow new users to sign up" once your account exists. The login page will then show
     "Sign-ups are disabled for this app." to anyone else.
   - **Email confirmation**: keep it **on** (default) for the normal flow — Supabase emails a link that
     lands on `<NEXT_PUBLIC_APP_URL>/auth/callback`, so `NEXT_PUBLIC_APP_URL` and the redirect URLs
     below must be correct *before* you sign up. Turning it **off** is simpler for a single-owner app
     (sign-up logs you in immediately, no email round trip) at the cost of not proving the address is
     yours — acceptable once sign-ups are disabled, which is the real gate here.
   - Authentication → URL Configuration: set **Site URL** to `NEXT_PUBLIC_APP_URL` and add **both**
     `http://localhost:3000/auth/callback` (sign-up confirmation) and `http://localhost:3000/reset-password`
     (forgot-password) — and later their production equivalents — to **Redirect URLs**. Supabase silently
     falls back to the Site URL for any redirect that isn't allow-listed here, which would break the
     "forgot password" link, so don't skip the second one.
   - Both "Create account" and "Forgot password?" use Supabase's **default** email templates as-is (a
     plain confirmation/reset link) — no Custom SMTP, no template edits, and no OTP-length setting
     needed. Sign-up confirmation lands on `/auth/callback` and signs the user in; the reset link lands
     on `/reset-password`, where the app detects the recovery session and asks for a new password.

## Reminders (optional)

Set only what you want. Nothing is sent unless the cron route runs.

| Variable | How to get it |
|---|---|
| `CRON_SECRET` | Any long random string (`openssl rand -hex 32`). Vercel sends it as `Authorization: Bearer <CRON_SECRET>` to the cron route; the route returns **401 when the secret is unset or wrong** (fails closed). |
| `RESEND_API_KEY` | resend.com → API Keys. `REMINDER_EMAIL_FROM=Expense Manager <onboarding@resend.dev>` works without a domain, **but delivery only reaches the email address of your Resend account**. Use that address for your app login, or verify a domain. |

How it works (`src/app/api/cron/reminders/route.ts`): `vercel.json` schedules `GET /api/cron/reminders`
at `0 3 * * *` UTC (08:00 PKT). For every profile it collects unpaid items that are overdue or due within
the user's **reminder days** (Settings, default 3, range 0–30), sends email if the Email digest toggle is
on, then stamps `profiles.last_reminder_sent_on` so a retry on the same day is a no-op. The sender is a
plain `fetch` call (`src/lib/reminders/senders.ts`); failures are logged and reported in the JSON
response, never thrown.

Test it manually (the `force=1` flag bypasses the once-per-day guard):
```bash
curl -H "Authorization: Bearer $CRON_SECRET" "$APP_URL/api/cron/reminders?force=1"
# → {"ok":true,"today":"2026-11-28","users":1,"results":{"1a2b3c4d":{"overdue":1,"dueSoon":2,"email":true}}}
```

## Deploy to Vercel

1. Push the repo to GitHub and **Import** it in Vercel (framework auto-detected as Next.js; leave Root
   Directory at the default — the repo root is the app).
2. **Before the first deploy**, add the variables under Project → Settings → Environment Variables:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DATABASE_URL`, `SUPABASE_JWKS`,
   `CRON_SECRET`, `REMINDER_EMAIL_FROM`, and `NEXT_PUBLIC_APP_URL` set to the production URL
   (`https://<project>.vercel.app`). The form accepts a pasted multi-line `.env` block. Without the
   two `NEXT_PUBLIC_SUPABASE_*` values every page answers **503 "Server is not configured"**, and
   `GET /api/health` reports which names are missing (booleans only) and whether the database answers —
   check it after every deploy.
3. `vercel.json` pins the function region to `sin1` (Singapore) next to the `ap-southeast-1` database;
   change both together if you ever recreate the Supabase project elsewhere.
4. Deploy. `vercel.json` is picked up automatically and the cron job appears under Settings → Cron Jobs.
   Hobby cron may run up to an hour late; the route is idempotent per day so that is harmless.
5. After the first deploy, go back to Supabase → Authentication → URL Configuration: set **Site URL** to
   the production URL and add both `https://<project>.vercel.app/auth/callback` and
   `https://<project>.vercel.app/reset-password` to **Redirect URLs**. Changing env variables later needs
   a **Redeploy** (Deployments → ⋯ → Redeploy) because `NEXT_PUBLIC_*` values are inlined at build time.
6. Before trusting the credit-card module in production, upload a ~9 MB synthetic PDF on the deployed
   site once — the 4.5 MB body limit only bites on Vercel, not locally.

## Bank logos

`public/banks/alfalah.png`, `public/banks/ubl.png` and the installment-store icons (`afzal-electronics`,
`naeem-electronics`, `qistbazaar`, `kistpay`) ship with the app and are always tried first — see `BUNDLED_LOGO_CODES` in `src/lib/banks.ts`.
After adding further files to `public/banks/`, either add the code there or set
`NEXT_PUBLIC_LOCAL_BANK_LOGOS` to the codes you added (e.g. `hbl,meezan`) or `*`; otherwise local files
are not probed and the favicon services + monogram fallback are used.

Registry: `src/lib/banks.ts` (codes `alfalah`, `faysal`, `bop`, `js`, `ubl`, `meezan`, `hbl`, `mcb`,
`abl`, `askari`, `nbp`, `scb`, `soneri`, `bankislami`, `dib`, `habibmetro`, `albaraka`; a card whose code
has since been removed from the list still renders as "Other bank" with a monogram).
`BankLogo` (`src/components/shared/bank-logo.tsx`) tries sources in order and moves
to the next on any image error, so a broken image is never shown:

1. `public/banks/<code>.png`, then `public/banks/<code>.svg` — **drop an official logo here to override
   everything else** (the folder is served without auth).
2. `https://img.logo.dev/<domain>` — only when `NEXT_PUBLIC_LOGO_DEV_TOKEN` is set (free tier).
3. Google favicon service, then DuckDuckGo icon service (best-effort).
4. Brand-coloured monogram (`bankMonogram()`), e.g. `HBL`, `MEE`, `?` for "Other bank".

Add a new bank by appending to `BANKS` with a `code`, `name`, `shortName`, website `domain` and `color`.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Next.js dev server with Turbopack on port 3000 |
| `npm run build` / `npm run start` | Production build / serve the build locally |
| `npm run lint` | ESLint over `src` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Generate a new SQL migration in `drizzle/` after editing `src/lib/db/schema.ts`; review and commit it |
| `npm run db:migrate` | Apply pending migrations over `DIRECT_URL` (falls back to `DATABASE_URL`) |
| `npm run db:studio` | Drizzle Studio against `DIRECT_URL` |
| `npm test` / `npm run test:watch` | Runs the vitest suite (unit tests for helpers + integration tests for every money flow) against an **embedded PostgreSQL** that is downloaded with `npm install` — no Docker or Supabase needed |

## Project structure

```
src/
  app/
    (auth)/login/            public sign in / create account
    auth/callback/           Supabase email-confirmation callback
    (app)/                   protected shell: dashboard, income, expenses, bills, credit-cards,
                             loans, committees, savings, settings
    api/cron/reminders/      daily digest (Vercel Cron)
    api/documents/[id]/      ownership check → 60 s signed URL → 302 (PDF preview)
  components/                ui/ (shadcn), shared/, layout/, per-module folders
  lib/
    db/                      schema.ts (Drizzle, source of truth), index.ts (client), filters.ts
    actions/                 "use server" mutations returning ActionResult
    queries/                 server-only reads returning plain DTOs
    validations/             zod schemas shared by forms and actions
    reminders/               digest formatting + email sender
    supabase/                server / browser / middleware clients
    auth.ts banks.ts categories.ts dates.ts money.ts status.ts
  proxy.ts                   session refresh + route guard (Next.js 16 replacement for middleware)
drizzle/                     committed SQL migrations
supabase/setup.sql           storage bucket + policies (run once)
docs/                        PLAN, ARCHITECTURE (§7 amendments win), ARCHITECTURE-REVIEW,
                             REQUIREMENTS, DESIGN, TODO, CHANGELOG
```

Read `CLAUDE.md` and `docs/ARCHITECTURE.md` before changing code; they define the conventions
(money, dates in Asia/Karachi, derived status, pay/unpay transactions).

## Quality checks

| Check | Command | Status at 0.1.0 |
|---|---|---|
| Type-check | `npm run typecheck` | clean |
| Lint | `npm run lint` | clean |
| Unit + integration tests (embedded Postgres) | `npm test` | 47 passing |
| Production build | `npm run build` | passing |

Reports from the release review live in `docs/`: `CODE-REVIEW.md` (security and correctness review with the
fix list), `QA-FUNCTIONAL.md` (112 functional checks through the UI with database verification),
`QA-UI.md` (responsive and accessibility pass at 380/768/1024/1440 in light and dark mode) and
`TODO.md` (status plus the bug log).

## Running offline (no Supabase) for development and QA

The repo ships an embedded PostgreSQL (the `embedded-postgres` dev dependency) and a local-only
auth bypass so the whole app can be exercised without a Supabase project. PDF upload/preview is the
only feature that needs Supabase Storage and is skipped in this mode.

```bash
# 1) Start the local database (first run initialises it and applies drizzle/*.sql); --seed adds synthetic sample data
npx tsx scripts/local-db.ts --seed

# 2) In another terminal, run the app as the seeded user (sets the env vars for you)
bash scripts/dev-local.sh
```

`LOCAL_DEV_USER_ID` is ignored when `NODE_ENV=production`, so it can never bypass sign-in on Vercel.
The data lives in `.local-pg/` (git-ignored).

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| First request after a few days fails with a connection error | Supabase free project **paused after 7 idle days**. Dashboard → project → **Restore** (about a minute). The daily cron query is meant to keep it awake; if it still pauses, open the app once a week. |
| `Error: DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.` | Thrown by `src/lib/db/index.ts`. Locally: create `.env.local`. On Vercel: add the variable and redeploy. |
| `npm run db:migrate` hangs or errors with prepared-statement / `ENETUNREACH` messages | You are migrating over port **6543** (transaction mode) or the IPv6-only direct host. Set `DIRECT_URL` to the **session pooler, port 5432**, on the `aws-0-<region>.pooler.supabase.com` host. |
| Statement upload fails with a storage or policy error | `supabase/setup.sql` was not run, or was run before the migration. Check Storage → `documents` bucket exists, is private, 10 MB, `application/pdf` only, and the four `documents_*_own` policies exist on `storage.objects`. |
| Statement preview opens in a new tab instead of inline on iOS / some mobile browsers | Browser behaviour for PDFs, not a bug. The link is still a 60 s signed URL served only after an ownership check. |
| Cron test returns `401` | Missing or mismatched `CRON_SECRET`, or the `Authorization: Bearer` header is absent. |
| Login page says "Sign-ups are disabled for this app." | You turned off sign-ups before creating your account; re-enable, sign up, disable again. |
| Confirmation email link lands on an error | `NEXT_PUBLIC_APP_URL` or the Supabase Redirect URL does not include `/auth/callback` for that origin. |

## Security and privacy notes

- **RLS is enabled on every table** (in `drizzle/0000_init.sql` and repeated in `supabase/setup.sql`) with no
  policies, so the public anon key gets nothing through Supabase's REST API. The app reads through Drizzle as
  the `postgres` role and scopes every query by `user_id`.
- **No service-role key** exists anywhere in the app or its env. Only `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` are public.
- Uploaded PDFs live in a **private bucket** under `<user id>/credit_card_statement/<statement id>/<uuid>.pdf`;
  storage policies restrict each user to their own folder; previews use **60 s signed URLs** with
  `Cache-Control: private, no-store`.
- `src/proxy.ts` guards every route except `/login`, `/auth/*` and `/api/cron/*` (which has its own secret).
- No personal data (email, cardholder name, last four digits, amounts, storage paths, chat ids) is placed in
  URLs, query strings or logs. Tests and fixtures must use synthetic data only.
- `.gitignore` excludes all `.env*` files except `.env.example`. Keep `.env.local` out of git and rotate the
  database password and `CRON_SECRET` if they ever leak.
- This is a personal record-keeping tool. It is not financial advice and it does not talk to any bank.
