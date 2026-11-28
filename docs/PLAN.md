# Expense Management System — Implementation Plan

_Last updated: 2026-11-28_

## 1. What is being built

A personal, mobile-first (380px+) expense management web app for daily use: salary and other
income, categorised expenses (Rent, Travel, Fuel, Food, Internet/Mobile), Pakistani bank credit
cards with PDF statements and payments, loans/EMIs, committee (ROSCA) contributions, savings goals,
and a monthly dashboard with charts and paid / unpaid / overdue summaries. Deployable to Vercel
free tier, backed entirely by free-tier services.

## 2. Technology stack (all free / open-source)

| Layer | Choice | Why | Free-tier limits |
|---|---|---|---|
| Framework | Next.js (App Router, TypeScript, React Server Components, Server Actions) | Vercel-native, zero-config deploy, one codebase for UI + server logic | Vercel Hobby: 100 GB bandwidth/mo, serverless functions, cron jobs limited to **once per day** |
| Styling / UI | Tailwind CSS v4 + shadcn/ui (Radix primitives) + lucide-react icons | Professional, accessible, fully owned component source | None |
| Bottom sheets | `vaul` (Drawer) via a `ResponsiveDialog` wrapper: Dialog on ≥768px, bottom sheet below | Required UX: modals on desktop, bottom sheets on mobile | None |
| Charts | Recharts | Free, responsive, SSR-friendly | None |
| Forms / validation | react-hook-form + zod (shared schemas server + client) | Same validation on both sides | None |
| Database | Supabase Postgres (free tier) | Postgres + Auth + Storage in one free project | 500 MB DB, 1 GB file storage, 50k MAU, 2 projects, **project pauses after 7 days of inactivity** (one click to restore) |
| ORM / migrations | Drizzle ORM + drizzle-kit, `postgres` driver over Supabase pooler | Typed schema, SQL migrations committed to git, serverless-safe | None |
| Auth | Supabase Auth (email + password) via `@supabase/ssr` | Free, cookie sessions, protects the app so data is private | 50k MAU |
| File storage | Supabase Storage (private bucket `documents`, signed URLs) | PDF credit-card statements | 1 GB total, 50 MB per file (we cap at 10 MB) |
| Email reminders | Resend (free) **or** Gmail SMTP via Nodemailer | Free daily "due soon / overdue" digest | Resend: 3,000 emails/mo, 100/day, sends only to your own verified address unless you verify a domain |
| Scheduling | Vercel Cron → `/api/cron/reminders` | Free | Hobby plan: 1 run per day per job |
| Bank logos | Local `/public/banks/*.svg|png` → free favicon services (Google, DuckDuckGo) → brand-coloured monogram fallback | No paid logo API | Favicon services are best-effort; monogram always works |
| Deployment | Vercel Hobby + GitHub | Free | Non-commercial use only on Hobby |

No paid API or subscription is used anywhere. Everything optional (email, logo.dev) is
gated by environment variables and the app works fully without them.

## 3. Architecture summary

See `docs/ARCHITECTURE.md` for the full schema and module contracts.

- **Single Next.js app**, `src/` layout. Pages are React Server Components that call typed query
  functions in `src/lib/queries/*`; all writes go through Server Actions in `src/lib/actions/*`
  validated with zod and scoped to the signed-in user.
- **Data access**: Drizzle ORM schema in `src/lib/db/schema.ts`; every query filters by
  `user_id` from the Supabase session. RLS is additionally enabled on Storage.
- **Money** is stored as `numeric(14,2)` in PKR and handled as JS numbers in the app.
- **Status model**: records store `paid` / `unpaid`; `overdue` is derived (`unpaid` and
  `due_date < today` in Asia/Karachi), so nothing ever goes stale.
- **Every payment creates an expense transaction** (bill, card payment incl. market fee, loan
  installment, committee contribution, savings transfer), so the dashboard totals are consistent.
