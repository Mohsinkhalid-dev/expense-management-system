# Design Specification — Expense Management System

_Last updated: 2026-11-28 · Owner: UI/UX Designer · Status: v1 for build_

This document is the single visual and interaction contract for the app. It is written to be
built exactly as specified with the fixed stack: **Next.js App Router · Tailwind CSS v4 ·
shadcn/ui (Radix) · lucide-react · Recharts · vaul**. Every value is a number, a token or a
component name. Where a shadcn default is kept, it is named so the developer does not restyle it.

How to read it: §1–§2 are the design decision and the foundations (tokens, type, spacing, motion,
accessibility). §3 is the app shell. §4 is the shared component library. §5 is one section per
screen. §6–§9 are the cross-cutting tables (states, responsive, motion, accessibility) and
handoff notes. All sample content is synthetic.

---

## 1. Design decision

**What:** a calm, dense, number-first finance dashboard in the Linear / Mercury register —
near-monochrome chrome, one accent colour, colour reserved for *meaning* (status, charts, money
sign). Mobile-first from 380px; the desktop is the same system with more columns, not a second
design.

**Why this approach:**

1. The user looks at this app daily for a few seconds at a time ("what's due, what's left"). The
   hierarchy is therefore: **money figures → due/overdue state → everything else**. Numbers are the
   biggest text on every screen; chrome is quiet so they win.
2. One breakpoint for behaviour (**768px**) keeps `ResponsiveDialog`, `ResponsiveTable`, nav and
   header all switching together. Developers and QA test two modes, not five.
3. shadcn/ui defaults are kept wherever they already fit (button, input, table, tabs, dialog).
   Only the token values, the money/status components and the layout rules are custom. Nothing
   here needs a component shadcn does not ship.
4. Colour is computed, not picked: the chart palette, badge colours and money colours were run
   through a contrast / colour-vision validator against the actual surfaces (§2.2).

**Design principles (apply to every decision below):**

- Figures first: every amount uses tabular numerals at ≥ the surrounding text size.
- Status is never colour-alone: badge = icon + label + colour.
- No decorative motion; everything that moves is ≤ 300ms except the mobile sheet (vaul default).
- No horizontal page scroll at any width. Wide content scrolls inside its own container.
- Touch targets ≥ 44px on coarse pointers; 36px is acceptable for fine pointers only.

---

## 2. Foundations

### 2.1 Typography

| Role | Value |
|---|---|
| Family | **Inter** via `next/font/google` (`import { Inter } from 'next/font/google'`), variable `--font-sans`, applied on `<html>` as `font-sans`. Fallback stack: `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. (Switched from Geist 2026-11-29 by owner request; identical sizing rules, so no other token changed.) |
| Why Inter | Free, supports tabular figures (`tnum`), widely used and highly legible at small sizes, suits dense numeric tables. |
| Numerals | `font-variant-numeric: tabular-nums` (Tailwind `tabular-nums`) on **every** money value, date column, axis tick and table numeric cell. Proportional figures everywhere else. |
| Mono | Not used. |

Type scale (Tailwind v4 defaults — do not add custom sizes):

| Token | Size / line-height | Weight | Used for |
|---|---|---|---|
| `text-2xl` | 24px / 32px | 600 | Desktop page title; KPI value on desktop |
| `text-xl` | 20px / 28px | 600 | Mobile page title; KPI value on mobile; card-detail outstanding |
| `text-lg` | 18px / 28px | 600 | Dialog titles; donut centre total; login title |
| `text-base` | 16px / 24px | 500–600 | Empty-state titles; mobile form inputs (prevents iOS zoom) |
| `text-sm` | 14px / 20px | 400–500 | Body, table cells, inputs on desktop, nav labels, buttons |
| `text-xs` | 12px / 16px | 400–500 | Captions, helper text, badges, table headers, axis ticks |
| `text-[11px]` | 11px / 12px | 500 | Bottom-nav labels only |

Rules: body text is `text-sm text-foreground`. Secondary text is `text-sm text-muted-foreground`.
Headings are sentence case, never uppercase. Letter-spacing is default everywhere except
`tracking-tight` on `text-2xl` titles and KPI values. Line clamp with `truncate` for single-line
titles; `line-clamp-2` for descriptions in cards.

### 2.2 Colour tokens

Set in `src/app/globals.css` under `:root` (light) and `.dark` (dark, driven by `next-themes`
with `attribute="class"`, `defaultTheme="system"`). Values are hex for readability; converting to
oklch is fine as long as the rendered colour is identical. Semantic Tailwind utilities
(`bg-card`, `text-muted-foreground`, …) are the only way colours are referenced in components —
**never a raw hex or a Tailwind palette class like `bg-zinc-100` in JSX**.

#### Core shadcn tokens

| Token | Light | Dark | Notes |
|---|---|---|---|
| `--background` | `#fafafa` | `#09090b` | Page plane |
| `--foreground` | `#09090b` | `#fafafa` | 19.1:1 / 19.1:1 on background |
| `--card` | `#ffffff` | `#18181b` | Cards, tables, nav bars, chart surface |
| `--card-foreground` | `#09090b` | `#fafafa` | |
| `--popover` | `#ffffff` | `#18181b` | |
| `--popover-foreground` | `#09090b` | `#fafafa` | |
| `--primary` | `#18181b` | `#fafafa` | Primary buttons, selected month |
| `--primary-foreground` | `#fafafa` | `#18181b` | 17.7:1 / 17.0:1 |
| `--secondary` | `#f4f4f5` | `#27272a` | Secondary buttons, neutral badges |
| `--secondary-foreground` | `#18181b` | `#fafafa` | |
| `--muted` | `#f4f4f5` | `#27272a` | Table header, skeletons, progress tracks, breakdown panel |
| `--muted-foreground` | `#52525b` | `#a1a1aa` | 7.7:1 on white, 7.0:1 on muted / 6.9:1 on card, 5.8:1 on muted. (Deliberately darker than the shadcn default `#71717a`, which fails 4.5:1 on the muted table header.) |
| `--accent` | `#f4f4f5` | `#27272a` | Hover backgrounds (menu items, rows) |
| `--accent-foreground` | `#18181b` | `#fafafa` | |
| `--destructive` | `#b91c1c` | `#dc2626` | White text: 6.5:1 / 4.6:1 |
| `--destructive-foreground` | `#ffffff` | `#fafafa` | |
| `--border` | `#e4e4e7` | `rgba(255,255,255,0.10)` | Hairlines |
| `--input` | `#d4d4d8` | `rgba(255,255,255,0.15)` | Input borders (slightly stronger than `--border`) |
| `--ring` | `#2a78d6` | `#3987e5` | Focus ring and brand accent. 4.4:1 / 4.9:1 vs its surfaces (≥ 3:1 required for a focus indicator) |
| `--radius` | `0.625rem` (10px) | same | shadcn default; derived `rounded-sm/md/lg/xl` = 6 / 8 / 10 / 14px |

#### Accent, link and money tokens (custom — add to `@theme inline` so utilities exist)

| Token | Light | Dark | Utility | Used for |
|---|---|---|---|---|
| `--accent-brand` | `#2a78d6` | `#3987e5` | `text-brand` / `bg-brand` | Active nav icon, selected chips, utilisation bar ≤ 69%, chart slot 1 |
| `--link` | `#1c5cab` | `#60a5fa` | `text-link` | Text links (6.6:1 / 7.0:1). The lighter `#2a78d6` is **not** used for body-size text in light mode (4.4:1). |
| `--money-negative` | `#b91c1c` | `#f87171` | `text-money-negative` | Negative amounts, overdue amounts, "Remaining" when < 0 (6.5:1 / 6.4:1) |
| `--money-positive` | `#15803d` | `#4ade80` | `text-money-positive` | Positive deltas only (5.0:1 / 10.2:1). Never for whole columns of income. |
| `--warning` | `#b45309` | `#f59e0b` | `text-warning` / `bg-warning` | Utilisation 70–89%, "due soon" hints, overpayment hint (5.0:1 text on white; 4.6:1 bar on track) |

#### Status tokens (badges, summary bars, dots)

| Token | Light | Dark | Measured contrast (fg on bg) |
|---|---|---|---|
| `--status-paid-bg` / `-fg` / `-dot` | `#dcfce7` / `#166534` / `#16a34a` | `#052e16` / `#4ade80` / `#22c55e` | 6.5:1 light · 8.6:1 dark |
| `--status-unpaid-bg` / `-fg` / `-dot` | `#fef3c7` / `#92400e` / `#d97706` | `#451a03` / `#fcd34d` / `#f59e0b` | 6.4:1 light · 10.4:1 dark |
| `--status-overdue-bg` / `-fg` / `-dot` | `#fee2e2` / `#991b1b` / `#dc2626` | `#450a0a` / `#fca5a5` / `#ef4444` | 6.8:1 light · 8.5:1 dark |
| `--status-neutral-bg` / `-fg` | `#f4f4f5` / `#3f3f46` | `#27272a` / `#d4d4d8` | Active / Inactive / Closed / method badges |

Progress-bar fills on their track (`--muted`), all ≥ 3:1 (WCAG 1.4.11): paid/green `#15803d`
light · `#22c55e` dark; unpaid/warning `#b45309` · `#f59e0b`; overdue/red `#b91c1c` · `#ef4444`;
brand `#2a78d6` (4.0:1) · `#3987e5` (4.1:1).

#### Chart tokens (validated categorical palette — fixed order, never cycled)

Validated with the data-viz palette validator against the real chart surface (`--card`:
`#ffffff` light, `#18181b` dark): lightness band PASS, chroma PASS, colour-vision separation PASS
(worst adjacent ΔE 9.1 light / 8.4 dark), normal-vision floor PASS (19.6 / 19.3). In light mode
slots 3, 4, 5 are below 3:1 on white by design; the relief channel is the always-visible legend with
amounts plus the 2px slice gap (§4.11). **Each slot is permanently bound to one category** — the
colour follows the entity, never its rank in a given month. The ten parent categories need nine
colours plus "Other"; the ninth is not a new hue (eight is the validated limit) but a **texture
variant**: Utilities reuses Rent's orange with a 45° hatch (§4.11), the sanctioned secondary
encoding for a series beyond the eighth.

| Token | Light | Dark | Bound to (donut / category colour) |
|---|---|---|---|
| `--chart-1` | `#2a78d6` | `#3987e5` | Food (also the single-series bar chart colour) |
| `--chart-2` | `#eb6834` | `#d95926` | Rent (solid) **and** Utilities (same colour, 45° hatch pattern — §4.11, §5.3) |
| `--chart-3` | `#1baf7a` | `#199e70` | Travel |
| `--chart-4` | `#eda100` | `#c98500` | Fuel |
| `--chart-5` | `#e87ba4` | `#d55181` | Committee |
| `--chart-6` | `#008300` | `#008300` | Savings |
| `--chart-7` | `#4a3aa7` | `#9085e9` | Loans |
| `--chart-8` | `#e34948` | `#e66767` | Credit cards |
| `--chart-other` | `#a1a1aa` | `#52525b` | "Other" slice and any custom category without a colour |

Chart chrome: gridlines `--border`; axis text `text-xs text-muted-foreground`; tooltip = shadcn
`ChartTooltipContent` (popover tokens); cursor/hover wash `--muted` at 60% opacity.

#### Sidebar tokens

| Token | Light | Dark |
|---|---|---|
| `--sidebar` | `#ffffff` | `#09090b` |
| `--sidebar-foreground` | `#09090b` | `#fafafa` |
| `--sidebar-primary` | `#18181b` | `#fafafa` |
| `--sidebar-primary-foreground` | `#fafafa` | `#18181b` |
| `--sidebar-accent` | `#f4f4f5` | `#27272a` |
| `--sidebar-accent-foreground` | `#09090b` | `#fafafa` |
| `--sidebar-border` | `#e4e4e7` | `rgba(255,255,255,0.10)` |
| `--sidebar-ring` | `#2a78d6` | `#3987e5` |

### 2.3 Spacing, radius, borders, elevation

