# Expense Management System — working notes for AI agents

Personal finance app (PKR, Pakistan). Next.js 16 App Router + TypeScript + Tailwind v4 + shadcn/ui (Radix, "nova" preset) + Drizzle ORM on Supabase Postgres, Supabase Auth + Storage, Recharts, react-hook-form + zod 4, vaul bottom sheets.

## Commands
- `npm run typecheck` · `npm run lint` · `npm run build` · `npm run dev`
- `npm run dev` keeps Turbopack's persistent cache (`.next/dev/cache`) across restarts; `npm run dev:clean` / `npm run clean` wipe it and cost a full cold compile (≈4.5s for /dashboard) — use them only after config or dependency changes. Judge real speed with `npm run build && npm start`, never with `next dev`.
- `npm run db:generate` (after schema changes) · `npm run db:migrate` (needs DIRECT_URL)
- `npm test` (vitest; integration tests use an embedded Postgres)

## Read before building
- `docs/ARCHITECTURE.md` (§7 amendments override earlier sections) — data model, conventions, module contracts
- `docs/REQUIREMENTS.md` — stories + acceptance criteria (F0–F10)
- `docs/DESIGN.md` — tokens, components, per-screen specs, responsive rules
- `docs/TODO.md` — status; keep it updated

## Conventions (non-negotiable)
- Pages are Server Components: `requireUser()` → `await searchParams` → `parsePeriod()` → query functions from `src/lib/queries/*` → pass DTOs to small `"use client"` components.
- Writes only through Server Actions in `src/lib/actions/*` returning `ActionResult`; forms use `useForm<Input, unknown, Values>` + `zodResolver(schema)` with schemas from `src/lib/validations/*`; show `result.error` with `toast.error`, push `fieldErrors` with `applyFieldErrors()` from `@/lib/forms`.
- Money: `<Money>` for display, `<MoneyInput>` / `<NumberInput>` for input (form value is a number; NaN when empty). Never format inline.
- Dates: `YYYY-MM-DD` strings, native `<input type="date">`, `todayISO()` for today (Asia/Karachi), `formatDate()` for display.
- Status: `deriveStatus()` / `StatusBadge`. Overdue is derived, never stored.
- Dialogs: `ResponsiveDialog` (modal ≥768px, bottom sheet below). Lists: `ResponsiveTable` + `RowCard` for the mobile card. Destructive: `ConfirmDialog` with real counts.
- Colours only via semantic tokens (`bg-card`, `text-muted-foreground`, `text-brand`, `bg-status-paid-bg`, `text-money-negative`, `var(--chart-1)`…). Never raw palette classes (`bg-red-500`) or hex in JSX.
- Mobile first from 380px; no horizontal page scroll; 44px touch targets come from global CSS.
- Helpers that pages call with a `userId` (e.g. `ensureCommitteePeriods`, `buildSchedule`) live under `src/lib/<module>/`, never in a `"use server"` file — every export of an actions file is a public endpoint and must start with `requireUserId()`.
- Never put personal data (card digits, emails, amounts, storage paths) in URLs or logs. Synthetic data only in tests/fixtures.
