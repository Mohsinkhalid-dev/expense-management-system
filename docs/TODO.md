# TODO — Expense Management System

Legend: `[x]` Done · `[ ]` To Do · `[~]` In progress

## Phase 0 — Foundation
- [x] Create project folder and plan docs (PLAN, ARCHITECTURE, TODO)
- [x] Scaffold Next.js + TypeScript + Tailwind v4 + shadcn/ui
- [x] Supabase clients (server / browser / middleware) and auth guard
- [x] Drizzle schema, migration SQL, storage setup SQL
- [x] Login / sign-up page and profile + category seeding
- [x] App shell: sidebar (desktop), bottom nav (mobile), page header
- [x] Shared components: ResponsiveDialog, ResponsiveTable, StatusBadge, MoneyInput, DatePicker, MonthPicker, EmptyState, BankLogo, ConfirmDialog
- [x] Helpers: money, dates (Asia/Karachi), status derivation, banks registry

## Phase 1 — Income & Expenses
- [x] Income list + add/edit/delete + monthly summary
- [x] Expenses page with Food / Travel / Fuel / Other tabs, daily entries, monthly totals

## Phase 2 — Bills (Rent, Internet, Mobile)
- [x] Backend (queries + actions) done; UI done
- [x] Bills CRUD with provider, billing date, due date, status
- [x] Mark paid / unpaid (creates / removes expense transaction)
- [x] Copy recurring bills to next month

## Phase 3 — Credit Cards
- [x] Backend (queries + actions + document upload/preview route) done; UI done
- [x] Cards CRUD with bank select + automatic logo + fallback
- [x] Card details page: limit utilisation, statements, payments, documents
- [x] Statement upload (PDF ≤ 10 MB) to Supabase Storage + eye-icon preview modal
- [x] Record payment (bank transfer / market with 1–5% fee) → outstanding auto-update, statement status

## Phase 4 — Loans & EMI
- [x] Backend (queries + actions + schedule generation) done; UI done
- [x] Loans CRUD (bank / personal), installment schedule generation
- [x] Mark installment paid → remaining balance, auto-close when finished

## Phase 5 — Committee
- [x] Backend (queries + actions + period generation) done; UI done
- [x] Committee CRUD (default contribution PKR 30,000, editable)
- [x] Monthly payment rows, mark paid, totals paid / remaining

## Phase 6 — Savings
- [x] Backend (queries + actions) done; UI done
- [x] Goals CRUD, contributions (deposit / withdrawal), progress bars

## Phase 7 — Dashboard
- [x] KPI tiles: income, expenses, remaining, card outstanding, savings
- [x] Upcoming card due dates, loan installments, rent & recurring
- [x] Paid / unpaid / overdue summary
- [x] Expense breakdown donut + daily trend chart
- [x] Month / year filter with history

## Phase 8 — Reminders & Settings
- [x] Settings page: profile, reminder days, email toggle, Telegram chat id
- [x] Cron route `/api/cron/reminders` + `vercel.json`
- [x] Email (Resend) and Telegram senders, in-app reminders panel