- Spacing scale is Tailwind's 4px scale. Used steps: 4, 8, 12, 16, 20, 24, 32, 48. Nothing else.
- Page padding: `px-4 py-4` (16px) < 768; `px-6 py-6` (24px) 768–1023; `px-8 py-8` (32px) ≥ 1024.
- Content max width: `max-w-[1200px] mx-auto` on every page (`w-full`). Forms/settings use
  `max-w-[720px]`.
- Section gap (between header, summary, list): `space-y-4` (16px) < 768; `space-y-6` (24px) ≥ 768.
- Grid gap: `gap-3` (12px) < 768; `gap-4` (16px) ≥ 768.
- Card: `rounded-xl` (14px), `border border-border`, `bg-card`, padding `p-4` < 768 / `p-5` (20px)
  ≥ 768. **No shadow at rest.** Hover on clickable cards: `shadow-sm` + `border-[#d4d4d8]`
  (dark: `border-white/20`).
- Buttons `rounded-md` (8px). Inputs `rounded-md`. Badges `rounded-full`. Bank logo tile
  `rounded-lg` (10px). Dialog `rounded-xl`; mobile drawer `rounded-t-2xl` (16px).
- Elevation: only floating surfaces carry shadow — popover/dropdown `shadow-md`, dialog
  `shadow-lg`, FAB `shadow-lg`, drawer none (overlay does the work). Overlay: `bg-black/50`
  light, `bg-black/70` dark.
- Dividers: `border-border` 1px. Never 2px borders except the focus ring.

### 2.4 Iconography

lucide-react only. Sizes: 16px (`size-4`) inside buttons, table cells, badges (12px inside
badges); 20px (`size-5`) in sidebar nav and page-header actions; 24px (`size-6`) in bottom nav and
empty states (40px in the empty-state circle). `strokeWidth` 2 for 12–16px, 1.75 for 20–24px,
1.5 for 40px. Icon-only buttons always have `aria-label` and a `Tooltip` on fine pointers.

Icon map (do not substitute): Dashboard `LayoutDashboard` · Income `Banknote` · Expenses
`Receipt` · Bills `FileText` · Credit Cards `CreditCard` · Loans `Landmark` · Committees `Users`
· Savings `PiggyBank` · Settings `Settings` · More `Ellipsis` · Add `Plus` · Edit `Pencil` ·
Delete `Trash2` · Row menu `EllipsisVertical` · Preview `Eye` · Upload `Upload` · External
`ExternalLink` · Paid `Check` · Unpaid `Clock` · Overdue `AlertCircle` · Due date
`CalendarClock` · Prev/Next `ChevronLeft`/`ChevronRight` · Collapse `PanelLeft` · Back
`ArrowLeft` · Food `Utensils` · Travel `Bus` · Fuel `Fuel` · Other `Tag` · Rent `Home` ·
Internet `Wifi` · Mobile `Smartphone` · Payout `HandCoins` · Theme `SunMoon` · Sign out `LogOut` ·
Reminders `Bell` · Payments tab `ArrowRightLeft` · Archive `Archive` · Documents `Files` · Replace
`RefreshCw` · Source link `ArrowUpRight`.

### 2.5 Layout grid and breakpoints

| Name | Range | Tailwind | What changes |
|---|---|---|---|
| Mobile | 380–767px | default | Bottom nav; drawers; stacked cards; 1–2 column grids; FAB for primary create |
| Tablet | 768–1023px | `md:` | Sidebar as 64px icon rail; dialogs; tables; 2-column grids; header buttons |
| Desktop | 1024–1439px | `lg:` | Sidebar expandable (256px, default open); 3-column tile grids; 5 KPI columns; dashboard 12-col grid |
| Wide | ≥ 1440px | `xl:`/fixed | Content capped at 1200px and centred; nothing else changes |

Twelve-column grid (`grid-cols-12 gap-4`) is used only on the Dashboard and card-detail KPI rows;
everything else is flex/stack or `grid-cols-1 md:grid-cols-2 lg:grid-cols-3`.

### 2.6 Motion

Global: `transition-colors duration-150 ease-out` on every interactive element. Transform/opacity
only for anything larger than a colour change. Under `prefers-reduced-motion: reduce` every
duration below becomes 0ms (Tailwind `motion-reduce:transition-none motion-reduce:animate-none`;
vaul: set `--vaul-transition-duration` to `0s` via a `.motion-reduce` wrapper); content still
appears, it just does not travel.

| Element | Animation | Duration | Easing | Trigger |
|---|---|---|---|---|
| Buttons, rows, nav items | background/colour | 150ms | ease-out | hover / focus / active |
| Dialog (≥768) | overlay fade 0→1; panel fade + scale 0.96→1 | 200ms in / 150ms out | `ease-out` in, `ease-in` out (shadcn default `data-[state]` animations) | open / close |
| Drawer (<768, vaul) | slide-up from bottom; overlay fade | vaul default 500ms | `cubic-bezier(0.32, 0.72, 0, 1)` | open / close / drag-dismiss |
| Popover / dropdown / tooltip | fade + 2px slide from trigger side | 150ms | ease-out | open; tooltip delay 300ms |
| Sidebar expand/collapse | width 256↔64px; labels fade | 200ms | linear (shadcn default) | toggle, `⌘/Ctrl+B` |
| Tabs | none (instant content swap) | — | — | — |
| Progress / utilisation bar | width | 300ms | ease-out | mount, value change |
| Skeleton | `animate-pulse` | 2000ms loop | ease-in-out | while loading |
| Toast (sonner) | slide-in from bottom + fade | sonner default 400ms | — | action result |
| Recharts bar / donut | grow from baseline / sweep | 400ms, first render only (`isAnimationActive` false after data is cached per month) | `ease-out` | mount |
| Chart hover | tooltip fade | 100ms | ease-out | pointer / keyboard focus |
| KPI numbers | **no count-up**, no flicker; value swaps instantly when month changes | — | — | — |
| FAB | scale 1→0.96 | 100ms | ease-out | press |

### 2.7 Accessibility baseline

- Contrast: all text ≥ 4.5:1 (measured values in §2.2); UI boundaries and focus indicators ≥ 3:1.
  Known relaxation: input border `--input` on white is 1.5:1; the field is also identified by its
  label, its white fill on the `#fafafa` page/`#f4f4f5` muted areas, and a 2px focus ring.
