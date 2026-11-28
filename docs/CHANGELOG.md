# Changelog

All notable changes to this project are recorded here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow semantic versioning.

## [0.1.0] — 2026-11-28 — initial release

First release of the Expense Management System: a personal, mobile-first (380 px+) PKR finance app on
Next.js 16 + Supabase + Drizzle, deployable to Vercel Hobby using free-tier services only.
Phase numbering matches `docs/PLAN.md` §5; status at release time is tracked in `docs/TODO.md`.

### Added

| Phase | Scope |
|---|---|
| 0 Foundation | Next.js 16 / TypeScript / Tailwind v4 / shadcn/ui scaffold; Supabase server, browser and proxy clients; auth guard (`requireUser`); Drizzle schema and `drizzle/0000_init.sql` (RLS on every table); `supabase/setup.sql` (private `documents` bucket + per-user storage policies); login / create-account page; profile and system-category seeding; app shell (sidebar on desktop, bottom nav on mobile); shared components (ResponsiveDialog, ResponsiveTable, StatusBadge, Money/MoneyInput, MonthPicker, EmptyState, BankLogo, ConfirmDialog); helpers for money, Asia/Karachi dates, derived status and the Pakistani bank registry |
| 1 Income & Expenses | Transactions CRUD, category tabs (Food / Travel / Fuel / Other), monthly totals |
| 2 Bills | Rent (hostel / house), home internet, mobile package — CRUD, mark paid / unpaid (creates or removes the linked expense), derived overdue, copy recurring bills to next month |
| 3 Credit Cards | Cards CRUD with bank logos and monogram fallback; monthly statements; PDF statement upload (≤ 10 MB) direct to Supabase Storage via signed upload URL with in-app preview through `/api/documents/[id]`; payments by bank transfer or market agent with 1–5 % fee; outstanding balance auto-update |
| 4 Loans & EMI | Loans CRUD (bank / personal / other), generated installment schedule, mark installment paid, remaining balance, auto-close when finished |
| 5 Committee | Committee CRUD (default contribution Rs 30,000), monthly payment rows, totals paid / remaining, open-ended committees |
| 6 Savings | Goals CRUD, deposits / withdrawals, progress bars |
| 7 Dashboard | KPI tiles (income, expenses, remaining, card outstanding, savings), upcoming payables, paid / unpaid / overdue summary, expense breakdown donut, daily trend chart, month / year filter |
| 8 Reminders & Settings | Settings page (profile, reminder days, email toggle, Telegram chat id); `GET /api/cron/reminders` with fail-closed `CRON_SECRET` and once-per-day idempotency; `vercel.json` daily cron (`0 3 * * *` UTC); Resend email and Telegram senders; in-app reminders panel |
| 9 QA & Review | UI QA at 380 / 390 / 768 / 1024 / 1440, functional QA of calculations and flows, code review, Lead QA gate |
| 10 Release prep | `README.md` (setup, env vars, free-tier limits, Vercel steps, troubleshooting), `.env.example`, `vercel.json`, this changelog, first commit |

### Documentation

- `docs/PLAN.md`, `docs/ARCHITECTURE.md` (with §7 post-review amendments), `docs/ARCHITECTURE-REVIEW.md`,
  `docs/REQUIREMENTS.md`, `docs/DESIGN.md`, `docs/TODO.md`.

### Known limitations

- Supabase free projects pause after 7 idle days; restore from the dashboard.
- Vercel Hobby runs cron at most once per day, so reminders are a daily digest.
- No free SMS gateway for Pakistan; Telegram or email is used instead.
- Favicon-service bank logos are best-effort; official logos can be placed in `public/banks/<code>.svg`.
- Some mobile browsers open PDF previews in a new tab instead of inline.

[0.1.0]: #010--2026-11-28--initial-release

### Review and QA fixes (same day)

- Security: `ensureCommitteePeriods` and `buildSchedule` moved out of Server Action files; post-login redirects limited to same-origin paths; strict document ids and upload paths; security headers (`frame-ancestors 'none'`, nosniff, referrer policy).
- Correctness: loan schedules renumber after the highest paid installment; zero-balance statements stay paid; editing an old statement never overwrites the current card balance; month-end bills copy to the next month-end; inactive cards are excluded from dashboard and reminder lists.
- Features from acceptance criteria: income other than salary requires a description; day-grouped expense lists with daily subtotals; read-only "Payments" tab on Expenses with links to the source records; per-payment market fee override; committee "Mark paid" takes the amount actually paid.
- Hardening: submit buttons block synchronous repeat clicks; dialogs no longer reset while open; batched page queries; lazy database connection so `next build` works without `DATABASE_URL`.
- Tests: 47 vitest cases including a security contract suite (cron auth, document ownership, upload path, production-disabled dev bypass).

### 2026-11-29 — Telegram reminder channel removed

Dropped at the owner's request. `sendTelegram`/`digestTelegram`, `TELEGRAM_BOT_TOKEN`, and the
`telegramChatId` profile setting (incl. its field on the Settings page) are gone. Reminders are now
email (Resend) + the in-app bell only. No database migration needed — it only ever lived in the
`profiles.settings` jsonb column.