- **Responsive shell**: left sidebar on desktop, bottom navigation on mobile; tables render as card
  lists below 768px; all dialogs become bottom sheets on mobile.

## 4. Team responsibilities

| Role | Agent | Owns |
|---|---|---|
| Lead / coordinator | Claude (this session) | Requirements, plan, foundation code, integration, final fixes |
| Product Manager | `product-manager` | User stories + acceptance criteria (`docs/REQUIREMENTS.md`) |
| UI/UX Designer | `ui-ux-designer` | Design system tokens, screen specs, responsive rules (`docs/DESIGN.md`) |
| Backend Architect | `software-architect` | Review of schema/architecture, standards |
| Backend Developer | `backend-developer` | Server actions, queries, calculations, storage, cron |
| Frontend Developer | `frontend-developer` | Pages, forms, components, responsive behaviour |
| QA Engineer | `qa-ui-tester`, `qa-functional-tester`, `lead-qa` | UI tests, functional tests, release gate |
| Code Reviewer | general-purpose reviewer agent + `/code-review` | Quality, maintainability, security |

## 5. Development phases

| Phase | Scope | Priority |
|---|---|---|
| 0 Foundation | Scaffold, deps, Supabase + Drizzle, schema & migration, auth, app shell, shared components, seed categories | Must |
| 1 Income & Expenses | Transactions CRUD, category tabs (Food / Travel / Fuel / Other), monthly totals | Must |
| 2 Bills | Rent (Hostel/House), Home Internet, Mobile Package — CRUD, mark paid, overdue, copy to next month | Must |
| 3 Credit Cards | Cards CRUD with bank logos, statements + PDF upload/preview, payments with market fee, outstanding auto-update | Must |
| 4 Loans & EMI | Loans CRUD, installment schedule, mark paid, remaining balance | Must |
| 5 Committee | Committee CRUD (default PKR 30,000), monthly payments, totals, remaining | Must |
| 6 Savings | Goals, contributions, progress bars | Must |
| 7 Dashboard | KPIs, charts, upcoming payments, paid/unpaid/overdue, month/year filter | Must |
| 8 Reminders | Cron route, email (Resend), in-app reminders panel, settings page | Should |
| 9 QA & review | UI QA, functional QA, code review, fixes, Lead QA gate | Must |
| 10 Release prep | README, env docs, `vercel.json`, git init + first commit | Must |

## 6. Assumptions made (no confirmation requested)

1. Single-user personal app, but every record is user-scoped so a second account could be added.
2. Currency is PKR everywhere; formatting uses `en-PK` locale (e.g. `PKR 1,25,000` style avoided — we use `Rs 125,000`).
3. "Market bill payment fee" means the 1–5% charged by market agents when they pay a card bill on your behalf; the fee applies only when payment method is **Market**, and the fee is recorded as part of the expense.
4. Credit card billing date / due date are stored as **day of month** on the card (e.g. billing 5th, due 25th); each monthly statement stores concrete dates.
5. Loan installments are generated as a schedule from the start date; marking one paid reduces the remaining balance by the paid amount.
6. Committee payout is tracked as a single optional payout date/month; the main need is contribution tracking.
7. Overdue is computed, not stored, using Pakistan time (Asia/Karachi).
8. Mobile minimum width is 380px; tested at 380, 390, 768, 1024, 1440.

## 7. Known limitations to be aware of

- Supabase free projects pause after 7 days without activity; the first request after a pause will fail until you click "Restore" in the Supabase dashboard (takes ~1 minute). A daily cron hit keeps it awake.
- Vercel Hobby cron runs at most once per day, so reminders are a daily digest, not real-time.
- Free SMS is not available in Pakistan; email reminders and the in-app panel are used instead (Telegram was removed by owner request — see TODO.md).
- Bank logos from favicon services are best-effort; drop official logos into `public/banks/<code>.svg` to override.
- PDF preview uses the browser's built-in viewer; some mobile browsers open the PDF in a new tab instead of inline.