- Focus: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring
  focus-visible:ring-offset-2 focus-visible:ring-offset-background` on every interactive element
  (shadcn default is `ring-[3px] ring-ring/50`; **override to the opaque 2px ring** in
  `button.tsx`, `input.tsx` and nav links so the ring measures ≥ 3:1). Cards that are links get
  the same ring on the card.
- Hit targets: `@media (pointer: coarse)` → buttons, inputs, selects, chips, nav items, icon
  buttons and row-menu triggers are `min-h-11 min-w-11` (44px). Fine pointers: 36px minimum.
  Switches, checkboxes and radios are the exception: they are drawn at a fixed small size (a
  32×18 pill, a 16px box), so the min sizes are **not** applied to them — stretching them makes
  blobs. They keep their size and get their target from a centred invisible `::after` overlay
  instead: the primitives' own `after:-inset-*` expansion (12px sideways, 8px vertically) with a
  36px floor on fine pointers, raised to 44px on coarse ones.
- Every input has a visible `<Label htmlFor>`; helper and error text are linked with
  `aria-describedby`; invalid fields set `aria-invalid="true"` (shadcn `FormField` does this).
- Live regions: sonner toasts (`aria-live="polite"`); form error summary uses `role="alert"`.
- Charts: `ChartContainer` gets `role="img"` + `aria-label` summarising the data ("Expenses by
  category, November 2026: Food Rs 18,400 …"); every chart card has a "View as table" ghost button
  that toggles an accessible `<Table>` of the same data under the chart.
- Keyboard: the full app is operable without a pointer; tab order follows reading order; dialogs
  trap focus and return it to the trigger (Radix); `Esc` closes any overlay; `⌘/Ctrl+B` toggles the
  sidebar; `⌘/Ctrl+K` is reserved (not implemented in v1).
- Motion: see §2.6 reduced-motion rule.
- Language: `<html lang="en">`; dates rendered as "25 Nov 2026" (en-PK order), never numeric
  `11/25`.

---

## 3. App shell

### 3.1 Sidebar (≥ 768px)

shadcn `Sidebar` (`SidebarProvider` → `Sidebar collapsible="icon" variant="sidebar"`), with
`--sidebar-width: 16rem` (256px) and `--sidebar-width-icon: 4rem` (64px).

- **768–1023px:** rail only — force collapsed with CSS (`md:max-lg:[--sidebar-width:4rem]` on the
  provider and hide label spans), hide `SidebarTrigger`. Labels appear as `Tooltip` on hover/focus
  (side="right", 300ms delay).
- **≥ 1024px:** expandable; default open; state persisted in the shadcn `sidebar_state` cookie;
  trigger `PanelLeft` icon button (36px) in the sidebar footer; shortcut `⌘/Ctrl+B`.
- Structure (top → bottom), heights in px:
  - Header, 56: 32px app tile (`bg-primary rounded-lg`, `Wallet` icon 18px in primary-foreground)
    + "Expense Manager" `text-sm font-semibold` (hidden when collapsed) + the **Reminders bell**
    (§3.7) at the right end (36px icon button with count badge; in the collapsed rail it sits
    under the app tile).
  - Groups with `SidebarGroupLabel` (`text-xs font-medium text-muted-foreground`, 32px tall;
    hidden when collapsed): **Overview** → Dashboard · **Money** → Income, Expenses, Bills ·
    **Credit & debt** → Credit Cards, Loans, Committees · **Goals** → Savings.
  - Items: `SidebarMenuButton` 36px tall, `px-2 gap-2 rounded-md text-sm`; icon 20px. Inactive:
    `text-sidebar-foreground`, icon `text-muted-foreground`. Hover: `bg-sidebar-accent`. Active
    (`isActive` / `aria-current="page"`): `bg-sidebar-accent font-medium`, icon `text-brand`.
    Nav items carry **no** count badges; the single count lives on the Reminders bell (§3.7).
  - Footer, 56 + 36: user block (`SidebarMenuButton` size="lg": 32px initials avatar
    `bg-muted text-xs font-medium`, display name `text-sm` + email `text-xs text-muted-foreground`
    truncated) opening a `DropdownMenu` (Settings, Theme submenu, Sign out); then the collapse
    trigger row.
- Collapsed rail: 40px icon buttons centred; active = `bg-sidebar-accent` + brand icon; the bell's
  count becomes a 16px pill at the top-right of the bell icon.

### 3.2 Bottom navigation (< 768px)

`<nav aria-label="Primary">` fixed bottom, `bg-card border-t border-border`, height **56px +
`env(safe-area-inset-bottom)`** (`pb-[env(safe-area-inset-bottom)]`), `grid grid-cols-5`.

- Items (fixed order): Dashboard · Expenses · Bills · Cards · More. Each is a `Link`
  (`More` is a button) filling its cell, `flex-col items-center justify-center gap-0.5`, icon 24px
  (stroke 1.75), label `text-[11px] font-medium leading-3`. Inactive: `text-muted-foreground`;
  active: `text-foreground` with icon `text-brand`. Press feedback `active:bg-accent`.
- No count badges on the bar; the Reminders bell with its count lives in the page header (§3.3)
  so it is visible on every page.
- **More** opens a vaul `Drawer` (snap to content): 8px handle (32×4px `bg-muted-foreground/40`),
  title "More" `text-base font-semibold px-4`, list rows 52px (`px-4 gap-3 text-sm`, icon 20px):
  Income, Loans, Committees, Savings, Settings, divider, Theme (segmented System/Light/Dark),
  divider, Sign out (`text-destructive`). The "More" tab is active when any of those routes is
  open.
- Page content gets `pb-[calc(72px+env(safe-area-inset-bottom))]` so the last row and the FAB
  never sit under the bar. Toasts are offset by the same amount.

### 3.3 Page header

Component `PageHeader { title, description?, backHref?, breadcrumbs?, actions?, filter? }`.

- **< 768px:** sticky (`sticky top-0 z-30`), 56px, `bg-background/90 backdrop-blur
  border-b border-border/60`. Left: back `ArrowLeft` icon button (44px) when `backHref`, else
  nothing. Centre-left: title `text-xl font-semibold truncate`. Right: the **Reminders bell**
  (44px, §3.7) and, on detail pages, one `EllipsisVertical` overflow button for secondary actions.
  The `filter` (MonthPicker) renders as a **full-width row directly below the header** (§3.4),
  not inside it. The primary create action is **not** in the header on mobile; it is the FAB
  (§3.5).
  As built, `actions` stack under the title as their own full-width row instead: a lone action
  (the MonthPicker on `/dashboard`) is **centred** (§7, 380px row), and otherwise the last one —
  always the primary "Add …" button — sits at the **right end** of its row, including when it has
  wrapped onto a line of its own.
- **≥ 768px:** not sticky; `flex items-start justify-between gap-4 mb-6`. Left: optional
  `Breadcrumb` (`text-sm`, muted, separator `/`) above title `text-2xl font-semibold
  tracking-tight` and description `text-sm text-muted-foreground mt-1`. Right: `filter` then
  `actions` (secondary `variant="outline"` buttons, then one primary `Button`), all 36px, `gap-2`.
  The bell is in the sidebar header on desktop, not in the page header.

### 3.4 MonthPicker

Used on Dashboard, Income, Expenses, Bills. URL state `?month=YYYY-MM`; default = current month in
`Asia/Karachi`; pages are Server Components re-rendered on change (`router.replace`, scroll
preserved). Not shown on Cards, Loans, Committees, Savings, Settings.

- Anatomy: `[ChevronLeft] [ "Nov 2026" ChevronDown ] [ChevronRight]` as one bordered group
  (`inline-flex rounded-md border border-input bg-card`, dividers between). Height 36px desktop,
  44px mobile; chevron buttons 36/44px wide; label button `px-3 text-sm font-medium tabular-nums`.
- Placement: desktop → page-header `filter` slot. Mobile → a full-width row under the sticky
  header (`h-14 px-4 flex items-center justify-center bg-background`), the group centred and
  `min-w-[220px]`; it scrolls with the page (not sticky).
- Label button opens a `Popover` (≥768, `w-[280px] p-3`) or vaul `Drawer` (<768). Content: year row
  `[<] 2026 [>]` (36/44px), 3×4 month grid of buttons (`h-9` desktop / `h-11` mobile, `text-sm`),
  current month `border border-brand`, selected `bg-primary text-primary-foreground`, hover
  `bg-accent`. Footer: "This month" ghost button (left) — hidden when already current.
- Keyboard: arrows move within the grid (roving tabindex), `Home/End` first/last month, `Enter`
  selects, `Esc` closes. Chevrons are `aria-label="Previous month"/"Next month"`; the label button
  has `aria-haspopup="dialog"` and `aria-expanded`.
- Future months are allowed (bills can be planned ahead). The past is unbounded (CC2 AC4 requires
  at least 24 months); months with no data render empty states, never errors.

### 3.5 Floating action button (< 768px only)

On Income, Expenses, Bills, Credit Cards, Loans, Committees, Savings: `Button size="icon"`
56×56px, `rounded-full bg-primary text-primary-foreground shadow-lg`, `Plus` 24px, fixed
`right-4`, `bottom-[calc(72px+env(safe-area-inset-bottom))]`, `aria-label="Add expense"` (page
specific). Hidden while any drawer is open. On the card-detail page the FAB is "Record payment".

### 3.6 Route-level states

- `loading.tsx` per route renders the page skeleton (§4.14) under a real `PageHeader` so the title
  never flashes.
- `error.tsx` renders a centred card (`max-w-[420px]`): `AlertCircle` 40px muted, "Something
  went wrong" `text-base font-semibold`, the message `text-sm text-muted-foreground`, buttons
  "Try again" (primary, calls `reset()`) + "Go to dashboard" (outline). If the error message
  matches a connection failure, the copy becomes "The database is waking up" / "Free-tier
  projects pause after inactivity. Wait about a minute and try again."
- `not-found.tsx` inside `(app)`: same card, "Not found" / "This record doesn't exist or was
  deleted." + "Back" button.
- Unauthenticated → middleware redirect to `/login?next=…` (no flash of app shell).

### 3.7 Reminders panel (in-app, US9.2)

Trigger: `Bell` icon button (36px desktop in the sidebar header, 44px mobile in the page header),
`aria-label="Reminders, {n} items"`. Count badge: 16px pill at the icon's top-right, `text-[10px]
font-semibold tabular-nums`, `bg-status-overdue-dot text-white` when any item is overdue, else
`bg-warning text-white`; hidden when 0; shows "9+" above nine. Count = overdue payables (any
month) + unpaid payables due from today through today + `reminderDays` (default 3).

Surface: `Popover` on ≥ 768 (`w-[360px] max-h-[480px]`, body scrolls) / vaul drawer on < 768
(`max-h-[80dvh]`). Header: "Reminders" `text-base font-semibold` + "Overdue and due within 3
days" `text-xs text-muted-foreground`. Groups (same row anatomy as the Dashboard upcoming list,
§5.2): **Overdue** (oldest first, sub-line "5 days overdue" in `text-status-overdue-fg`) then
**Due soon** ("Due today" / "Due in 2 days"). Rows are links to the source record; activating one
closes the panel. Footer: "Reminder settings" `text-link text-sm` → `/settings#reminders`. Empty:
`CircleCheck` 24px in `text-status-paid-dot`, "Nothing due — you're all caught up" `text-sm`.
Loading: three 56px skeleton rows. The panel reads the same query as the cron digest so both
always agree.

---

## 4. Shared components

All live in `src/components/shared/` unless they are shadcn primitives (`src/components/ui/`).

### 4.1 Button (shadcn, kept)

Variants used: `default` (primary), `outline`, `ghost`, `destructive`, `link`. Sizes: `default`
36px (`h-9 px-4 text-sm`), `sm` 32px (table-row actions on desktop only), `lg` 40px, `icon`
36px; on coarse pointers all become ≥ 44px via the global rule in §2.7. Loading state: left
`Loader2` 16px `animate-spin`, label unchanged, `disabled` + `aria-busy`. Disabled:
`opacity-50 pointer-events-none`. A dialog never has more than one primary button.

### 4.2 Inputs (shadcn `Input`, `Textarea`, `Select`, `Switch`, `RadioGroup`, `Checkbox`)

- Height 40px desktop (`h-10`), 44px mobile (`h-11`); `text-sm` desktop, **`text-base` on mobile**
  (prevents iOS zoom). Border `border-input`, bg `bg-card`, placeholder `text-muted-foreground`.
- Error: `aria-invalid` → `border-destructive ring-destructive/30`; message `text-xs
  text-destructive mt-1.5` with `AlertCircle` 12px.
- Label `text-sm font-medium mb-1.5`; optional fields get a muted "(optional)" suffix in the
  label — required fields are not starred.
- Helper text `text-xs text-muted-foreground mt-1.5`.
- Vertical rhythm inside forms: `space-y-4`; two short fields may share a row on ≥ 768
  (`grid grid-cols-2 gap-4`): Date + Category, Billing day + Due day, Start date + Due day.

### 4.3 MoneyInput

`Input` with a non-interactive prefix "Rs" (`text-sm text-muted-foreground pl-3`, input
`pl-10`), `inputMode="decimal"`, `type="text"`, right-aligned `tabular-nums`. Formats with
thousands separators on blur (`1250000` → `1,250,000`), strips on focus. Accepts up to 2 decimals.
Validation message for ≤ 0: "Enter an amount greater than 0". Width: full in forms; `w-40` (160px)
in the desktop quick-add bar.

### 4.4 DatePicker

shadcn `Popover` + `Calendar` on ≥ 768; vaul drawer with the same `Calendar` on < 768. Trigger is
an outline button styled like an input: `CalendarIcon` 16px + "25 Nov 2026"; placeholder "Pick a
date". Returns `YYYY-MM-DD`. Default value is today (Asia/Karachi) wherever the spec says so.
Calendar day cells 36px desktop / 40px mobile. Typing is not supported in v1 (picker only).

### 4.5 Money (display)

`<Money value tone="auto|neutral" signed? compact? className />` renders a `<span
class="tabular-nums whitespace-nowrap">`.

| Rule | Example |
|---|---|
| Integer amounts: no decimals, `en-US` grouping, prefix "Rs " | `Rs 1,250,000` |
| Non-integer: exactly 2 decimals | `Rs 1,250.50` |
| Zero | `Rs 0` |
| Negative: ASCII hyphen-minus directly before "Rs" (matches CC1 AC3 literally), colour `text-money-negative` | `-Rs 12,500` |
| `signed`: explicit + / - on non-zero (deltas, contributions) | `+Rs 15,000` / `-Rs 5,000` |
| `compact` (chart axes, KPI sub-text only): 1 decimal max, trailing zero stripped, `k` / `M` suffix, nothing under 1,000 | `Rs 25k` · `Rs 1.25M` · `Rs 850` |
| `tone="auto"`: negative → `text-money-negative`, positive → inherit. `tone="neutral"`: always inherit. | KPI "Remaining" uses auto; table amounts use neutral |

Size is inherited from context; the component never sets a font size. Never render money without
this component (so the minus sign, grouping and tabular setting stay consistent).

### 4.6 StatusBadge

`<StatusBadge status="paid|unpaid|overdue|active|inactive|closed|completed|archived" size="sm|md" />`

- Shape: pill `rounded-full inline-flex items-center gap-1 font-medium`, `md` = 24px tall
  `px-2 text-xs`, `sm` = 20px tall `px-1.5 text-[11px]` (mobile cards only).
- Always icon + label: paid `Check` "Paid" · unpaid `Clock` "Unpaid" · overdue `AlertCircle`
  "Overdue" · others no icon, neutral colours. Icon 12px.
- Colours from §2.2 status tokens: `bg-status-paid-bg text-status-paid-fg`, etc. Neutral statuses
  use `--status-neutral-*`. No border.
- `overdue` additionally renders the label in `font-semibold`; it never pulses or animates.

### 4.7 ProgressBar / UtilisationBar

`<ProgressBar value max tone="brand|paid|warning|overdue|auto-utilisation" label? />` — track
`h-2 rounded-full bg-muted`, fill `rounded-full` with 300ms width transition, `role="progressbar"`
with `aria-valuenow/min/max` and `aria-label`. `auto-utilisation` picks the tone by percentage: ≤ 69
brand · 70–89 warning · ≥ 90 overdue. Savings goals use the goal's own colour (one of the 8 chart
tokens, default `--chart-6`). The numeric caption beside the bar is mandatory (`text-xs
text-muted-foreground tabular-nums`), e.g. "42% used · Rs 174,000 available".

### 4.8 ResponsiveDialog

One component wrapping shadcn `Dialog` (≥ 768) and vaul `Drawer` (< 768), selected with a
`useMediaQuery('(min-width: 768px)')` hook (render nothing until mounted to avoid a flash).

Props: `open, onOpenChange, title, description?, size="sm|md|lg|full", footer?, children`.

| | Dialog (≥ 768) | Drawer (< 768) |
|---|---|---|
| Width / height | `sm` 448px · `md` 512px (default) · `lg` 672px · `full` 960px × 85vh | Full width; `max-h-[92dvh]`; `full` = 100dvh (no rounded corners, no handle) |
| Padding | `p-6`; header `pb-4`; footer `pt-4` | `px-4 pt-2 pb-[calc(16px+env(safe-area-inset-bottom))]`; handle 32×4px centred, 8px from top |
| Title | `text-lg font-semibold` | `text-lg font-semibold` left-aligned |
| Body | scrolls inside (`max-h-[70vh] overflow-y-auto`) | scrolls inside; inputs `h-11 text-base` |
| Footer | right-aligned `flex gap-2`: Cancel (`outline`) then primary | sticky bottom, `grid grid-cols-2 gap-3`; both buttons `h-11`; destructive variant replaces primary in confirms |
| Close | `X` icon button top-right (36px) | drag handle + swipe-down + Cancel; no X |
| Focus | first input autofocused; focus returned to trigger on close | same; vaul `repositionInputs` on so the keyboard never covers the focused field |
| Dismiss on outside click | yes unless the form is dirty (then `ConfirmDialog` "Discard changes?") | same |