## Phase 9 — QA & Review
- [x] Test harness: vitest + embedded PostgreSQL, 38 unit/integration tests covering bills, cards, loans, committees, savings, dashboard, user isolation (all passing)
- [x] Offline dev mode: `scripts/local-db.ts --seed` + `LOCAL_DEV_USER_ID` bypass (non-production only)
- [x] UI QA at 380 / 390 / 768 / 1024 / 1440 (light + dark) — `docs/QA-UI.md`: Critical #1 and Majors #2–#9 fixed (see bugs #25–#32); spec-fidelity minors #10–#28 partly fixed (#13, #15, #23, #24), rest deferred as v1 trade-offs
- [x] Functional QA of all calculations and flows — `docs/QA-FUNCTIONAL.md`: 112 pass, 3 fail, 6 not testable locally (Supabase Storage); failures fixed (see bugs #18–#24)
- [x] Code review (quality, security) — `docs/CODE-REVIEW.md`; Critical #1, Major #2–#4 and Minors #5–#7, #9–#11, #13–#17, #21, #23–#28, #30–#35 fixed; #8 (editable outstanding balance on card edit), #12, #18–#20, #22, #29 and nits accepted/deferred
- [x] Lead QA gate — `docs/QA-RELEASE-GATE.md`: **APPROVED WITH CONDITIONS** (no Critical/Major open; PDF upload, email, Telegram and cron need the owner's first live deployment to verify)

## Post-release improvements (owner requests)
- [x] Reminders bell: "Clear all" + per-item dismiss, per-day localStorage persistence (hides the notification only; underlying unpaid record is untouched)
- [x] Settings → Appearance: System / Light / Dark theme toggle, persisted per device, applied via a blocking pre-paint script (no flash); `data-theme` attribute replaces the OS-only `prefers-color-scheme` media query in `globals.css`
- [x] Removed Telegram as a reminder channel (owner request): `sendTelegram`/`digestTelegram`, the `TELEGRAM_BOT_TOKEN` env var, the `telegramChatId` profile setting and its Settings-page field are all gone; the cron digest and reminders panel are email + in-app only now
- [x] Local dev bypass: `/login` is now reachable while `LOCAL_DEV_USER_ID` is set (only `/` still auto-redirects to `/dashboard`), so the real sign-in/sign-up screen can be previewed offline
- [x] Login page decorative glow was nearly invisible in light mode (translucent colour blobs over a near-white background); boosted light-mode opacity with `dark:` overrides so dark mode keeps its original, already-tuned values
- [x] Switched the app font from Geist to Inter (`src/app/layout.tsx`); same `--font-sans` variable, so no other token or component changed
- [x] Login/auth UI: leading icons on every field (name/email via `IconInput`, lock via `PasswordInput`), a show/hide eye toggle on every password field, entrance animation + decorative glow background on `/login`, tab-switch and alert fade-in
- [x] Login validation: "Forgot password?" two-step flow (email → 6-digit OTP via `supabase.auth.verifyOtp(..., type: "recovery")` → new password via `updateUser`); sign-up now detects an already-registered email (`identities.length === 0` signal) and shows a clear error instead of a misleading "check your inbox". ~~**Owner action required**: add `{{ .Token }}` to the Supabase "Reset Password" email template~~ — superseded, see bug #38: this OTP flow was reverted to link-based and needs no template edit.
- [x] Loans (2026-11-29): bank/store picker with logos (installment stores bundled in `public/banks`), borrower name, plan length years+months with EMI suggestion, remaining balance / months remaining, "Settle early"; **Personal loan** reduced to friend name + loan amount + date taken with ad-hoc "Record payment" rows (US5.6); **Advance amount** + read-only Total cost on Other installment (US5.7, new `loans.advance_amount`); a typed lender name that matches a listed bank/store attaches its logo automatically
- [x] Settings → **User activity** page (US9.5): every Server Action outcome and sign-in/out logged to `activity_logs` via `run()`/`guard()` + `after()`, friendly labels, Success/Error badges, Errors-only filter, 7-day counts, 90-day retention; Next.js dev badge disabled (`devIndicators: false`) because it covered the user menu
- [x] Copyright/credits footer (`AppCredits`, values in `src/lib/app-info.ts`): © MK Technologies · Software developer Mohsin Khalid · queries email (mailto). Shown on the login page, under the sidebar user menu (© icon with tooltip when the sidebar is the icon rail / collapsed) and as a page footer on phones where the sidebar is hidden
- [x] Settings → **Upcoming payments & alerts** (US9.6): all payables due within 30 days / overdue in one table, per-payment email alert (days before + daily while overdue) stored in `payment_alerts`; cron sends staged emails (`processPaymentAlerts`), idempotent per day, retried while Resend is unconfigured
- [x] Settings page rebalanced: Profile + Appearance beside Reminders (Save button in the Reminders card footer, columns end level), two equal link cards (Upcoming payments & alerts, User activity), Categories full width in two columns; the About card was removed (owner request)
- [x] Brand logo (`public/brand/`: blue + dark SVG/PNG, wordmark) used for the app favicon/icon/apple-icon (`src/app/favicon.ico`, `icon.png`, `apple-icon.png`) and the login page mark
- [x] Global page loader (`NavigationProgress` in the app shell): brand-coloured top bar + dimmed "Loading…" overlay on the content area while the next page/tab/month's data loads; starts on any internal link click, back/forward, or `useProgressRouter()` push/replace (month picker, filter toggles, after-delete redirects); ends when the URL changes; overlay only after 250 ms, safety stop at 8 s
- [x] Motion polish: login backdrop of slowly drifting finance icons (`LoginBackdrop`, `float` keyframes, frozen under reduced motion), login card animates its height when switching Sign in / Create account / Forgot password (`AnimatedHeight`), sidebar collapse fades and shrinks the nav labels instead of popping
- [x] Deployed 2026-11-29: `drizzle/0001_tough_rattler.sql` applied to production (credit-card and loan columns, `advance_amount`, `activity_logs`, `payment_alerts`) and the owner's Food sub-categories inserted before the push

- [x] Production QA (2026-11-29, QA account, all tabs): expense, income, bill + mark paid, card + statement + market-agent payment, bank loan + installment + early settlement, friend loan + payment, committee + contribution, savings goal + deposit, profile/theme/reminder settings, per-payment alert, activity log, cron. One defect found and fixed: the reminders bell cached its first fetch for the whole session, so an item paid afterwards still showed as overdue until reload (now refetches on every open)

## Phase 10 — Release prep
- [x] README with setup, env vars, free-tier limits, Vercel steps, offline mode
- [x] `git init` done (branch `main`, no commits — the owner makes the first commit)

## Bugs & Fixes
| 44 | Owner report (production, own Chrome) | With the pool fixed, every dialog's Add still did nothing in the owner's Chrome — no request, no toast, no validation — while the same build worked in the QA session's Chromium. The owner's screenshot also showed the dialog footer (Cancel/Add) as a detached strip below the dialog | Cause 1: `SubmitButton` flipped itself to `disabled` synchronously inside its click handler (double-click guard); some Chrome builds then cancel the click's default action — the form submission — so nothing was ever sent. The guard is now a ref with a 400 ms timer and `disabled` only follows `pending`. Cause 2: shadcn's `DialogFooter` uses `-mx-4 -mb-4` to escape the default `p-4` content padding, but `ResponsiveDialog` sets `p-0`, so the footer hung outside the box; margins neutralised. Verified locally (income added, footer measured inside the content box) |
| 43 | Owner report (production) | After #42 the owner still could not add anything on production and, in an incognito window, `/dashboard` showed Vercel's "This page couldn't load". Function logs: every query failed with `(EMAXCONN) max client connections reached, limit: 200` — the Supavisor transaction pooler's per-project client limit. Cause: #41 sized the pool for a long-lived dev server (max 15, warm 12, idle 10 min) and that ran on every Vercel instance; a few cold starts plus frozen instances holding their sockets exhausted the 200 slots, so pages 500'd and every Add returned "Something went wrong" | Fixed: on Vercel the pool is `max 4`, `idleTimeoutMillis 20s`, warm-up 2 (dev keeps 15 / 10 min / 10); `guard`/`run` now log rejected action results (operation + message + field names, never values) so a production "won't save" can be diagnosed from logs. Verified on production with a throwaway QA account through a local proxy (deleted afterwards): dashboard renders, expense / income / bill / loan all save and appear in their lists; `/api/health` DB ping 2–3ms warm. Lesson recorded in `src/lib/db/index.ts`: serverless pools must be small and short-lived |
| 42 | Owner report | "Expense / income / bills don't save" + "buttons are disabled" + dialog layout looks disturbed + blue halo on focused inputs. Root cause of the first two: after #38 removed the default sub-categories, the Expenses tabs (options = children of the tab's group), Income (no income categories at all) and Bills (only `BILL_CATEGORY_SLUGS` children) had zero category options, so their Add buttons were rendered `disabled` — nothing could be added. Layout: `FormItem` is a CSS grid; inside a two-column row the shorter column's rows were stretched (`align-content: stretch`), pushing its label down; `MoneyInput` positioned the "Rs" prefix absolutely over a separate input, so any height change (touch targets) put the prefix off the baseline. Focus: `globals.css` applied a 2px offset ring to every focused input on top of the component ring | Fixed: a group with no sub-categories is itself selectable (Expenses tab falls back to the parent; `listTransactions(parentSlug)` also matches entries filed on the group; Bills accept Rent / Internet & Mobile directly, `listBillCategories` lists every child plus childless groups, `groupName` falls back to the category); restored the owner's `Salary` / `Other Income` system categories (Income cannot work without an income category); Add buttons are never disabled — with truly no categories the dialog explains and links to Settings → Categories; `FormItem` gets `content-start`; `MoneyInput` is one bordered flex box (prefix + input); inputs/selects/textareas signal focus with their border only (buttons/links keep the keyboard ring). Verified in the browser on the local DB: loan, expense, income, bill all save with toasts; an empty group ("Fuel") accepts and lists an entry; tests 47/47 |
| 41 | Owner request (follow-up to #40) | Dashboard still felt slow after the driver swap. Measured on a throwaway copy of the project (dev server with the local auth bypass as the owner, real DB): `/dashboard` 6.7s on the first visit after a restart (4.5s Turbopack cold compile + 2.1s opening 10 pooler connections), 0.64–0.76s warm, 1.4s again after 2 idle minutes; the browser also downloads ~7.6 MB of unminified dev JS (recharts alone 447 KB in prod). A 6-lens multi-agent audit (server waterfall, auth/middleware, client bundle, dev-mode/compile, streaming, DB/infra) with adversarial verification found: `npm run dev:clean` (`rm -rf .next`) wiped Turbopack's persistent dev cache on every start; the pool was always cold at login (nothing on /login touches the DB) and went cold after 2 min; the (app) layout ran profile → 4 reminder counts serially; the page ran `ensureCommitteePeriods` serially before a 22-statement, 3-deep fan-out squeezed through 10 connections; recharts loaded eagerly; each server bundle fetched the JWKS on first use / every 10 min; Vercel's default `iad1` region would add ~230ms per query to the Singapore DB | Fixed: `src/instrumentation.ts` + `/login` page + `signIn` pre-warm the pool (`warmPool()`), pool `max` 15, idle 10 min, `keepAlive`, `query_timeout` 15s, `error` listener; `getShellData()` (profile + bell counts, reminderDays read in SQL) replaces two layout hops; `getDashboardData` is now 10 single-depth statements in one wave via per-table "window" queries (`listBillsWindow`/`listStatementsWindow`/`listInstallmentsWindow`/`listCommitteePaymentsWindow`), single-statement `getCommitteesSummary`/`getSavingsSummary`, totals derived from the daily rows, bills join the parent category instead of a second query, statements join the card instead of a second query; `ensureCommitteePeriods` runs concurrently (only the committee query waits on it); charts lazy-load through `ChartsRow` (`next/dynamic`, ssr:false); `SUPABASE_JWKS` env hands the public keys to `getClaims()` (offline verification); `vercel.json` pins `regions: ["sin1"]`; sign-in button shows "Signing in…" / "Opening your dashboard…"; `clean`/`dev:clean` now wipe only `.next/dev`. Measured after: `/dashboard` 0.68s first visit after restart (compile replayed from cache), **0.33–0.37s warm** (app code ~330ms incl. dev SSR), other routes 0.26–0.39s. Tests 47/47 (new `getShellData` assertion), tsc/eslint/build clean. Not done (optional): self-host Inter via `next/font/local` (dev-only, after a cache wipe), server-side `redirect()` inside `signIn` (~1 browser round trip in prod), TLS to the pooler (security, not speed) |
| 40 | Owner request (follow-up to #39) | Login → dashboard was *still* slow, sometimes minutes. Reproduced outside Next with the real query functions: a trivial `count(*)` on an empty table died with `canceling statement due to statement timeout` (the `postgres` role has `statement_timeout = 2min`), and `pg_stat_activity` showed the owner's dev-server dashboard query sitting `active` / `ClientRead` for 3½ minutes — a backend stuck mid-protocol behind the Supavisor **transaction** pooler (6543). Cause: `postgres-js` in the `prepare: false` mode that pooler requires sends Parse+Describe, waits, then Bind+Execute — two round trips per parameterized query (~200ms vs ~100ms for `select 1`), and that split occasionally wedges a pooled backend until the timeout. Same stall explains the earlier 2.7-minute `/dashboard` in the dev log | Fixed: swapped the driver to `pg` (node-postgres) via `drizzle-orm/node-postgres` (`src/lib/db/index.ts`); one round trip per query, no hangs. Measured through the pooler from the owner's machine: profile/reminders/committee ~100ms each (were ~200ms), `getDashboardData` ~310–410ms (was ~610ms+), all layout+page work in parallel ~420ms. `postgres` kept as a devDependency (tests' embedded-Postgres bootstrap only). Verified: tsc, eslint, vitest 47/47, `next build`. Dev server must be restarted after pulling this (the pool is cached on `globalThis` across HMR) |
| 39 | Owner request | Sign-in felt very slow. Measured from the owner's machine: ~100ms per Postgres round trip and ~150–300ms per Supabase Auth API call (project is in ap-southeast-1). One login was paying for: an Auth-server `getUser()` in the middleware **and** another in the RSC render on every request; `router.replace` + `router.refresh()` after sign-in fetching the dashboard twice; a 3-connection pool serialising the dashboard's ~20 parallel queries into batches of three; idle connections dropped after 20s so the next navigation paid a ~0.5s TLS reconnect; and a redundant `ensureProfile` existence lookup before `getProfile` on every navigation | Fixed: middleware and `getUser()` now use `supabase.auth.getClaims()` (the project uses ES256 signing keys, so the JWT is verified locally against the globally cached JWKS — zero Auth round trips per request; auth-js falls back to `getUser()` on its own for HS256 projects); dropped the redundant `router.refresh()` after sign-in / sign-up / reset-password; pool `max` 3→10, `idle_timeout` 20s→120s; layout reads the profile first and only calls `ensureProfile` when it is missing. Unauthenticated middleware redirect measured at ~6ms. Note for the owner: `next dev` still compiles each route on first visit — judge real speed with `npm run build && npm start` |
| 38 | Owner request | #37's OTP screens turned out to need Custom SMTP just to edit the Supabase email templates (`{{ .Token }}` is locked behind it on the default/free email sender) — confirmed live via the dashboard's "Set up custom SMTP to edit the source" tooltip. Resend's free tier only delivers to the account owner's own address until a domain is verified, and a `*.vercel.app` domain can't be used for that verification, so Custom SMTP wasn't a free-tier fit for this app. **Owner decision ("Option A"): drop OTP, keep link-based confirmation/reset** | Reverted: removed `confirmSignUp`/`resendSignUpCode`/OTP `confirmPasswordReset`/`resendPasswordResetCode` and their schemas/screens (`SignUpConfirmForm`, `ForgotPasswordConfirmForm`, `ConfirmFooter`). Sign-up confirmation already worked via `/auth/callback` (unchanged). Built the previously-missing piece: `/reset-password` page + `ResetPasswordForm` (listens for Supabase's `PASSWORD_RECOVERY` auth event, then `updateUser({password})`), and added it to the middleware's public paths so the emailed link can actually reach it while signed out. Zero Resend/Custom-SMTP/domain requirement either way. Verified: `tsc --noEmit`, `eslint`, `vitest` (47/47), `next build` all clean |
| 37 | Owner request | Sign-up confirmation used a magic link; wanted an 8-digit OTP screen (same UI pattern for both sign-up and forgot-password) | Added: `confirmSignUp`/`resendSignUpCode` actions (`verifyOtp(type:"signup")`), new `SignUpConfirmForm` screen, OTP length raised to 8 digits everywhere, resend made inline on both confirm screens. **Needs two manual Supabase dashboard changes to actually work** — see README: (1) add `{{ .Token }}` to the "Confirm signup" and "Reset Password" email templates, (2) set "Email OTP Length" to 8. **Reverted by #38.** |
| 36 | Real first sign-up | `ensureProfile`/`seedUserData` did ~22 sequential awaited inserts (one per category) inside one transaction. Fast against the local embedded Postgres, but against a real Supabase connection the round-trip latency added up and the first-ever real sign-up (Mohsin Khalid, 2026-11-29) hit "An unexpected response was received from the server" on `/dashboard`, leaving `profiles`/`categories` empty (rolled back). | Fixed: batched into one multi-row parent insert + one multi-row child insert (≤4 round trips total, down from ~22). Manually recovered the affected account (profile + 30 categories inserted directly); verified against both pooler modes and the full test suite (47/47) |
| # | Reported by | Issue | Status |
|---|---|---|---|
| 1 | Smoke test | Dashboard 500: `listInstallmentsForPeriod` used day 31 as month end (invalid for 30-day months) | Fixed (uses `monthRange`) |
| 2 | Smoke test | Next 16 Cache Components rejected `new Date()` during prerender | Fixed (`cacheComponents: false`; app is fully dynamic) |
| 3 | Smoke test | Inline theme `<script>` triggered a React warning | Fixed (dark mode via `prefers-color-scheme` CSS only) |
| 4 | Loans agent | First installment did not roll to next month when the day had already passed (US5.1 AC3) | Fixed in `buildSchedule` + preview |
| 5 | Bills agent | No server rule for billing date ≤ due date | Fixed (`billInputSchema.refine`) |
| 6 | Tests | zod 4 unions with `undefined` made optional fields required when omitted | Fixed (`.optional()`) |
| 8 | Credit-cards agent | `utilisationPct` was capped at 100 (US4.2 AC2 wants the real value) | Fixed (uncapped; bars clamp visually) |
| 9 | Smoke test | `/income` 500: server page called a helper exported from a client module | Fixed (`src/lib/category-options.ts`) |
| 10 | Build | `next build` failed without `DATABASE_URL` (db module threw at import) | Fixed (lazy connection) |
| 11 | Code review | `ensureCommitteePeriods` was a public Server Action without auth (cross-user insert) | Fixed (moved to `src/lib/committees/periods.ts`, server-only) |
| 12 | Code review | `buildSchedule` exported as a Server Action (unbounded row allocation) | Fixed (pure helper `src/lib/loans/schedule.ts`, max 600) |
| 13 | Code review | Open redirect via `?next=//host` after login | Fixed (`safeRedirectPath`) |
| 14 | Code review | `updateLoan` renumbered from paid count, colliding after out-of-order payments | Fixed (from max paid number) + test |
| 15 | Code review | Zero-due statement flipped to unpaid on edit; editing an old statement overwrote the current balance; lock-order deadlock risk | Fixed + tests |
| 16 | Code review | `deleteCategory` gave a generic error for bill/child FKs | Fixed (specific messages) + test |
| 17 | Code review | Missing security headers, dialog forms reset on every re-render, N+1 page queries, inline money formatting | Fixed |
| 18 | Functional QA (Major) | "Other income" accepted without a description (US1.1 AC2) | Fixed (server rule + form hint) |
| 19 | Functional QA | Food tab had no per-day grouping / daily subtotal (US2.1 AC2) | Fixed (`groupByDate` list) |
| 20 | Functional QA | Three synchronous submit clicks created three rows | Fixed (`SubmitButton` re-entry lock) |
| 21 | Functional QA | Payment-created expenses were not visible in any Expenses tab (CC4 AC3) | Fixed (read-only Payments tab with source links) |
| 22 | Functional QA | Market fee % not editable per payment (US4.6 AC2) | Fixed (optional override 1–5%) |
| 23 | Functional QA | Inactive card's overdue statement still counted on the dashboard | Fixed (inactive cards excluded from due lists) |
| 24 | Functional QA | Committee Mark paid had no amount field (US6.2 AC3) | Fixed |
| — | Functional QA (decisions) | Month-end bills copy to the next month-end (30 Nov → 31 Dec); loan terms stay editable after a paid installment (unpaid tail regenerates); reminder days accept 0–30; streamed 404 pages respond 200 | Accepted as designed; documented |
| 25 | UI QA (Critical) | 768–1023 px: 240 px sidebar squeezed the content; page title collapsed and header actions overflowed | Fixed (64 px icon rail at `md`, full sidebar at `lg`; header wraps) |
| 26 | UI QA | Dashboard KPI values clipped at 1024 px | Fixed (3 columns at `md`, 5 at `xl`) |
| 27 | UI QA | Donut legend overflowed its card at 1024 px | Fixed (charts stack below `xl`; legend `min-w-0`) |
| 28 | UI QA | Focus ring translucent (≈1.9:1) on buttons/inputs/selects/tabs | Fixed (opaque 2 px ring + offset in the shadcn primitives) |
| 29 | UI QA | Charts had no accessible name / table alternative | Fixed (`role=img` + aria-label, "View as table") |
| 30 | UI QA | Bank logo stayed a broken image when the first source failed before hydration | Fixed (ref check on mount advances the fallback chain) |
| 31 | UI QA | Touch targets under 44 px on coarse pointers (icon buttons, options, small links) | Fixed (coarse-pointer min sizes; `.touch-link` for small links) |
| 32 | UI QA | Card/loan tiles "not links" | Not a defect: tiles use a stretched link (`after:absolute inset-0`); the measured 20 px box is the text node only |
| 33 | UI regression (Major) | Mobile page header grew to 224 px (basis applied in column layout) | Fixed (`md:basis-56`) |
| 34 | UI regression (Major) | KPI values clipped at 1280 px with 5 columns | Fixed (5 columns only from 1536 px) |
| 35 | UI regression | Focus ring 3 px on primitives; status card amounts truncated at 1024; tab/link-button touch sizes; bank-logo 404 probes | Fixed (ring-2 everywhere; wrapping status items; coarse-pointer rule covers `data-slot=button`; local logos only when `NEXT_PUBLIC_LOCAL_BANK_LOGOS` lists them) |
| 7 | Tests | Copying a month-end bill (30 Nov) landed on 30 Dec instead of 31 Dec | Fixed (`dayOfMonthOrEnd`) |