### 4.9 ConfirmDialog (destructive)

Built on `ResponsiveDialog size="sm"` (`AlertDialog` semantics: `role="alertdialog"`). Anatomy:
`Trash2` 20px in a 40px `bg-status-overdue-bg text-status-overdue-fg` circle (left of title on
desktop, above on mobile), title "Delete this expense?" (`text-lg font-semibold`), body `text-sm
text-muted-foreground` stating the consequence from the architecture (e.g. "This also removes
the linked transaction and restores Rs 51,000 to the card's outstanding balance."), buttons
Cancel (outline, **initial focus**) + "Delete" (`variant="destructive"`, loading state while the
action runs). The same component with `tone="neutral"` is used for non-destructive confirms
("Mark as unpaid?", "Copy 3 bills to Dec 2026?", "Discard changes?"). No typed confirmation
anywhere.

Copy formula for deletes (CC6 AC3 and ARCHITECTURE §7.6): the body always states what else goes.
Children first, then transactions: "This also deletes 12 installments and their 12 expense
transactions." / "This also deletes 3 statements, 2 payments, 1 PDF and 2 expense transactions."
The counts come from the delete-preview DTO. For cards, loans, committees and goals **with any
paid history**, the ⋯ menu lists the archive-style action first (Deactivate / Close loan / Mark
completed / Archive) and "Delete" last; the delete dialog adds a second sentence "Prefer to keep
the history? Deactivate it instead." with an inline `link` button that performs the archive.

### 4.10 ResponsiveTable

`<ResponsiveTable columns rows renderCard keyField emptyState />`

- **≥ 768 — shadcn `Table` inside a `Card` (`p-0 overflow-hidden`)**: header row `bg-muted/50
  h-10 text-xs font-medium text-muted-foreground`, body rows `h-12` (48px), cell `px-4
  text-sm`, hover `bg-muted/40`, no zebra. Numeric columns `text-right tabular-nums`, header
  right-aligned too. Actions column `w-12 text-right`, trigger `EllipsisVertical` ghost icon
  button 32px (`DropdownMenu` with Edit / status actions / divider / Delete in
  `text-destructive`). If a table is wider than its container it scrolls horizontally inside the
  card (`overflow-x-auto`), never the page. First column is sticky only on card detail
  (Statements) if overflow occurs.
- **< 768 — stacked cards**: `renderCard` receives the row and returns a `Card p-4` with the
  standard slots: top row `primary` (`text-sm font-medium truncate`) + `badge`; second row
  `secondary` (`text-xs text-muted-foreground`) + `value` (`text-sm font-semibold tabular-nums
  text-right`); optional bottom `actions` row (`mt-3 flex gap-2`, 44px buttons, `Pay` outline
  then ⋯ ghost). Minimum height 72px; cards are separated by `space-y-3`, not borders.
- Default ordering (CC6 AC1), applied by the query not the client: transaction lists (income,
  expenses, payments, contributions) newest first; **payable lists** (bills, statements,
  installments, committee rows) by status rank **overdue → unpaid → paid** (`statusRankSql`),
  overdue and unpaid rows by due date ascending (oldest/most urgent first), paid rows by due date
  descending (most recent history first). The same rule applies to the loan schedule so the
  "#" column is not monotonic — a status chip filter (All · Unpaid · Overdue · Paid) is always
  present on payable lists. No user-controlled column sorting in v1.
- Pagination: none in v1 (lists are month-scoped or short). Lists longer than 50 rows show a
  "Load more" outline button (full-width on mobile) — a Should, not a Must.
- Row-level loading (after an action): the affected row gets `opacity-60 pointer-events-none`
  until the server revalidates.

### 4.11 Charts (Recharts via shadcn `ChartContainer`)

Common: `ChartContainer` with a `ChartConfig` that maps series to `var(--chart-n)`; height 240px
mobile / 280px desktop; `ResponsiveContainer` width 100%; margin `{ top: 8, right: 8, bottom: 0,
left: 0 }`; gridlines horizontal only, `stroke: var(--border)`, dash none; axis lines hidden;
ticks `text-xs text-muted-foreground`; tooltip `ChartTooltipContent` with `Money` formatting.
Each chart `Card` has a header (`title text-sm font-medium`, optional subtitle `text-xs
text-muted-foreground`) and a "View as table" ghost button (`Table` icon, 32px) that toggles an
`sr-only`-by-default accessible table into view below the chart.

- **Daily spend bar chart** (single series): `BarChart` with `Bar dataKey="amount"
  fill="var(--chart-1)" radius={[4,4,0,0]} maxBarSize={24}`, category gap 2px (`barCategoryGap`
  "25%"), X ticks every 5th day plus the last day ("1, 5, 10 … 30"), Y ticks 4, formatted
  `Money compact` ("Rs 25k"). Days after today in the current month render no bar. Cursor wash
  `fill: var(--muted)` at 60%. Tooltip: "Mon, 24 Nov" + "Rs 4,250" + "6 entries".
- **Expense breakdown donut**: `PieChart` → `Pie innerRadius="62%" outerRadius="100%"
  paddingAngle={2} cornerRadius={3} stroke="var(--card)" strokeWidth={2}`. One slice per
  **parent category** with a non-zero amount (Rent, Travel, Fuel, Food, Utilities, Credit Card,
  Loan, Committee, Savings, Other — US8.4 AC1), ordered by amount descending; any parent under
  **2%** of the total is merged into the `Other` slice so slivers never render (its legend row
  stays, marked "· in Other"). Colours per parent are **fixed** (§2.2 table); Utilities uses the
  Rent orange through an SVG `<pattern id="hatch-chart-2" patternUnits="userSpaceOnUse"
  width="6" height="6" patternTransform="rotate(45)">` with a `2px` line in `var(--chart-2)` on
  `var(--card)`, declared in `<defs>` inside the `PieChart` and referenced as
  `fill="url(#hatch-chart-2)"`; its legend swatch is a 12px square of the same pattern. Centre
  label: total `text-lg font-semibold tabular-nums` over "Expenses" `text-xs
  text-muted-foreground`. Legend: a list beside (≥ 1024, `w-[220px]`) or below (< 1024) the donut;
  rows 28px (max 10): 12px colour square (`rounded-sm`), name `text-sm`, amount `text-sm
  tabular-nums` and percent `text-xs text-muted-foreground w-10 text-right`. Rows are links to the
  matching page (§5.2). Hovering a slice or a row highlights both (other slices to 50% opacity,
  150ms). Percent labels on slices are **not** rendered (legend carries values). Segments and
  legend amounts must sum to the Expenses KPI for the month.
- **Payment status bar** (Dashboard, Bills): a stacked horizontal bar built in plain HTML/CSS, not
  Recharts: `h-2 rounded-full bg-muted flex gap-0.5 overflow-hidden`, segments
  paid/unpaid/overdue widths proportional to amount, colours `--status-*-dot`.

### 4.12 KpiTile

`Card p-4 md:p-5 flex flex-col gap-2 min-h-[104px]`: header row = label `text-sm
text-muted-foreground` + icon 16px `text-muted-foreground` (right); value `text-xl md:text-2xl
font-semibold tracking-tight tabular-nums` (`Money`); footer `text-xs text-muted-foreground
flex items-center gap-1` (delta arrow `ArrowUpRight`/`ArrowDownRight` 12px, coloured by meaning:
income up / expenses down / remaining up = `text-money-positive`; the inverse = `text-money-negative`;
0 or n/a = muted "—"). Whole tile can be a `Link` (then it gets the card hover + focus ring).

### 4.13 BankLogo

`<BankLogo bankCode size=24|32|40|48 />` — a `rounded-lg` tile with a 1px `border-border`.
Resolution order: `/public/banks/{code}.svg|png` → favicon service URL from `banks.ts` →
**monogram fallback**: tile filled with the bank's `brandColor`, 2–3 letter `monogram` in white
(`font-semibold`, 12px at 24–32, 14px at 40–48, `tracking-wide`). Images are `object-contain p-1`
on a white tile (dark mode: white tile is kept so logos stay legible). The `<img>` has
`alt="{bank name}"`; the monogram tile has `aria-label="{bank name}"`.

Registry guidance for `src/lib/banks.ts` (brand colours are **approximations from public
branding — verify before shipping**; all give ≥ 4.5:1 with white text):

| code | name | monogram | brandColor |
|---|---|---|---|
| `hbl` | HBL | HBL | `#007a3d` |
| `ubl` | UBL | UBL | `#004c97` |
| `mcb` | MCB Bank | MCB | `#1a5e3a` |
| `meezan` | Meezan Bank | MZN | `#5b2a86` |
| `alfalah` | Bank Alfalah | BAF | `#c8102e` |
| `scb` | Standard Chartered | SC | `#0072aa` |
| `faysal` | Faysal Bank | FBL | `#5c2d91` |
| `other` | Other bank (fallback) | first 2–3 letters of the name entered | `#52525b` |

### 4.14 Skeletons (shadcn `Skeleton`, `bg-muted rounded-md animate-pulse`)

Shapes match the real layout so nothing jumps:

| Area | Skeleton |
|---|---|
| KPI tile | `Card` with `h-4 w-20`, `h-7 w-32 mt-2`, `h-3 w-24 mt-2` |
| Chart card | header `h-4 w-40`; body `h-[240px] md:h-[280px] rounded-lg` |
| Table (≥ 768) | header `h-10`; 6 rows `h-12` with 4 cell bars (`w-24, w-40, w-16, w-20`) |
| Card list (< 768) | 4 cards `h-[88px]` |
| Tile grid | 3 cards `h-[180px]` |
| Form in dialog | not skeletoned — dialogs open with real inputs; a dialog never waits on data except Select options, which show "Loading…" disabled |

Skeletons replace content only on first load (`loading.tsx` / `Suspense`); month changes keep the
old content visible with `opacity-60` and a `Loader2` 16px spinner next to the MonthPicker until
the new data arrives (`useTransition` pending state).

### 4.15 EmptyState

`<EmptyState icon title description action? secondaryAction? />` — centred, `py-12 px-4`, 56px
circle `bg-muted` with the 24px icon in `text-muted-foreground`, title `text-base font-semibold
mt-4`, description `text-sm text-muted-foreground mt-1 max-w-[320px] text-center`, actions
`mt-4 flex gap-2` (primary + outline). Sits inside the same `Card` the list would occupy.

### 4.16 Toasts (sonner)

`<Toaster position="bottom-right" />` on ≥ 768, `position="bottom-center"` with
`offset="calc(72px + env(safe-area-inset-bottom))"` on < 768. Duration 4000ms (errors 6000ms),
max 3 visible, `closeButton` on, `richColors` **off** — styles use card/foreground tokens with a
16px leading icon: success `CircleCheck` in `text-status-paid-dot`, error `CircleX` in
`text-destructive`, info `Info` in `text-brand`. Copy pattern: past tense, object first —
"Expense added", "Bill marked as paid", "3 bills copied to Dec 2026", "Couldn't save — try again".
Optional single action button (`"View"`, `"Undo"` only where the architecture provides a reversal,
i.e. un-pay actions).

### 4.17 Tabs, chips and segmented controls

- shadcn `Tabs` (line style): `TabsList` with `h-10`, triggers `px-3 text-sm`, active
  `font-medium text-foreground` with a 2px bottom border `border-brand`; inactive
  `text-muted-foreground`. On < 768 the list is `overflow-x-auto` with `-mx-4 px-4` bleed and no
  visible scrollbar. Tab state lives in the URL (`?tab=`).
- Filter chips: `ToggleGroup type="single|multiple"` items `h-8 px-3 rounded-full text-xs
  font-medium border border-border`; selected `bg-primary text-primary-foreground border-primary`;
  on coarse pointers `h-11`. Chips carry a count when useful ("Unpaid · 3").
- Segmented control (payment method, deposit/withdraw, theme): `ToggleGroup` in a
  `bg-muted p-1 rounded-md` track, items `h-8 px-3 text-sm rounded-sm`, selected `bg-card
  shadow-sm font-medium`.

---

## 5. Screens

Sample data in this section is synthetic (bank "HBL •••• 4821", salary Rs 250,000, rent
Rs 35,000, committee Rs 30,000, display name "Sample User", `you@example.com`).

### 5.1 Login (`/login`)

**Layout.** `min-h-dvh flex items-center justify-center bg-background p-6`. < 768: the form is
full-width with no card (`w-full max-w-[400px]`). ≥ 768: `Card max-w-[400px] w-full p-8`.
Vertical rhythm: app mark (32px tile + "Expense Manager" `text-base font-semibold`) → `mt-6`
title "Sign in" `text-2xl font-semibold tracking-tight` → description "Track income, bills, cards
and savings in one place." `text-sm text-muted-foreground mt-1` → `mt-6` form (`space-y-4`) →
`mt-6` footer link.

**Form.** Email (`type=email autocomplete=email inputmode=email`), Password
(`autocomplete=current-password`, trailing `Eye`/`EyeOff` toggle, 44px, `aria-label="Show
password"`, `aria-pressed`), submit "Sign in" (`w-full h-11`). Footer: "No account yet?" + link
"Create one" (`text-link`) swapping the form to **sign-up** mode (adds Confirm password,
`autocomplete=new-password`, button "Create account", footer "Already have an account? Sign in").
No "remember me", no social buttons.

**States.** Loading: button spinner, inputs disabled. Validation: inline per field ("Enter a
valid email", "Password must be at least 8 characters", "Passwords don't match"). Auth error:
`Alert variant="destructive"` above the form, "Email or password is incorrect." Sign-up success:
`Alert` (neutral, `MailCheck` icon) "Check your inbox to confirm your email, then sign in." Network
error: "Couldn't reach the server. Check your connection." Already signed in → redirect to
`/dashboard`.

**Keyboard.** Email → Password → toggle → Sign in → link. `Enter` submits from any field.

### 5.2 Dashboard (`/dashboard`)

**Header.** Title "Dashboard", description "{Month YYYY} overview" (hidden on mobile), filter =
MonthPicker. No primary action.

**Hierarchy.** 1) KPI figures, 2) what is overdue / due next, 3) breakdown charts.

**Layout (≥ 1024, `grid grid-cols-12 gap-4`).**

| Row | Left (col-span-7) | Right (col-span-5) |
|---|---|---|
| 1 (span 12) | Five `KpiTile`s in `grid grid-cols-2 lg:grid-cols-5 gap-3 md:gap-4`: **Income** (`Banknote`), **Expenses** (`Receipt`), **Remaining** (`Wallet`; `tone="auto"` so negatives go red; footer "{n}% of income spent"), **Card outstanding** (`CreditCard`; label "Card outstanding · current"; footer "across {n} active cards"; links to `/credit-cards`), **Savings** (`PiggyBank`; label "Total savings · current"; footer "+Rs 15,000 this month"; links to `/savings`). The two "current" tiles always show today's balances regardless of the selected month (US8.1 AC5); when a past month is selected their footer reads "Current balance, not {Month}". On < 1024 the Savings tile spans both columns (`col-span-2 lg:col-span-1`). Footers show delta vs previous month where applicable ("↑ 12% vs Oct"). | |
| 2 | **Upcoming payments** card (§ below) | **Payment status** card, then **Recurring bills** card (`space-y-4`) |
| 3 | **Daily spend** bar chart card | **Expense breakdown** donut card |

< 1024: single column in this order — KPIs, Payment status, Upcoming payments, Recurring bills,
Expense breakdown, Daily spend (actionable before analytical).

**Upcoming payments card.** Header "Upcoming payments" + subtitle "Overdue and next 30 days"
(this list is relative to today, not to the month filter — say so in the subtitle). Two groups
with `text-xs font-medium text-muted-foreground px-1 py-2` headers: **"Overdue"** (header in
`text-status-overdue-fg`; every overdue payable from any month, oldest first — US8.3 AC2) and
**"Next 30 days"** (unpaid payables due today through today + 30 inclusive, due date ascending —
US8.2 AC1). Row 56px (`flex items-center gap-3 px-1`): 32px icon tile (`bg-muted rounded-lg`,
type icon: `CreditCard` statement / `FileText` bill / `Landmark` installment / `Users` committee)
→ title `text-sm font-medium truncate` ("HBL •••• 4821 statement" / "Hostel rent") + sub
`text-xs text-muted-foreground` ("Due today" / "Due in 3 days · 25 Nov" / "5 days overdue ·
20 Nov" in `text-status-overdue-fg`) → right: `Money` `text-sm font-semibold` + `StatusBadge
size="sm"` (< 768 hides the badge; the sub-line carries the state) → trailing `ChevronRight`
16px muted. **The whole row is a link to the source record** (card detail, bills page with the
month preset, loan detail, committees) where the user marks it paid (US8.2 AC3; no quick-pay on
the dashboard, Q14). Shows up to 8 rows; a footer line "{n} more due in the next 30 days" links to
`/bills`. Empty: inline `EmptyState` (compact, `py-8`) "Nothing overdue or due in the next 30
days".

**Payment status card.** Header "Payment status" + subtitle "{Month YYYY}". Stacked status bar
(§4.11) then three rows 40px: `StatusBadge` + "{count} items" `text-sm text-muted-foreground` +
`Money` right `text-sm font-medium`. Overdue row amount in `text-money-negative`. Includes bills,
statements, installments and committee payments due in the selected month.

**Recurring bills card (US8.2 AC4).** Header "Recurring bills" + subtitle "{Month YYYY}". Rows
44px: category icon 16px muted + title `text-sm` ("Hostel rent") + `StatusBadge size="sm"` +
`Money` right `text-sm`. Footer row `border-t pt-2 mt-2`: "Total" `text-sm font-medium` +
`Money` `font-semibold`. Lists bills flagged recurring whose due date falls in the selected
month; rows link to `/bills?month=`. Empty: "No recurring bills this month" + "Copy from last
month" link when the previous month has recurring bills.

**Daily spend card.** Header "Daily spend" + subtitle "Total Rs 184,500 · avg Rs 6,150/day". Bar
chart per §4.11. Empty (no expenses): chart area shows `EmptyState` compact "No expenses recorded
in {Month}" with "Add expense" link.

**Expense breakdown card.** Header "Expense breakdown" + "By category". Donut + legend per §4.11.
Legend rows link: Food/Travel/Fuel/Other → `/expenses?tab=…&month=`, Rent/Utilities → `/bills?month=`,
Credit cards → `/credit-cards`, Loans → `/loans`, Committee → `/committees`, Savings → `/savings`.
Empty: same as daily spend.

**States.** First load: skeleton per widget (`Suspense` boundaries per card, KPIs together).
Month change: pending overlay rule (§4.14). Widget error: the card shows an inline error row
(`AlertCircle` + "Couldn't load" + "Retry" link) without breaking the page. Current month
indicator: when `month` ≠ current, a `Badge variant="secondary"` "Viewing Nov 2026" with a
"Back to this month" link sits under the header on mobile only (desktop has the picker visible).

### 5.3 Category colours (used by Dashboard, Expenses and Settings)

Each system parent category is seeded with a fixed colour (`categories.color`) so it renders
identically in every month and surface: Food `--chart-1` · Rent `--chart-2` · Utilities
`--chart-2` + hatch (`pattern: "hatch"` stored alongside, or derived from the slug in
`categories.ts`) · Travel `--chart-3` · Fuel `--chart-4` · Committee `--chart-5` · Savings
`--chart-6` · Loan `--chart-7` · Credit Card `--chart-8` · Other and any custom parent without a
colour `--chart-other`. Child categories inherit the parent colour. The donut legend links map:
Food/Travel/Fuel/Other → `/expenses?tab=…&month=`, Rent/Utilities → `/bills?month=`, Credit Card
→ `/credit-cards`, Loan → `/loans`, Committee → `/committees`, Savings → `/savings`.

### 5.4 Income (`/income`)

**Header.** "Income" · description "Salary and other income" · filter MonthPicker · action "Add
income" (`Plus`); FAB on mobile.

**Summary strip.** One `Card p-4` row: "Total income · Nov 2026" `text-sm text-muted-foreground`
and `Money` `text-xl font-semibold` right; sub "{n} entries · {m}% vs Oct". On < 768 the summary
is the first element under the header.

**List (`ResponsiveTable`).** Columns: Date (`w-24`, "12 Nov"), Category (`Badge
variant="secondary"` with icon: Salary `Briefcase`, Other `Coins`), Description (truncate, muted
"—" if empty), Amount (right, `font-medium`), ⋯ (Edit, Delete). Sorted date desc. Mobile card:
primary = description or category name; badge = category; secondary = date; value = amount.

**Form (`ResponsiveDialog` "Add income" / "Edit income", size `md`).** Amount (`MoneyInput`,
autofocus), Date (default today) + Category (Select: Salary, Other income, then custom income
categories) in one row on desktop, Description (optional, max 120), Notes (Textarea, optional,
max 500). Footer Cancel / Save ("Save changes" in edit). Success toast "Income added" / "Income
updated". Delete → ConfirmDialog "Delete this income entry?" / "This removes Rs 250,000 from
November's income." → toast "Income deleted".

**Empty.** `EmptyState` `Banknote` "No income in Nov 2026" / "Add your salary or any other income
for this month." / "Add income".

### 5.5 Expenses (`/expenses`)

**Header.** "Expenses" · filter MonthPicker · action "Add expense"; FAB on mobile.

**Tabs (§4.17).** Food `Utensils` · Travel `Bus` · Fuel `Fuel` · Other `Tag` · **Payments**
`ArrowRightLeft`; URL `?tab=food` (default `food`). Each trigger shows the month total as a muted
suffix on ≥ 768 ("Food · Rs 18,400"); on < 768 just the label. "Other" = the `Other` parent plus
any custom expense parents. **Payments** lists the transactions created by paying bills, card
statements, installments, committee rows and savings deposits (CC4 AC3): each row shows its
category, a source label ("Card payment — HBL •••• 4821", "Bill — Hostel rent", "Loan
installment #7 — Meezan Bank") and, instead of ⋯, an "Open" `ghost sm` button with
`ArrowUpRight` linking to the source record; rows are read-only (no edit, no delete, no quick-add
on this tab) with a one-line note under the summary: "Entries here are created by payments. Change
or un-pay them from their source." Above the tabs, a page-level line `text-sm
text-muted-foreground`: "All expenses in Nov 2026: **Rs 184,500** · including Rs 166,100 from
payments" — this figure equals the Dashboard Expenses tile (US2.5 AC2–AC3).

**Summary + filters row.** `Card p-4`: "Nov 2026 · {tab}" / `Money` total `text-xl
font-semibold` / "{n} entries · avg Rs 614/day". Below it, child-category chips
(`ToggleGroup multiple`, e.g. "Breakfast · Rs 3,200", "Lunch · Rs 8,900", "Dinner", "Snacks")
filtering the list client-side; chip row scrolls horizontally on mobile.

**Quick-add (desktop ≥ 768).** A single-row inline form above the list in a `Card p-3
flex gap-2 items-end`: Subcategory `Select` (`w-44`, defaults to the first child of the current
tab), Amount `MoneyInput` (`w-40`), Description `Input` (flex-1, placeholder "What was it?"),
Date `DatePicker` (`w-36`, default today), "Add" primary (`h-10`). `Enter` submits from any field;
on success the row clears amount + description, keeps subcategory + date, returns focus to Amount,
and the new row appears at the top with a 150ms `bg-accent` highlight fade. Errors show inline
below the row. This bar **is** the "quick-add form"; the header "Add expense" button opens the full
dialog (same fields + Notes).

**Quick-add (mobile < 768).** FAB → `ResponsiveDialog` drawer "Add expense": Subcategory
(segmented chips inside the sheet, 44px, wrapping), Amount (autofocus, numeric keyboard),
Description, Date (default today), Notes (collapsed behind "Add note" ghost link). Footer: "Save
& add another" (outline, left) + "Save" (primary). "Save & add another" keeps the sheet open,
clears amount/description, keeps subcategory/date, refocuses Amount, toasts "Expense added".

**List — grouped by day with a daily subtotal (US2.1 AC2).** ≥ 768 `ResponsiveTable` with
group header rows: a full-width row `bg-muted/30 h-9 text-xs font-medium text-muted-foreground`
reading "Mon, 24 Nov" left and "Rs 1,900" right (`tabular-nums`), followed by that day's rows:
Subcategory (`Badge secondary`), Description, Amount, ⋯ (no Date column — the group carries it).
< 768: cards grouped under sticky date headers ("Today · Rs 1,900", "Yesterday · Rs 2,350",
"Mon, 24 Nov · Rs 1,900"; `text-xs font-medium text-muted-foreground py-2 bg-background sticky
top-14 flex justify-between`), each card 64px: primary = description or subcategory, secondary =
subcategory, value = amount. Newest day first; within a day, newest entry first.

**Empty.** Per tab: `EmptyState` tab icon "No {tab} expenses in Nov 2026" / "Use the quick-add bar
above to log one." (desktop) / "Tap + to log one." (mobile), action "Add expense".

### 5.6 Bills (`/bills`)

**Header.** "Bills" · description "Rent, internet and mobile" · filter MonthPicker · actions:
"Copy to next month" (`outline`, `Copy`; hidden on mobile header → available in a ⋯ overflow menu
in the header) + "Add bill" (primary / FAB).

**Summary.** `Card p-4`: stacked status bar + three inline stats (Paid Rs 38,500 · 2 / Unpaid
Rs 1,200 · 1 / Overdue Rs 0 · 0) — same markup as the Dashboard payment-status card, laid out as
one row on ≥ 768 (`grid-cols-3`), stacked rows on mobile.

**Filter chips.** `ToggleGroup single`: All · Rent `Home` · Internet `Wifi` · Mobile `Smartphone`
(parents Rent and Utilities' children mapped by slug). Then status chips: All · Unpaid · Overdue ·
Paid.

**List (`ResponsiveTable`).** Columns: Bill (title `font-medium` + provider `text-xs
text-muted-foreground`, e.g. "Hostel rent" / "Al-Noor Hostel"), Category (`Badge secondary` with
icon), Due date ("25 Nov" + relative text "in 3 days" muted / "5 days overdue" in overdue colour),
Amount (right), Status (`StatusBadge`), Actions: "Mark paid" (`outline sm`, hidden when paid) +
⋯ (Edit, "Mark as unpaid" when paid, Delete). Overdue rows get **no** background tint — the badge
and the relative date carry it. Mobile card: primary = title, badge = status, secondary =
"{provider} · Due 25 Nov · in 3 days", value = amount, actions row = Mark paid + ⋯.

**Bill form (`ResponsiveDialog` "Add bill" / "Edit bill", `md`).** Title ("Hostel rent"),
Category (Select of children under Rent and Utilities: Hostel rent, House rent, Home internet,
Mobile package + custom), Provider (optional, e.g. "PTCL"), Amount, Billing date (optional) + Due
date (required) in one row, Period (month picker Select, default = selected month), Recurring
(`Switch`, default on, helper "Included when copying to next month"), Notes. Validation:
due date required; amount > 0.

**Mark paid (`ResponsiveDialog` "Mark as paid", `sm`).** Summary line: "Hostel rent · Rs 35,000 ·
due 25 Nov" (`text-sm`, muted box `bg-muted rounded-md p-3`). Fields: Paid amount (default bill
amount), Paid on (default today), Notes (optional). Button "Mark paid". Toast "Bill marked as paid"
with action "Undo" (calls `unpay`). "Mark as unpaid" from ⋯ → neutral ConfirmDialog "Mark as
unpaid?" / "This removes the Rs 35,000 expense recorded on 24 Nov." Delete → ConfirmDialog.

**Copy to next month.** Neutral ConfirmDialog listing the recurring bills that will be copied
(`ul` of "Hostel rent — Rs 35,000", max 6 shown then "+n more") with the target month in the
title "Copy 3 bills to Dec 2026?". Bills already existing in the target month are skipped and the
dialog says so ("1 already exists and will be skipped"). Success toast "3 bills copied to Dec
2026" + action "View" (navigates with `?month=`).

**Empty.** `EmptyState` `FileText` "No bills for Nov 2026" / "Copy last month's recurring bills
or add one manually." / primary "Copy from Oct 2026" (only if Oct has recurring bills) + outline
"Add bill".

### 5.7 Credit cards (`/credit-cards`)

**Header.** "Credit cards" · description "Statements, payments and limits" · action "Add card";
FAB on mobile. No MonthPicker.

**Summary.** `Card p-4 md:p-5 grid grid-cols-2 md:grid-cols-4 gap-4`: Total outstanding
(`text-xl font-semibold`), Total limit, Overall utilisation (`UtilisationBar` + caption), Next due
("25 Nov · HBL" + days).

**Tile grid.** `grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4`. Each tile is a
`Link` to `/credit-cards/[id]` wrapping `Card p-4 md:p-5` (min-height 180px):

- Row 1: `BankLogo 40` + column (bank name `text-sm font-medium`; "•••• 4821" `text-sm
  text-muted-foreground tabular-nums`) + ⋯ icon button right (Edit, Deactivate/Activate, Delete;
  `onClick` stops propagation).
- Row 2 (`mt-4`): "Outstanding" `text-xs text-muted-foreground`; `Money` `text-xl font-semibold
  tabular-nums`.
- Row 3 (`mt-3`): `UtilisationBar tone="auto-utilisation"`, caption "42% used · Rs 174,000
  available" / "Limit Rs 300,000".
- Row 4 (`mt-3 flex items-center justify-between`): due chip (`CalendarClock` 14px + "Due 25
  Nov" `text-xs text-muted-foreground`) and `StatusBadge` of the latest statement ("Paid" /
  "Unpaid" / "Overdue") or a neutral "No statement" badge.
- Inactive cards: listed in an `Accordion` "Inactive cards ({n})" below the grid, tiles at
  `opacity-60` with a neutral "Inactive" badge instead of the statement badge.

**Add / edit card (`ResponsiveDialog` "Add card", `md`).** Bank (`Combobox` — searchable list
from `banks.ts`, each option with `BankLogo 24` + name; "Other bank" lets the user type a name),
Last 4 digits (`inputMode=numeric maxLength=4 pattern=\d{4}`, `w-28`, helper "Only the last four
digits are stored") + Cardholder name (default = display name) in one row, Credit limit
(`MoneyInput`), Billing day + Due day (`Select` 1–31, one row; helper "Day of month"), Annual fee
(optional), Market fee % (`Input type=number step=0.25 min=1 max=5`, default 2, helper "Charged
when paying through a market agent"), Notes. A live mini preview of the tile header (`BankLogo` +
name + •••• digits) sits at the top of the form (desktop only). Validation copy: "Enter the last 4
digits", "Due day must be between 1 and 31", "Fee must be between 1% and 5%".

**Empty.** `EmptyState` `CreditCard` "No credit cards yet" / "Add a card to track statements,
due dates and market-fee payments." / "Add card".

### 5.8 Credit card detail (`/credit-cards/[id]`)

**Header.** `backHref="/credit-cards"`, breadcrumb "Credit cards / HBL •••• 4821" (desktop),
title row: `BankLogo 40` + "HBL •••• 4821" (`text-2xl` / `text-xl`), description "Billing 5th ·
Due 25th · Market fee 2%". Actions: "Add statement" (`outline`, `Upload`) + "Record payment"
(primary); mobile: FAB = Record payment, header ⋯ = Add statement / Edit / Deactivate / Delete.

**KPI row.** `grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4`: Outstanding (`tone neutral`,
footer "of Rs 300,000 limit"), Available credit (value + `UtilisationBar auto-utilisation` in the
footer slot), Next due ("25 Nov" `text-xl`, footer "in 3 days · Rs 126,000 total due" or "No
unpaid statement"), Paid this year (footer "{n} payments · fees Rs 2,400").

**Tabs.** Statements (default) · Payments · Documents. URL `?tab=`.

**Statements (`ResponsiveTable`).** Columns: Period ("Nov 2026" `font-medium`), Statement date,
Due date (+ relative text), Total due (right), Minimum due (right, muted, "—" if null), Status
(`StatusBadge`), Document (`Eye` ghost icon button 32/44px `aria-label="Preview statement PDF"`
when a document exists; else `Upload` ghost icon button "Upload PDF" opening the statement edit
dialog with the dropzone focused), ⋯ (Edit, Mark paid / Mark unpaid, Delete). Sorted period desc.
Mobile card: primary = "Nov 2026", badge = status, secondary = "Statement 5 Nov · Due 25 Nov",
value = total due, actions = `Eye`/`Upload` + "Mark paid" + ⋯.

**Add / edit statement (`ResponsiveDialog` "Add statement", `md`).** Period (month Select,
default current), Statement date + Due date in one row (prefilled from billing/due day for the
chosen period; editable), Total due + Minimum due (optional) in one row, **"Set the card's
outstanding balance to this statement's total due"** `Checkbox` (default on; helper "Turn off if
you have already paid part of it" — ARCHITECTURE §7.12 `syncOutstanding`), PDF (dropzone: dashed
`border-2 border-dashed border-input rounded-lg p-6 text-center`, `FileText` 24px muted, "Drop
a PDF here or **browse**" `text-sm`, helper "PDF only · up to 10 MB · one PDF per statement";
selected file renders as a chip row: `FileText` 16px + name truncate + size `text-xs` + remove
`X` 32px; upload progress = `ProgressBar tone="brand"` under the chip), Notes. Errors: "Only PDF
files are accepted", "File is larger than 10 MB", "A statement for Nov 2026 already exists".
**Save sequence (ARCHITECTURE §7.8, browser → Storage directly):** the Save button shows
"Saving…" (statement row is created/updated and an upload target requested), then "Uploading
PDF… 42%" with the progress bar (direct upload to Storage), then "Attaching…" (document
confirmed). If the upload fails after the statement is saved, the dialog stays open on the PDF
step only, with an inline error "The statement was saved but the PDF didn't upload — try again"
and a "Retry upload" button; the statement list already shows the row with an `Upload` icon.
Editing a statement that has a PDF shows the existing file chip with a "Replace" (`RefreshCw`)
action — replacing swaps the file in place.

**PDF preview (`ResponsiveDialog size="full"`).** Title "Statement · Nov 2026", description
"hbl-statement-nov-2026.pdf · 1.2 MB". Header actions: "Open in new tab" (`outline sm`,
`ExternalLink`, `href=/api/documents/[id] target=_blank rel=noopener`). Body: `<iframe
src="/api/documents/[id]" title="Statement PDF" class="w-full h-full bg-muted rounded-md">`;
a centred `Loader2` spinner overlays the body until `onLoad`. If the viewport is < 768 **and** the
user agent is iOS Safari or the iframe fails to load within 8s, the body instead shows a fallback
panel: `FileText` 40px, "Preview isn't available on this device" `text-base font-semibold`, "Open
the PDF in your browser's viewer instead." `text-sm text-muted-foreground`, primary "Open PDF"
(new tab). The drawer variant is full-height (100dvh) with the header 56px and the iframe filling
the rest.

**Payments (`ResponsiveTable`).** Columns: Date, Method (`Badge secondary`: "Bank transfer" /
"Market" / "Cash" / "Other"), Statement (period text, "—" if none), Amount (right), Fee (right;
"Rs 1,000 (2%)" `text-muted-foreground`, "—" when 0), Total paid (right, `font-medium`), ⋯
(Delete only — payments are not edited; delete and re-record; the confirm states "This adds
Rs 50,000 back to the outstanding balance and removes the Rs 51,000 expense"). Mobile card:
primary = "24 Nov · Market", badge = none, secondary = "Applied to Nov 2026 · fee Rs 1,000 (2%)",
value = total paid.

**Documents (`ResponsiveTable`, US4.3 AC2 / Q11).** One row per statement PDF: Period ("Nov
2026"), File (`FileText` 16px + name truncate), Size ("1.2 MB"), Uploaded ("6 Nov 2026"),
Actions: `Eye` preview (opens the same PDF preview), "Replace" (`ghost sm`, `RefreshCw`, opens
the statement edit dialog on the PDF step), ⋯ (Delete PDF → ConfirmDialog "Delete this PDF?" /
"The statement stays; only the file is removed."). Mobile card: primary = file name, secondary =
"Nov 2026 · 1.2 MB · 6 Nov", actions = Eye + Replace + ⋯. Empty: `EmptyState` `Files` "No
statement PDFs yet" / "Attach a PDF when adding or editing a statement." (no primary action).

**Record payment (`ResponsiveDialog` "Record payment", `md`).** Order matters:
1. Payment method — segmented control: Bank transfer (default) · Market · Cash · Other.
2. Amount (`MoneyInput`, autofocus; helper "Outstanding: Rs 126,000").
3. Fee % — **only when Market**; `Input number step 0.25 min 1 max 5`, default = card's fee;
   appears/disappears instantly (no animation).
4. Apply to statement — `Select`: latest unpaid statement preselected ("Nov 2026 · Rs 126,000
   due"), other unpaid statements, "None".
5. Payment date (default today).
6. Breakdown panel (`bg-muted rounded-md p-3 text-sm space-y-1`): "Amount — Rs 50,000"; "Market
   fee (2%) — Rs 1,000" (row only when Market); divider; "Total paid — **Rs 51,000**"
   (`font-semibold`); "Outstanding after payment — Rs 76,000" `text-xs text-muted-foreground`.
   Updates live as the user types.
7. Notes (optional).
Footer: Cancel / "Record payment". Non-blocking hint when amount > outstanding: `text-warning
text-xs` "Amount exceeds the outstanding balance; it will be set to Rs 0." Success toast
"Payment recorded · Rs 51,000" and the KPI row updates.

**States.** Deactivated card: a `Alert` banner under the header ("This card is inactive. Payments
and statements can still be viewed.") with "Activate" link; FAB hidden. Empty statements:
`EmptyState` `FileText` "No statements yet" / "Add this month's statement and attach the PDF." /
"Add statement". Empty payments: "No payments recorded" / "Record payment".

### 5.9 Loans (`/loans`)

**Header.** "Loans" · description "Bank and personal loans, EMI schedules" · action "Add loan";
FAB. No MonthPicker.

**Summary.** `Card`: Total remaining (`text-xl font-semibold`) · Monthly installments total ·
Next due (date + lender) — `grid grid-cols-2 md:grid-cols-3`.

**Tile grid** (`grid-cols-1 md:grid-cols-2 xl:grid-cols-3`), each a `Link` to `/loans/[id]`:
Row 1: 40px `bg-muted rounded-lg` tile with `Landmark` (bank) / `User` (personal) / `Tag`
(other) + lender name `text-sm font-medium` + title `text-xs text-muted-foreground` + type
`Badge secondary` right (+ ⋯: Edit, Close loan, Delete). Row 2: "Remaining" label; `Money`
`text-xl font-semibold`; "of Rs 1,440,000 payable" `text-xs text-muted-foreground` (the
`total_payable`, not the principal). Row 3: `ProgressBar tone="paid"` with caption
"12 of 36 paid · Rs 50,000/mo". Row 4: due chip "Due 10 Dec" + `StatusBadge` of the next
installment, or neutral "Closed". Closed loans go to an `Accordion` "Closed loans ({n})".

**Add / edit loan (`md`).** Lender name, Loan type (Select: Bank / Personal / Other), Title
(optional, e.g. "Bike loan"), Principal + **Total payable** (one row; Total payable defaults to
the principal as the user types it and is editable; helper "For bank loans enter installment ×
months (includes interest)"), Installment amount + Total installments (one row; installments
optional, helper "Leave empty to calculate from total payable ÷ installment"), Installment day
(Select 1–31) + Start date (one row), Notes. Under the fields a live preview line `text-sm
text-muted-foreground`: "24 installments of Rs 50,000 · last Rs 40,000 · last due 10 Nov 2028"
(the last row carries the remainder so the schedule sums to total payable — ARCHITECTURE §7.10).
Editing a loan with paid installments shows an `Alert` (neutral, `Info`): "Changing the amount,
day or count regenerates the unpaid installments. Paid ones are kept."

**Empty.** `EmptyState` `Landmark` "No loans" / "Track a bank or personal loan and its monthly
installments." / "Add loan".

### 5.10 Loan detail (`/loans/[id]`)

**Header.** back, breadcrumb "Loans / Meezan Bank", title "Meezan Bank · Bike loan", description
"Personal · Rs 50,000 on the 10th · started 10 Jan 2026"; actions ⋯ (Edit, Close loan, Delete).
No FAB (payments happen per row).

**KPI row** (`grid-cols-2 lg:grid-cols-4`): Remaining (footer "of Rs 1,440,000 payable ·
principal Rs 1,200,000"), Paid so far (footer "12 of 36 installments"), Progress (`ProgressBar`
in value slot + "33%"), Next due ("10 Dec" + footer "in 12 days · Rs 50,000").

**Schedule (`ResponsiveTable`).** Status chips above: All · Unpaid · Overdue · Paid. Columns:
`#` (`w-12`, "07"), Due date (+ relative text), Amount (right), Status, Paid on (muted, "—"),
Paid amount (right, muted, "—"), Actions: "Pay" (`outline sm`, hidden when paid) + ⋯ ("Mark as
unpaid" when paid). Ordering per §4.10 (overdue → unpaid ascending → paid descending), so the
next action is always the first row; the status chips restore a pure schedule view when "Paid"
or "Unpaid" is selected. Mobile card: primary = "#07 · Due 10 Dec", badge =
status, secondary = "Paid 9 Dec · Rs 50,000" when paid, value = amount, actions = Pay + ⋯.

**Pay installment (`ResponsiveDialog` "Pay installment #7", `sm`).** Summary box "Due 10 Dec ·
Rs 50,000"; Paid amount (default installment amount), Paid on (default today), Notes. Button
"Mark paid". Toast "Installment #7 paid · Rs 790,000 remaining". When the last installment is
paid: toast "Loan closed — all installments paid" and the header badge becomes "Closed".

### 5.11 Committees (`/committees`)

No detail route exists, so each committee is an expandable card on this page.

**Header.** "Committees" · description "Monthly contributions and payouts" · action "Add
committee"; FAB.

**Summary.** `Card`: Total paid (all active) · Remaining to pay · Next due.

**Committee card** (`Card p-4 md:p-5`, one per committee, `space-y-4` between): Header row: 40px
`bg-muted rounded-lg` `Users` tile + name `text-sm font-medium` + `StatusBadge` (Active /
Completed) + "Rs 30,000 / month · 12 months · 12 members" `text-xs text-muted-foreground`
("Open-ended" replaces "12 months" when `total_months` is null); right: payout chip when set
(`HandCoins` 14px + "Payout Mar 2027" `text-xs`, `bg-status-paid-bg text-status-paid-fg` if
payout month = current) + ⋯ (Edit, Mark completed, Delete). Row 2 (`grid grid-cols-2
md:grid-cols-4 gap-4 mt-4`, each cell label `text-xs text-muted-foreground` over value
`text-base font-semibold tabular-nums`): **Total paid** "Rs 120,000" / "4 of 12 months" ·
**Committed** "Rs 360,000" · **Remaining** "Rs 240,000" (floored at Rs 0) · **Next due** "10 Dec"
+ `StatusBadge size="sm"`. Open-ended committees show Committed and Remaining as "—" with the
hint "Set total months to track progress" (`text-xs text-muted-foreground`, US6.3 AC2). Row 3:
`ProgressBar tone="paid"` with caption "33%" — hidden when open-ended. Row 4: `Collapsible`
"Monthly payments" (`ChevronDown` rotates 180°, 150ms) — **open by default when there is one
active committee, collapsed otherwise**. Content: `ResponsiveTable` (ordering per §4.10) with
Period ("Nov 2026"), Due date, Amount, Status, Paid on, Actions ("Pay" + ⋯ "Mark as unpaid").
Rows are pre-created for all months when total months is known; open-ended committees get rows
through today + 3 months automatically (ARCHITECTURE §7.11) and a footer "Add next month"
outline button appends one more (US6.2 AC2). Completed committees (all rows paid, or marked
manually) move to an `Accordion` "Completed ({n})" with the collapsible closed. Mobile rows are
compact cards (56px).

**Pay (`sm`).** "Pay Nov 2026 contribution": summary box, Paid on (default today), Amount
(default monthly contribution), Notes → "Mark paid". Toast "Contribution paid · Rs 120,000
remaining".

**Form (`md`).** Name, Monthly contribution (default 30,000), Members + Total months (one row,
both optional; **Total months defaults to the Members value** once entered, still editable —
ARCHITECTURE §7.11), Start date + Due day (one row), Payout date (optional), Notes. Preview line
"12 months · total Rs 360,000 · ends Oct 2027" or "Open-ended · Rs 30,000 every month". Editing
the contribution shows the neutral `Alert`: "Only unpaid months change; paid months keep the
amount actually paid."

**Empty.** `EmptyState` `Users` "No committees" / "Track your monthly committee contributions and
payout month." / "Add committee".

### 5.12 Savings (`/savings`)

**Header.** "Savings" · description "Goals and contributions" · action "New goal"; FAB.

**Summary.** `Card`: Total saved (active goals, `text-xl font-semibold`) · This month
(`+Rs 15,000`, signed, `text-money-positive`) · Goals on track (count) — `grid-cols-3`.

**Goal tiles** (`grid-cols-1 md:grid-cols-2 xl:grid-cols-3`): Row 1: 40px circle in the goal
colour at 15% opacity (`bg-[color-mix(in_oklab,var(--goal)_15%,transparent)]`) with the goal icon
in the goal colour (icon from a fixed set: `PiggyBank`, `ShieldCheck`, `Plane`, `Car`, `Home`,
`GraduationCap`, `Smartphone`, `Gift`) + name `text-sm font-medium` + deadline chip `text-xs
text-muted-foreground` ("Jun 2027 · 7 months left"; `text-warning` under 1 month; overdue-fg
when past and not completed) + ⋯ (Edit, Withdraw, Mark completed, Archive, Delete). Row 2:
`Money` current `text-xl font-semibold` + "of Rs 300,000" muted. Row 3: `ProgressBar` in goal
colour, caption "40% · Rs 180,000 to go". Row 4: "Add money" (`outline sm`, 44px on touch) +
"History" (`ghost sm`). Completed: tile keeps colour, bar full, `StatusBadge completed` ("Completed",
neutral with `Check`), "Add money" hidden. Archived goals: `Accordion` "Archived ({n})".

**Contribution dialog (`sm`)** — "Add money to Emergency fund": segmented Deposit (default) /
Withdraw; Amount (autofocus; withdraw helper "Available: Rs 120,000", error "Cannot withdraw more
than the current amount"); Date (default today); Notes. Button "Add money" / "Withdraw". Toast
"Rs 10,000 added to Emergency fund". Helper text under the segmented control changes with the
mode: Deposit → "Recorded as a Savings expense for the month."; Withdraw → "Reduces the saved
amount only; no income or expense is recorded." (ARCHITECTURE §7.13).

**History (`ResponsiveDialog` `md`).** Table: Date, Type (`Badge secondary` Deposit/Withdrawal),
Amount (signed; withdrawals `text-money-negative`), Notes, ⋯ (Delete). Mobile: cards.

**Goal form (`md`).** Name, Target amount, Deadline (optional), Colour (`RadioGroup` of 8
swatches 32px `rounded-full` from `--chart-1..8`, selected = 2px ring offset; default
`--chart-6`), Icon (`RadioGroup` of the 8 icons, 40px tiles), Notes.

**Empty.** `EmptyState` `PiggyBank` "No savings goals" / "Set a target and track deposits toward
it." / "New goal".

### 5.13 Settings (`/settings`)

`max-w-[720px]`, stacked `Card`s with `CardHeader` (title `text-base font-semibold`, description
`text-sm text-muted-foreground`) and `CardContent space-y-4`; each card has its own footer with
a right-aligned "Save" (`default`, 36/44px) — switches and radio choices save immediately with a
toast and show no Save button.

1. **Profile** — Display name (Input), Email (read-only Input, `disabled`, helper "Managed by
   your sign-in"), Currency (read-only "PKR").
2. **Reminders** (`id="reminders"`, the target of the panel's footer link) — "Remind me before a
   due date" (`Input number min 1 max 14`, suffix "days", default 3; helper "Also controls the
   in-app reminders bell"), "Email reminders" `Switch` (helper "A daily digest of due and overdue
   items at about 08:00 PKT"). If the server has no email configured, the control is disabled with
   helper "Not configured on this deployment." (US9.1 AC3). _(Telegram was in this card at first
   build; removed 2026-11-29 by owner request.)_
3. **Categories** [Could — US9.4] — two `Tabs` (Expense / Income). List grouped by parent: parent
   row `text-sm font-medium` with its colour dot (Utilities shows the hatched square); child rows
   44px with icon + name + `Badge secondary` "System" (with `Lock` 12px, no edit/delete) or ⋯
   (Edit, Delete) for custom ones. "Add category" opens a `sm` dialog: Name, Parent (Select of
   expense parents), Icon, Colour (swatches). Delete on a custom category with entries is
   disabled with the tooltip/helper "Used by 14 entries — move or delete them first" (US9.4 AC2);
   otherwise ConfirmDialog "Delete category?".
4. **Appearance** — Theme segmented control: System (default) · Light · Dark (`next-themes`
   `setTheme`), saves instantly.
5. **Account** — "Sign out" (`outline`), "Sign out of all devices" (`outline`). No account deletion
   in v1 (note shown: "To delete your account, contact the app owner.").

---

## 6. State matrix (every screen)

| State | Appearance | Trigger |
|---|---|---|
| Default | As specified per screen | Data loaded |
| Hover (fine pointer) | Buttons: shadcn variant hover; rows: `bg-muted/40`; cards that are links: border `#d4d4d8` / `white/20` + `shadow-sm`; nav: `bg-sidebar-accent` | pointer over |
| Focus | 2px `ring-ring` + 2px offset on the element; cards as links ring the whole card | keyboard focus (`:focus-visible`) |
| Active / pressed | buttons `active:scale-[0.98]` on coarse pointers only; nav items `bg-accent` | pointer down |
| Selected | tabs: bottom border brand; chips: `bg-primary`; month: `bg-primary`; swatches: ring | choice made |
| Disabled | `opacity-50`, `cursor-not-allowed`, no hover change; disabled inputs keep label contrast | prop |
| Loading (page) | route skeleton under real header (§4.14) | navigation |
| Loading (filter) | existing content `opacity-60` + spinner by the picker | month/tab change |
| Loading (action) | button spinner + `aria-busy`; dialog inputs disabled; affected row `opacity-60` | submit |
| Empty | `EmptyState` with the copy in §5 | zero rows |
| Error (page) | `error.tsx` card (§3.6) | thrown in RSC |
| Error (widget) | inline row "Couldn't load · Retry" inside the card | failed fetch in a `Suspense` child |
| Error (form) | field messages + `Alert destructive` for non-field errors; focus moves to first invalid field | `ActionResult.ok === false` |
| Error (action) | toast error 6s with the message; UI unchanged | mutation failure |
| Success | dialog closes → toast (§4.16); new/updated row highlighted `bg-accent` fading over 150ms | mutation success |
| Overdue | `StatusBadge overdue` + relative date in overdue colour + amount in `text-money-negative` in summaries; no row tint, no animation | derived status |
| No permission / signed out | redirect to `/login` (middleware); unknown id → not-found card | auth |
| Offline | toast error "You're offline" on failed mutation; no special page | `navigator.onLine` false at submit |
| Database paused | `error.tsx` variant copy (§3.6) | connection error |

---

## 7. Responsive behaviour

| Breakpoint | Behaviour |
|---|---|
| **380px** (minimum) | Bottom nav 5 × 76px cells; page padding 16px; KPI tiles 2 columns (174px each — value `text-xl` fits "Rs 1,250,000"); all tables as cards; dialogs as drawers (`max-h-[92dvh]`); MonthPicker as a centred 44px row under the header, label "Nov 2026"; bell in the header; chips scroll horizontally; donut 200px with legend below; bar chart 240px; FAB present; header sticky 56px; tabs scroll; quick-add only via FAB sheet; form inputs 44px / 16px text. **Nothing wraps into a second line in the bottom nav; nothing overflows horizontally.** |
| **768px** | Sidebar icon rail 64px (labels in tooltips); content = viewport − 64; dialogs become centred modals (`md` 512px); tables appear (48px rows); tile grids 2 columns; KPI tiles still 2 columns (Savings spans both); page padding 24px; header non-sticky with buttons (36px); FAB removed; quick-add bar visible on Expenses; toasts bottom-right; donut legend below the chart; dashboard still single column. |
| **1024px** | Sidebar expandable 256px (default open, cookie persisted, `⌘/Ctrl+B`); dashboard 12-column grid (7/5 split); KPI tiles 5 columns (each ≈ 150–170px, value `text-2xl`); donut legend beside the chart; page padding 32px; tile grids still 2 columns; card-detail KPI row 4 columns. |
| **1440px** | Content capped at `max-w-[1200px]` and centred (with sidebar open: 1440 − 256 − 64 padding = 1120 → full width; with rail: 1200 cap applies); tile grids 3 columns from 1280px (`xl:`); nothing else changes — no new layout above 1200px content width. |

Orientation: landscape phones (≥ 640px wide but < 768) still use the mobile pattern; drawers cap
at `92dvh` so the handle remains reachable. Keyboard open on mobile: vaul repositions inputs; the
sticky footer stays above the keyboard.

---

## 8. Motion summary

See §2.6 for the full table. Non-negotiables: no motion longer than 300ms except the vaul sheet
(500ms, library default) and chart first-render (400ms); no number count-ups; no pulsing badges;
`prefers-reduced-motion` disables all travel and the skeleton pulse.

---

## 9. Accessibility checklist (QA gate)

1. Text contrast ≥ 4.5:1 everywhere (verified values in §2.2); UI boundaries ≥ 3:1 (progress
   fills, focus ring, bottom-nav icons, badge icons).
2. Every interactive element reachable by `Tab`, in reading order; `Esc` closes overlays; focus
   returns to the trigger.
3. 44px minimum on coarse pointers (global CSS rule), including table-row actions on mobile
   cards, bottom-nav cells, chevrons in MonthPicker, Eye/Upload icons.
4. Labels: every input has a `<label for>`; icon-only buttons have `aria-label`; `StatusBadge`
   text is real text (not `aria-hidden` icons only); charts have `aria-label` + table view.
5. Error handling: invalid fields `aria-invalid` + `aria-describedby`; focus jumps to the first
   invalid field on submit; non-field errors in a `role="alert"`.
6. Dialog titles via `DialogTitle` / `DrawerTitle` (never visually hidden on this product).
7. Colour-vision: statuses carry icon + label; chart palette validated for protan/deutan; donut
   legend lists amounts; bar chart has one colour.
8. Zoom: layout holds at 200% browser zoom on desktop (equivalent to the 768 rules); no fixed
   heights on text containers except skeletons.
9. Reduced motion respected (§2.6).
10. `lang="en"`, dates spelled with month names, money with the `Money` component only.

---

## 10. Handoff notes for the developer (easy to get wrong)

1. **Override shadcn's focus ring** (`ring-[3px] ring-ring/50`) to `ring-2 ring-ring
   ring-offset-2` in `button.tsx`, `input.tsx`, `select.tsx` and nav links — the translucent default
   does not reach 3:1.
2. **`--muted-foreground` is `#52525b` in light**, not the shadcn default `#71717a` — table
   headers on `bg-muted` would otherwise fail contrast.
3. **Money**: ASCII hyphen-minus (`-Rs 12,500`, matching CC1 AC3 exactly so QA string checks
   pass), `tabular-nums`, "Rs " prefix, no decimals for integers. Never format inline; always
   `<Money>`. Negative colour only when `tone="auto"`.
4. **Chart colours are bound to categories**, not to rank. Seed each system parent category's
   `color` with the hex from §5.3; Utilities = Rent's `--chart-2` plus the hatch pattern (a
   `pattern` flag derived from the slug is enough — no schema change). The donut reads the colour
   from the category, so Food is blue in every month, and segments must sum to the Expenses tile.
5. **Dashboard needs three payable queries**: overdue (any month, oldest first), upcoming (today
   … today + 30 inclusive, ascending) and the recurring-bills list for the selected month; the
   reminders bell reuses overdue + due-within-`reminderDays` from the same helpers so the panel,
   the badge and the cron digest never disagree.
6. **Single breakpoint**: `ResponsiveDialog`, `ResponsiveTable`, nav, FAB and header all switch
   at exactly 768px (`md`). Do not introduce a second switch point for any of them.
7. **Mobile inputs are 16px text** (`text-base`) to prevent iOS zoom; desktop 14px.
8. **Bottom-nav safe area**: `pb-[env(safe-area-inset-bottom)]` on the nav, matching bottom
   offset on page content, FAB and toasts; add `viewport-fit=cover` to the viewport meta.
9. **Coarse-pointer sizing** is a global CSS rule (`@media (pointer: coarse)`), not a width
   breakpoint — a touch laptop at 1440px still gets 44px targets.
10. **PDF preview**: iframe `onLoad` ends the spinner; 8s timeout and iOS Safari fall back to
    "Open PDF" in a new tab. The signed-URL redirect must set `Content-Disposition: inline`.
11. **Market fee row** in Record payment appears only when method = Market; the breakdown panel
    recomputes on every keystroke (`round(amount × pct / 100, 2)`), and the expense transaction
    equals the **total paid**, not the amount.
12. **Month changes keep old content visible** at 60% opacity with a spinner (`useTransition`),
    never a full skeleton — the skeleton is for first paint only.
13. **Skeleton shapes match the real cards** (§4.14) so nothing shifts on load; keep the real
    `PageHeader` in `loading.tsx`.
14. **Dirty forms**: closing a dialog with unsaved input asks "Discard changes?"; `Esc` and
    overlay click both route through this check.
15. **Theme**: `next-themes` with `attribute="class"`, `defaultTheme="system"`,
    `enableSystem`; add `suppressHydrationWarning` on `<html>`; chart tokens must be read via
    CSS variables (`var(--chart-1)`) so they flip with the class, not via JS constants.
16. **Statement PDF is a three-step save** (save row → direct upload to Storage with the signed
    token → confirm document); the button label and progress bar must reflect each step, and a
    failed upload leaves a saved statement with an `Upload` icon, not a half-open dialog with
    lost fields.
17. **Payable ordering comes from SQL** (`statusRankSql` then due date; paid rows descending) —
    do not re-sort on the client, and keep the status chips on every payable list.
18. **Archive before delete**: ⋯ menus list Deactivate / Close loan / Mark completed / Archive
    before Delete; the delete confirm must show real counts of children and expense transactions
    from a preview query, never a generic sentence.
19. **Payments tab on Expenses is read-only**: rows with `source_type` get an "Open" link to the
    source and no edit/delete affordance; the server also refuses such edits (ARCHITECTURE §7.5).
