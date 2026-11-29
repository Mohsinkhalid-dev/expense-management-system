# Expense Management System — Product Requirements

_Last updated: 2026-11-28 · Owner: product-manager · Status: draft, awaiting user confirmation of
scope and priorities_

Sources of truth: `docs/PLAN.md` (approved scope and phases) and `docs/ARCHITECTURE.md` (approved
data model and calculations). This document turns them into testable stories. It does not choose
technology (see ARCHITECTURE.md) and does not design screens (see the forthcoming `docs/DESIGN.md`).

All names, card numbers and amounts in this document are synthetic ("Test User", card ending 1234,
Rs 30,000). Never use real personal data in examples, seeds, fixtures or tests.

---

## 1. Objective

**Problem.** One person in Pakistan tracks salary, daily spending, rent, internet and mobile bills,
several bank credit cards (with PDF statements and market-agent payments that charge a fee), loan
EMIs, a monthly committee and savings goals across notebooks, bank apps and memory. Nothing answers
"what do I have left this month" or "what is due next" in one place, and overdue payments are
noticed late.

**Outcome.** One private, mobile-first web app where every rupee in and out is logged once, every
payable has a Paid / Unpaid / Overdue status that is always correct without manual upkeep, and the
dashboard answers, for any month:

1. How much came in, how much went out, how much is left?
2. What is due in the next 30 days, and what is already overdue?
3. How much do I owe on cards and loans, and how far along are my savings?

**Measurable success criteria for this release**

| # | Criterion | How it is verified |
|---|---|---|
| O1 | All 11 functional areas in the request are usable end to end on a 380 px phone and on a desktop | Functional QA walkthrough per feature |
| O2 | Every derived number matches the formulas in §4 exactly; zero open calculation defects at release | Functional QA calculation suite (examples in this doc) |
| O3 | No horizontal overflow on any page at 380, 390, 768, 1024 and 1440 px | UI QA responsive suite |
| O4 | Runs entirely on free tiers; every limit is documented in the README | Lead QA release check |
| O5 | Data of one account is never visible to another account | Functional QA security checks |

---

## 2. Scope

### In scope (this release)

- Private sign-in for one personal account (email + password); all data scoped to that account.
- Income: salary and other sources with monthly summary.
- Expenses by category: Food (Breakfast, Lunch, Dinner, Snacks), Travel (Bus Tickets, InDrive,
  Local Transportation), Fuel (Bike Fuel, Car Fuel), Other; monthly totals.
- Bills: Rent (Hostel Rent, House Rent), Home Internet Bill, Mobile Package; paid / unpaid /
  overdue; copy recurring bills to next month.
- Credit cards for Pakistani banks with automatic logo and fallback, monthly statements with PDF
  upload and preview, payments with configurable market fee (1–5 %), outstanding auto-update.
- Loans & EMI (bank, personal, other) with installment schedule, mark paid, remaining balance.
- Committee with editable monthly contribution (default Rs 30,000), monthly tracking, totals.
- Savings goals with contributions, remaining amount, progress percentage and visual progress.
- Dashboard: KPI tiles, upcoming payments, recurring expenses, paid / unpaid / overdue summary,
  expense breakdown and trend charts, month + year filter with history.
- Reminders (Should, per PLAN.md Phase 8): in-app reminders panel, daily digest by email when
  configured, settings page.
- Fully responsive from 380 px: no horizontal overflow, tables adapt, bottom sheets on mobile and
  modals on desktop.
- Free technologies only, with free-tier limits documented.

### Out of scope — Won't (this release)

- Budgets or spending limits per category.
- Multi-currency; anything other than PKR.
- Sharing, household / multi-user collaboration, roles.
- Bank or card synchronisation, statement import / OCR, receipt scanning.
- SMS reminders (no free SMS gateway in Pakistan) and real-time push notifications.
- Native mobile apps (iOS / Android); the web app is responsive instead.
- Data export / import (CSV, Excel), reports beyond the dashboard, printing.
- Automatic posting of credit card annual fees or interest; investment tracking.
- Automatic recurring creation of expenses other than "copy bills to next month".

---

## 3. Definitions

| Term | Meaning |
|---|---|
| Today | The current calendar date in Pakistan time (Asia/Karachi), never UTC. |
| Month | A calendar month in Asia/Karachi. The "selected month" is what the month/year filter shows. |
| Transaction | One income or expense entry with amount, date, category and description. |
| Payable | Anything with a due date and a status: a bill, a credit card statement, a loan installment, a committee payment. |
| Status | Paid, Unpaid or Overdue. Only Paid / Unpaid are stored; Overdue is always derived (CC3). |
| Payment | The act of marking a payable paid with an amount and a date. Every payment creates exactly one expense transaction (CC4). |
| Market payment | Paying a credit card bill through a market agent who charges a percentage fee on the amount paid. |
| Outstanding | The amount currently owed on a credit card. |
| Remaining balance | Monthly income minus monthly expenses for the selected month. |

---

## 4. Cross-cutting requirements (apply to every module)

Each story in §5 inherits these. QA tests them once per module, not once per story.

### CC1 — Money and currency  [Must]

- AC1: Given any amount field, when the user enters 0, a negative number, blanks or non-numeric
  text, then a field error is shown and nothing is saved. Amounts must be greater than 0.
- AC2: Given an amount of 1250000, when displayed anywhere, then it reads "Rs 1,250,000"; given
  1250.5, then "Rs 1,250.50" (decimals shown only when non-zero; at most two decimals).
- AC3: Given any derived value that is negative (e.g. remaining balance), when displayed, then it
  shows a leading minus sign ("-Rs 12,000") and is visually distinct from positive values (the
  designer decides how).
- AC4: Currency is always PKR; there is no currency selector anywhere.

### CC2 — Dates and time zone  [Must]

- AC1: Given the server clock reads 2026-11-28 23:30 UTC (which is 2026-11-29 04:30 in Karachi),
  when the app computes "today", then today is 2026-11-29.
- AC2: Given the user opens any page with a month/year filter, when no month is chosen, then the
  filter defaults to the current month in Asia/Karachi.
- AC3: Date inputs accept a calendar date only; no time of day is entered or shown anywhere.
- AC4: Given the month/year filter, when the user opens it, then at least the previous 24 months
  are selectable and any month with no records shows an empty state instead of an error.

### CC3 — Status derivation (Paid / Unpaid / Overdue)  [Must]

- AC1: Given a payable stored as paid, when displayed, then status is "Paid" regardless of due date.
- AC2: Given a payable stored as unpaid with due date earlier than today, when displayed, then
  status is "Overdue".
- AC3: Given a payable stored as unpaid with due date equal to or later than today, when displayed,
  then status is "Unpaid" (a payable due today is Unpaid, not Overdue).
- AC4: Given an unpaid payable due 2026-11-27, when viewed on 2026-11-27 it shows "Unpaid", and
  when viewed on 2026-11-28 it shows "Overdue" with no user action and no stored data change.
- AC5: The same three labels appear in every list, details view, dashboard summary and reminder.

### CC4 — Every payment creates one expense transaction  [Must]

- AC1: Given a payable, when it is marked paid with amount X on date D, then exactly one expense
  transaction of X (for card payments: X plus the fee, see US4.6) dated D exists in the matching
  system category (bill category, credit-card-payment, loan-installment, committee-contribution,
  savings-transfer) and appears in the Expenses totals and Dashboard for D's month.
- AC2: Given a paid payable, when it is un-paid, then its transaction is removed, any balance it
  changed is restored, and the status is again Unpaid or Overdue per CC3.
- AC3: Given a transaction linked to a payable, when shown in the Expenses list, then it displays its
  source (e.g. "Card payment — HBL ····1234") and cannot be edited or deleted from the Expenses
  list; the user is pointed to the source record instead.
- AC4: Given a payable is deleted, when the deletion completes, then its linked transaction is also
  deleted and balances are restored.

### CC5 — Forms and validation  [Must]

- AC1: Given a create/edit form, when a required field is empty or invalid, then the error appears
  next to that field and the form is not submitted.
- AC2: Given a valid form, when submitted, then the submit control is disabled while saving, a
  success message is shown, the dialog closes and the list updates without a manual page refresh.
- AC3: Given the server rejects a submission (validation or failure), when the response arrives,
  then an error message is shown, the form stays open and the entered values are preserved.
- AC4: Given a request that bypasses the browser form (e.g. a crafted request with amount −5),
  when it reaches the server, then it is rejected with the same rules as the client.

### CC6 — Lists, filters, empty states and deletion  [Must]

- AC1: Transaction lists (income, expenses, contributions, payments) are ordered newest first;
  payable lists are ordered by due date ascending with Overdue items first.
- AC2: Given a list with no records, when displayed, then an empty state with a short message and
  the primary "Add" action is shown.
- AC3: Given a delete action, when triggered, then a confirmation is required and the confirmation
  states what else will be removed (e.g. "This also deletes 12 installments and their payments").
- AC4: Given a parent record is deleted (card, loan, committee, goal), when confirmed, then all its
  child records (statements, payments, installments, contributions, documents) are deleted and
  their transactions removed.

### CC7 — Responsive behaviour  [Must]

Test widths: 380, 390, 768, 1024 and 1440 px, portrait and landscape where applicable.

- AC1: Given any page at 380 px width, when fully loaded and scrolled, then the page body never
  scrolls horizontally (document scroll width equals viewport width); wide content (tables, charts,
  PDF preview) scrolls only inside its own container.
- AC2: Given a viewport narrower than 768 px, when the app shell renders, then primary navigation is
  a bottom navigation bar and no sidebar is shown; every section is reachable within two taps.
- AC3: Given a viewport of 768 px or wider, when the app shell renders, then a sidebar navigation is
  shown and the bottom bar is hidden.
- AC4: Given a viewport narrower than 768 px, when any create/edit/confirm/preview dialog opens,
  then it opens as a bottom sheet anchored to the bottom edge, can be dismissed by swipe-down or a
  close control, and its content scrolls inside the sheet without scrolling the page behind it.
- AC5: Given a viewport of 768 px or wider, when the same dialog opens, then it opens as a centred
  modal.
- AC6: Given a viewport narrower than 768 px, when a data table renders, then it renders as a
  stacked card list showing the same fields and actions; at 768 px and wider it renders as a table.
- AC7: Given a viewport of 1024 px or wider, when the dashboard renders, then KPI tiles and charts
  use a multi-column layout; below 768 px they stack in one column.
- AC8: Given any viewport, when the window is resized, then charts resize to their container and
  never overflow it.
- AC9: Given a touch device, when interacting, then every tap target (buttons, nav items, row
  actions, eye icon) is at least 44 × 44 px.
- AC10: Given any page, when text zoom is 200 % at 1024 px, then no content is clipped or hidden.

### CC8 — Security and data scoping  [Must]

- AC1: Given a signed-out visitor, when any app page or data route is requested, then the visitor
  is redirected to the login page and no data is returned.
- AC2: Given two accounts A and B, when B requests any record, list, details URL or PDF belonging
  to A (including by guessing the URL or id), then B receives "not found" and no data of A.
- AC3: Given a PDF preview link, when it is opened after its expiry window, then access is denied
  and the user must reopen the preview from the app.
- AC4: Given the deployed app, when the browser bundle is inspected, then it contains no database
  connection string, cron secret, or email token.

---

## 5. Features and stories

Story IDs are stable; reference them in commits, test cases and bug reports.

### F0 — Account and application shell  [Must]

**US0.1** As the user I want to sign up and sign in with email and password so that my financial
data is private.
- AC1: Given the sign-up form, when I submit a valid email and a password of at least 8 characters,
  then an account is created and I am signed in (or asked to confirm my email if confirmation is on).
- AC2: Given the sign-in form, when I enter a wrong password, then a generic "invalid email or
  password" message is shown and no hint reveals whether the email exists.
- AC3: Given I am signed in, when I choose "Sign out", then I am returned to the login page and the
  back button does not reveal any app data.
- AC4: Given my first sign-in, when the app loads, then my profile is created and the system
  categories listed in ARCHITECTURE.md §4 exist for me; signing in again does not duplicate them.

**US0.2** As the user I want a consistent app shell so that I can reach every section quickly on
phone and desktop.
- AC1: Given I am signed in, when the shell renders, then navigation offers Dashboard, Income,
  Expenses, Bills, Credit Cards, Loans, Committee, Savings and Settings.
- AC2: Given the current section, when the shell renders, then that section is visibly highlighted
  in the navigation and the page shows a title.
- AC3: CC7 AC2, AC3 apply (bottom navigation below 768 px, sidebar at 768 px and above).

**US0.3** As the user I want shared building blocks to behave the same everywhere so that the app is
predictable.
- AC1: Status badges (CC3), money format (CC1), dates (CC2), dialogs and tables (CC7), toasts and
  confirmations (CC5, CC6) and empty states (CC6) behave identically in every module.
- AC2: Given a bank is selected anywhere, when its logo cannot be loaded, then the fallback monogram
  described in US4.1 is shown instead of a broken-image icon.

### F1 — Income  [Must]

**US1.1** As the user I want to record salary and other income so that my monthly income is known.
- AC1: Given the Income page, when I add an entry with source (Salary or Other income), amount,
  date received and optional description, then it appears in the list with those values.
- AC2: Given an entry with source "Other income", when I leave the description empty, then the form
  asks for a description (so that non-salary income is identifiable).
- AC3: Given an entry dated 2026-11-25, when I view November 2026, then it is listed; when I view
  October 2026, then it is not.

**US1.2** As the user I want to edit or delete an income entry so that mistakes can be corrected.
- AC1: Given an existing entry, when I edit amount or date and save, then the list and the monthly
  total update immediately.
- AC2: Given an existing entry, when I delete it and confirm, then it is removed and the monthly
  total decreases by its amount.

**US1.3** As the user I want a monthly income summary so that I know what came in.
- AC1: Given entries Salary Rs 150,000 and Other income Rs 10,000 in November 2026, when I view
  November 2026, then the summary shows Total income Rs 160,000 with Salary Rs 150,000 and Other
  Rs 10,000.
- AC2: Given the month/year filter, when I change it, then the list and summary show only that
  month (CC2).

### F2 — Expenses: Food, Travel, Fuel, Other  [Must]

**US2.1** As the user I want to log daily food expenses by meal so that I can see what I spend on
food each month.
- AC1: Given the Expenses page, Food tab, when I add an entry with sub-category (Breakfast, Lunch,
  Dinner or Snacks), amount, date (default today) and optional description, then it appears in the
  Food list for that date.
- AC2: Given several entries on the same day, when the Food tab renders, then entries are grouped
  by day with a daily subtotal.
- AC3: Given Breakfast Rs 300, Lunch Rs 600, Dinner Rs 800 and Snacks Rs 200 in the selected month,
  when the tab renders, then it shows Food total Rs 1,900 and per-sub-category totals.

**US2.2** As the user I want to log travel expenses so that bus, InDrive and local transport costs
are tracked.
- AC1: Given the Travel tab, when I add an entry with sub-category (Bus Tickets, InDrive, Local
  Transportation), date, amount and description, then it appears in the list and in the monthly
  Travel total.

**US2.3** As the user I want to log fuel expenses so that bike and car fuel are tracked.
- AC1: Given the Fuel tab, when I add an entry with sub-category (Bike Fuel, Car Fuel), amount,
  date and optional notes, then it appears in the list and in the monthly Fuel total.

**US2.4** As the user I want to log any other expense so that nothing is left untracked.
- AC1: Given the Other tab, when I add an entry with amount, date and description, then it appears
  in the Other list and monthly total.

**US2.5** As the user I want monthly totals per category so that I know where money goes.
- AC1: Given the month/year filter, when I change it, then every tab shows only that month's
  entries and totals (CC2).
- AC2: Given entries in the selected month, when the Expenses page renders, then each tab label or
  header shows that category's monthly total, and the page shows the overall monthly expense total
  that includes transactions created by payments (CC4), e.g. rent, card payments, installments.
- AC3: Given the monthly expense total on the Expenses page and the "Monthly expenses" tile on the
  Dashboard for the same month, when compared, then they are equal.

**US2.6** As the user I want to edit or delete an expense so that mistakes can be corrected.
- AC1: Given a manually entered expense, when I edit or delete it, then lists and totals update
  immediately.
- AC2: Given an expense created by a payment, when I open it, then CC4 AC3 applies (read-only,
  points to the source).

### F3 — Bills: Rent, Home Internet, Mobile Package  [Must]

**US3.1** As the user I want to add a rent bill so that hostel or house rent is tracked monthly.
- AC1: Given the Bills page, when I add a bill with category Hostel Rent or House Rent, amount, due
  date and optional notes, then it appears in the list for the month of its due date with status
  Unpaid (or Overdue per CC3).
- AC2: Given both Hostel Rent and House Rent exist in the same month, when the list renders, then
  both are shown; there is no limit of one rent per month.

**US3.2** As the user I want to add internet and mobile bills so that provider bills are tracked.
- AC1: Given the Bills page, when I add a bill with category Home Internet Bill or Mobile Package,
  provider name (e.g. "PTCL", "Jazz"), amount, billing date, due date and optional notes, then it
  appears in the list with those values.
- AC2: Given a billing date later than the due date, when I submit, then a field error prevents
  saving.

**US3.3** As the user I want to mark a bill paid or unpaid so that status and expenses stay correct.
- AC1: Given an unpaid bill of Rs 25,000 due 2026-11-05, when I mark it paid with payment date
  2026-11-03 (default today) and amount defaulting to Rs 25,000, then status becomes Paid, the
  payment date is shown, and an expense transaction of Rs 25,000 dated 2026-11-03 exists in the
  bill's category (CC4).
- AC2: Given the paid amount differs from the bill amount (e.g. Rs 24,500 after a discount), when I
  save, then the transaction uses the paid amount and the bill shows both amounts.
- AC3: Given a paid bill, when I mark it unpaid, then the transaction is removed and the status is
  Unpaid or Overdue per CC3.

**US3.4** As the user I want to see all bills for a month with their statuses so that I know what is
left to pay.
- AC1: Given the month/year filter, when I select a month, then only bills whose due date is in
  that month are listed, grouped or filterable by category (Rent, Internet, Mobile).
- AC2: Given bills Rs 25,000 Paid, Rs 3,500 Unpaid and Rs 1,200 Overdue in the selected month,
  when the page renders, then it shows Paid Rs 25,000 (1), Unpaid Rs 3,500 (1), Overdue Rs 1,200
  (1) and Total Rs 29,700.

**US3.5** As the user I want to copy this month's recurring bills to next month so that I do not
re-enter rent and subscriptions.  [Should]
- AC1: Given bills flagged recurring in the selected month, when I choose "Copy to next month",
  then for each one a new bill is created in the next month with billing and due dates shifted by
  exactly one month (day clamped to the last day of the shorter month), same amount and provider,
  status Unpaid and no payment data.
- AC2: Given a bill with the same category and title already exists in the next month, when I copy,
  then that bill is skipped and the result message states how many were created and how many
  skipped.
- AC3: Given no recurring bills in the selected month, when I choose the action, then a message says
  there is nothing to copy and nothing is created.

**US3.6** As the user I want to edit or delete a bill so that mistakes can be corrected.
- AC1: Given an existing bill, when I edit amount, dates, provider or recurring flag, then the list
  and summaries update.
- AC2: Given a paid bill, when I delete it and confirm, then its transaction is also removed (CC4).

### F4 — Credit cards  [Must]

**US4.1** As the user I want to add a credit card with its bank logo so that each card is
recognisable.
- AC1: Given the Credit Cards page, when I add a card, then I can choose the bank from a list that
  contains at least Bank Alfalah, Faysal Bank, Bank of Punjab, JS Bank, UBL, Meezan Bank, HBL, MCB
  and "Other" (with a free-text bank name).
- AC2: Given the add form, when I fill last four digits (exactly 4 digits), cardholder name (e.g.
  "Test User"), credit limit (> 0), current outstanding balance (0 or more), billing day (1–31),
  payment due day (1–31), annual fee (0 or more) and market fee percentage (1.00–5.00, default
  2.00), then the card is created and listed.
- AC3: Given a market fee percentage of 0.5 or 6, when I submit, then a field error prevents saving.
- AC4: Given a bank is selected, when the card renders, then the bank's logo is shown; if the logo
  cannot be loaded (no local file, image host blocked or offline), then a monogram of the bank's
  initials in that bank's brand colour is shown in the same space and layout, never a broken image.
- AC5: Given the card list or any card reference, when rendered, then the number is shown as
  "···· 1234" and never more than the last four digits.

**US4.2** As the user I want to see all my cards with their key numbers so that I know my exposure.
- AC1: Given cards exist, when the list renders, then each card shows bank logo, bank name,
  "···· 1234", cardholder, outstanding balance, credit limit, utilisation percentage and billing /
  due day.
- AC2: Given limit Rs 200,000 and outstanding Rs 30,000, when rendered, then utilisation shows 15 %
  and available credit Rs 170,000; given outstanding greater than limit, then utilisation shows the
  real value above 100 % and available credit shows Rs 0.
- AC3: Given the list header, when rendered, then it shows Total outstanding = sum of outstanding of
  all active cards, equal to the Dashboard "Credit card outstanding" tile.

**US4.3** As the user I want a card details page so that statements, payments and documents for one
card are in one place.
- AC1: Given a card, when I open its details, then I see the header (logo, bank, ···· 1234,
  cardholder), limit, outstanding, available credit, utilisation, annual fee, market fee %, billing
  day, due day, and three sections: Statements, Payments, Documents.
- AC2: Given the Documents section, when rendered, then it lists every PDF attached to this card's
  statements with file name, size, statement period and an eye icon (US4.5).

**US4.4** As the user I want to record each monthly statement and attach its PDF so that bills are
tracked and the original is kept.
- AC1: Given a card, when I add a statement with period month and year, statement date, due date,
  total due (> 0), optional minimum due and optional PDF, then it appears in the Statements list with
  status Unpaid (or Overdue per CC3).
- AC2: Given the card's billing day 5 and due day 25, when I pick period November 2026, then
  statement date defaults to 2026-11-05 and due date to 2026-11-25, both editable; a day that does
  not exist in the month (e.g. 31 in April) defaults to the last day of that month.
- AC3: Given a statement already exists for November 2026 on this card, when I try to add another
  for the same period, then a field error prevents saving.
- AC4: Given "Update card outstanding balance to this statement's total due" is left checked
  (default), when the statement is saved with total due Rs 80,000, then the card's outstanding
  becomes Rs 80,000; when unchecked, outstanding is unchanged.
- AC5: Given the PDF field, when I choose a file that is not a PDF or is larger than 10 MB, then an
  error is shown and nothing is uploaded; when I choose a valid PDF, then upload progress or a busy
  state is visible and, on success, the file name and size are shown on the statement.
- AC6: Given a statement with a PDF, when I replace or remove the file, then the old file is no
  longer accessible and the statement shows the new state.

**US4.5** As the user I want an eye icon that previews the statement PDF so that I can check a bill
without downloading it.
- AC1: Given a statement or document with a PDF, when I activate the eye icon, then a preview opens
  (modal at 768 px and wider, bottom sheet or full-screen sheet below 768 px) showing the PDF
  inline with the file name, a close control, and an "Open in new tab" option.
- AC2: Given a mobile browser that cannot render PDFs inline, when the preview opens, then the
  sheet shows a clear "Open in new tab" action instead of a blank area.
- AC3: Given the preview is open, when I close it, then I return to the same place on the details
  page.
- AC4: CC8 AC2, AC3 apply (only the owner can open it; links expire).

**US4.6** As the user I want to record a card payment with its method so that the market fee is
calculated automatically.
- AC1: Given a card, when I add a payment, then I enter amount (> 0), payment date (default today),
  method (Bank transfer, Market, Cash, Other), optionally link it to an unpaid statement (defaults
  to the oldest unpaid statement), and notes.
- AC2: Given method Market, when the form renders, then the fee percentage is pre-filled from the
  card's market fee % (editable within 1.00–5.00) and the fee amount and total cost are shown live
  before submitting; given any other method, then the fee fields are hidden and fee is 0.
- AC3: Given amount Rs 50,000 and method Market at 2.5 %, when saved, then fee = Rs 1,250, total
  paid = Rs 51,250, and one expense transaction of Rs 51,250 dated the payment date exists in
  credit-card-payment (CC4).
- AC4: Given amount Rs 12,345 and method Market at 3 %, when saved, then fee = Rs 370.35; given
  Rs 10,001 at 1.25 %, then fee = Rs 125.01 (rounded to two decimals, half up).
- AC5: Given amount Rs 50,000 and method Bank transfer, when saved, then fee = Rs 0, total paid =
  Rs 50,000 and the transaction is Rs 50,000.
- AC6: Given the Payments section, when rendered, then each payment shows date, amount, method, fee
  %, fee amount, total paid and linked statement period.

**US4.7** As the user I want the outstanding balance and statement status to update automatically
when I pay so that I never maintain them by hand.
- AC1: Given outstanding Rs 80,000, when a payment of Rs 50,000 is saved (any method; the fee is
  not deducted from outstanding), then outstanding becomes Rs 30,000.
- AC2: Given outstanding Rs 30,000, when a payment of Rs 40,000 is saved, then outstanding becomes
  Rs 0 (never negative).
- AC3: Given a statement with total due Rs 80,000 and linked payments summing to Rs 50,000, when
  rendered, then its status is Unpaid or Overdue per CC3; when linked payments reach Rs 80,000 or
  more, then its status is Paid and the paid date is the last payment date.
- AC4: Given a payment is deleted, when confirmed, then outstanding increases by its amount, its
  transaction is removed, and the linked statement returns to Unpaid/Overdue if the remaining
  payments no longer cover total due.
- AC5: Given a card's outstanding is edited manually (e.g. new purchases), when saved, then no
  transaction is created.

**US4.8** As the user I want to edit, deactivate or delete a card so that old cards do not clutter
totals.
- AC1: Given a card, when I edit bank, digits, name, limit, outstanding, days, annual fee or market
  fee %, then the change is reflected on the list and details; changing the market fee % does not
  alter already-saved payments.
- AC2: Given a card marked inactive, when the Dashboard and card list totals are computed, then its
  outstanding is excluded and the card is shown in an "inactive" group or filter.
- AC3: Given a card is deleted and confirmed, when the deletion completes, then its statements,
  payments, documents (files included) and linked transactions are removed (CC6 AC4).

### F5 — Loans and EMI  [Must]

**US5.1** As the user I want to add a loan with its installment schedule so that every EMI has a due
date.
- AC1: Given the Loans page, when I add a loan with lender name, loan type (Bank, Personal, Other),
  optional title, principal (> 0), monthly installment (> 0), installment day (1–31), start date,
  optional total installments and notes, then the loan is created with remaining balance = principal
  and status Active.
- AC2: Given total installments is empty, when saved, then it is derived as ceiling(principal ÷
  installment): principal Rs 100,000 and installment Rs 30,000 give 4 installments.
- AC3: Given the schedule is generated, when viewed, then installment #1 is due on the installment
  day in the start month if that date is on or after the start date, otherwise in the following
  month; subsequent installments are one month apart, day clamped to the month length. Example:
  start 2026-11-10, day 5 gives #1 on 2026-12-05; start 2026-11-01, day 5 gives #1 on 2026-11-05.
- AC4: Given the schedule amounts, when summed, then they equal the principal: with Rs 100,000 and
  Rs 30,000 the amounts are 30,000, 30,000, 30,000 and 10,000.

**US5.2** As the user I want to see each loan and its installments with statuses so that I know what
is due.
- AC1: Given loans exist, when the list renders, then each shows lender, type, installment amount,
  remaining balance, next due date (earliest unpaid installment) and status (Active / Closed).
- AC2: Given a loan's details, when rendered, then the installment table shows number, due date,
  amount, status (CC3), paid date and paid amount, ordered by installment number.

**US5.3** As the user I want to mark an installment paid or unpaid so that the remaining balance is
always correct.
- AC1: Given an unpaid installment of Rs 25,000 on a loan with remaining Rs 300,000, when I mark it
  paid with payment date (default today) and amount (default Rs 25,000), then status is Paid,
  remaining becomes Rs 275,000 and an expense transaction of Rs 25,000 exists in loan-installment
  (CC4).
- AC2: Given a paid amount different from the installment amount (partial or extra), when saved,
  then remaining decreases by the paid amount, never below Rs 0.
- AC3: Given a paid installment, when I mark it unpaid, then remaining increases by the paid amount
  and the transaction is removed.
- AC4: Given an unpaid installment whose due date is in the past, when rendered, then it shows
  Overdue (CC3) without any user action.

**US5.4** As the user I want loans to close automatically and to be editable so that finished loans
stop appearing as due.
- AC1: Given all installments are paid, or remaining balance reaches Rs 0, when the last payment is
  saved, then the loan status becomes Closed and it no longer contributes to upcoming payments.
- AC2: Given a closed loan, when an installment is marked unpaid, then the loan returns to Active.
- AC3: Given a loan with no paid installments, when I edit principal, installment amount, day, start
  date or total installments, then the schedule is regenerated; once any installment is paid, those
  fields are locked and only lender, type, title and notes can be edited.
- AC4: Given a loan is deleted and confirmed, then its installments and their transactions are
  removed (CC6 AC4).

**US5.5** As the user I want bank loans to carry the bank, the borrower and the plan length so that a
loan reads like the bank's own plan and I can see what is left.  _(Owner request, 2026-11-29)_
- AC1: Given loan type **Bank loan**, when I open the form, then a searchable **Bank** dropdown
  appears with the same bank list and logos as Credit cards; picking a bank fills **Lender name**
  (which stays editable). For Personal / Other the dropdown is hidden.
- AC2: Given the form, then it has a **Borrower name** (pre-filled with my profile name) and the
  amount fields are labelled **Financed amount**, **Total payable** and **Monthly installment (EMI)**.
- AC3: Given I enter the **Plan length** as years + months, then the number of installments is
  years × 12 + months, and the EMI is suggested as total payable ÷ installments until I type my own.
- AC4: Given the form, then read-only **Remaining balance** (total payable − paid so far) and
  **Months remaining** (installments still unpaid) are shown; on the loan card the bank logo and the
  borrower appear next to the lender.

**US5.7** As the user I want to note the advance I paid on an installment purchase so that the
loan reflects the full cost of the item.  _(Owner request, 2026-11-29)_
- AC1: Given loan type **Other installment**, when I open the form, then an **Advance amount**
  field appears beside Financed amount and a read-only **Total cost** (advance + total payable)
  beside Total payable; the fields are laid out two per row with short single-line hints.
- AC2: Given an advance is saved, then it is shown on the loan detail page as "advance Rs X paid up
  front"; it does not change the installments, the remaining balance or the transactions.

**US5.6** As the user I want a loan from a friend to be just who, how much and when, with each
repayment logged as I make it, so that I am not forced into an installment plan.  _(Owner request, 2026-11-29)_
- AC1: Given loan type **Personal loan**, when I open the form, then only **Friend name**, **Loan
  amount**, **Date taken** and **Notes** are shown; bank, borrower, title, total payable, plan
  length, EMI, installment day and the schedule preview are hidden and no schedule is generated.
- AC2: Given a personal loan's detail page, then it shows **Remaining balance**, **Paid so far**
  (with the number of payments), **Loan amount** (with the date taken) and **Last payment**, and a
  **Payments made** list (date, amount, note) instead of the installment schedule.
- AC3: Given I click **Record payment** and enter an amount and date, then a payment row and an
  expense are created, the remaining balance drops by that amount, and the loan closes
  automatically when the balance reaches zero. An amount above the remaining balance is refused.
- AC4: Given a recorded payment, when I remove it, then the row and its expense are deleted and the
  remaining balance goes back up. When editing the loan, **Paid so far** and **Remaining balance**
  are shown read-only and the recorded payments are kept.

### F6 — Committee  [Must]

**US6.1** As the user I want to set up a committee with a monthly contribution so that my monthly
commitment is tracked.
- AC1: Given the Committee page, when I add a committee, then monthly contribution is pre-filled
  with Rs 30,000 and editable; I also enter name, start date, due day (1–31), optional total months,
  optional members count, optional payout date and notes.
- AC2: Given the committee is saved, when viewed, then it shows status Active and the values
  entered.

**US6.2** As the user I want one row per month that I can mark paid so that I know which months are
done.
- AC1: Given total months 12 and start date 2026-11-01 with due day 10, when the committee is
  created, then 12 monthly rows exist from November 2026 to October 2027, each due on the 10th of
  its month (day clamped to month length), amount Rs 30,000, status Unpaid or Overdue per CC3.
- AC2: Given total months is empty, when the committee is viewed, then rows exist from the start
  month through the current month and a new row appears automatically each month; the user can also
  add the next month's row manually.
- AC3: Given an unpaid row, when I mark it paid with paid date (default today) and amount (default
  the contribution), then status is Paid and an expense transaction of that amount exists in
  committee-contribution (CC4); marking it unpaid reverses this.
- AC4: Given the monthly contribution is changed from Rs 30,000 to Rs 35,000, when saved, then only
  unpaid rows change to Rs 35,000; paid rows keep the amount actually paid.

**US6.3** As the user I want totals so that I know how much I have paid and how much is left.
- AC1: Given contribution Rs 30,000, total months 12 and 4 rows paid in full, when rendered, then
  Total paid = Rs 120,000, Total committed = Rs 360,000, Remaining = Rs 240,000, Months paid = 4 of
  12, Progress = 33 %.
- AC2: Given total months is empty, when rendered, then Total paid is shown and Remaining and
  Progress show "—" with a hint to set total months.
- AC3: Given remaining would be negative (paid more than committed), when rendered, then Remaining
  shows Rs 0.
- AC4: Given all rows are paid (total months set), when the last is marked paid, then status becomes
  Completed; the user can also mark a committee Completed manually.

**US6.4** As the user I want to edit or delete a committee so that mistakes can be corrected.
- AC1: Given an existing committee, when I edit name, due day, total months, members, payout date or
  notes, then rows are added or removed to match the new total months without touching paid rows.
- AC2: Given a committee is deleted and confirmed, then its rows and their transactions are removed
  (CC6 AC4).

### F7 — Savings  [Must]

**US7.1** As the user I want to create savings goals so that I know what I am saving for.
- AC1: Given the Savings page, when I add a goal with name, target amount (> 0), optional deadline
  and notes, then it appears with saved Rs 0, remaining = target, progress 0 %.

**US7.2** As the user I want to add deposits and withdrawals so that the saved amount is accurate.
- AC1: Given a goal, when I add a deposit with amount, contribution date (default today) and notes,
  then it appears in the goal's contribution list and an expense transaction of that amount dated
  that day exists in savings-transfer (CC4).
- AC2: Given a goal with saved Rs 100,000, when I add a withdrawal of Rs 20,000, then saved becomes
  Rs 80,000 and no income transaction is created; when I try to withdraw Rs 120,000, then a field
  error prevents saving (cannot withdraw more than saved).
- AC3: Given a deposit is deleted, when confirmed, then its transaction is removed and the saved
  amount decreases.

**US7.3** As the user I want to see progress for each goal so that I stay motivated.
- AC1: Given target Rs 500,000, deposits Rs 120,000 and withdrawals Rs 20,000, when rendered, then
  Saved = Rs 100,000, Remaining = Rs 400,000, Progress = 20 % and a progress bar filled to 20 %.
- AC2: Given saved Rs 550,000 against target Rs 500,000, when rendered, then Progress shows 100 %
  (capped), Remaining Rs 0 and the goal is badged Completed.
- AC3: Given several goals, when the page header renders, then Total savings = sum of saved across
  all goals (excluding archived), equal to the Dashboard "Total savings" tile.
- AC4: Progress is rounded to a whole number for display; the bar width reflects the same value.

**US7.4** As the user I want to edit, archive or delete a goal so that the list stays relevant.
- AC1: Given a goal, when I edit name, target or deadline, then remaining and progress recompute.
- AC2: Given a goal is archived, then it is hidden from the default list and excluded from Total
  savings, and can be unarchived.
- AC3: Given a goal is deleted and confirmed, then its contributions and their transactions are
  removed (CC6 AC4).

### F8 — Dashboard  [Must]

**US8.1** As the user I want KPI tiles so that I see my month at a glance.
- AC1: Given the selected month has income transactions totalling Rs 160,000 and expense
  transactions totalling Rs 92,500 (manual expenses plus payment-created ones), when the dashboard
  renders, then tiles show Monthly income Rs 160,000, Monthly expenses Rs 92,500 and Remaining
  balance Rs 67,500.
- AC2: Given expenses exceed income (Rs 170,000 vs Rs 160,000), when rendered, then Remaining
  balance shows -Rs 10,000 per CC1 AC3.
- AC3: Given active cards with outstanding Rs 30,000 and Rs 45,000 and one inactive card with
  Rs 5,000, when rendered, then Credit card outstanding = Rs 75,000.
- AC4: Given the Total savings tile, when rendered, then it equals US7.3 AC3.
- AC5: Given a past month is selected, when rendered, then income, expenses and remaining are for
  that month, while Credit card outstanding and Total savings show current balances and are
  labelled as current.

**US8.2** As the user I want to see upcoming payments so that nothing is missed.
- AC1: Given today 2026-11-28, when the Upcoming section renders, then it lists every unpaid card
  statement, loan installment, bill and committee row with due date from 2026-11-28 to 2026-12-28
  inclusive, ordered by due date, each with type, title (e.g. "HBL ···· 1234 statement", "Hostel
  Rent"), amount, due date and "Due today" / "Due in N days".
- AC2: Given a payable due 2026-12-29 (31 days away), when rendered, then it is not listed.
- AC3: Given an upcoming row, when I activate it, then I land on its source record where I can mark
  it paid.
- AC4: Given the Recurring expenses section, when rendered for the selected month, then it lists the
  bills flagged recurring in that month (rent, internet, mobile) with status and amount and a total.

**US8.3** As the user I want paid / unpaid / overdue summaries so that I know what is settled.
- AC1: Given payables whose due dates fall in the selected month, when the summary renders, then it
  shows for each status the count and total amount across bills, card statements, loan installments
  and committee rows, using CC3.
- AC2: Given overdue payables from any month (including earlier months), when the Overdue list
  renders, then they are all listed with days overdue, ordered oldest first.
- AC3: Given today is 2026-11-28 and an unpaid bill is due 2026-11-30, when the summary renders,
  then it counts as Unpaid, not Overdue.

**US8.4** As the user I want charts of my spending so that I understand where money goes.
- AC1: Given expenses in the selected month, when the breakdown chart renders, then it groups
  expense transactions by parent category (Rent, Travel, Fuel, Food, Utilities, Credit Card, Loan,
  Committee, Savings, Other) with amount and percentage of total in a legend, and the segments sum to
  the Monthly expenses tile.
- AC2: Given expenses in the selected month, when the trend chart renders, then it shows the daily
  expense total for each day of the month, and the sum of the bars equals the Monthly expenses tile.
- AC3: Given no expenses in the selected month, when the charts render, then an empty state is shown
  instead of an empty or broken chart.
- AC4: CC7 AC8 applies (charts resize and never overflow).

**US8.5** As the user I want month and year filters so that I can look at historical data.
- AC1: Given the dashboard, when I pick a different month and year, then every tile, list, summary
  and chart updates to that month, and the selection is reflected in the page URL so that reloading
  or sharing the URL shows the same month.
- AC2: Given a month with no data, when selected, then tiles show Rs 0 and sections show empty states.
- AC3: CC2 AC2, AC4 apply (default current month; at least 24 months back).

### F9 — Reminders and settings  [Should]

**US9.1** As the user I want a settings page so that I can control my profile and reminders.
- AC1: Given Settings, when I edit display name and save, then it is reflected in the app shell.
- AC2: Given Settings, when I set reminder days (1–14, default 3) and toggle email reminders, then
  the values persist after reload.
- AC3: Given the deployment has no email configured, when Settings renders, then that option is
  shown as "not configured on this deployment" and the rest of the app works normally.

**US9.2** As the user I want an in-app reminders panel so that I see what is due without any
external service.
- AC1: Given reminder days = 3 and today 2026-11-28, when I open the reminders panel, then it lists
  all overdue payables and all unpaid payables due 2026-11-28 to 2026-12-01, with a count badge in
  the navigation equal to the number of items.
- AC2: Given nothing is due or overdue, when opened, then it shows a "nothing due" message and no
  badge.

**US9.3** As the user I want a daily digest by email so that I am reminded even when I do not open
the app.
- AC1: Given email is configured and enabled, when the daily job runs, then one message is sent
  containing the overdue items and items due within reminder days, with amounts, due dates and a
  link to the app.
- AC2: Given nothing is due or overdue, when the job runs, then no message is sent.
- AC3: Given the job endpoint is called without the correct secret, when the request arrives, then
  it is rejected with 401 and nothing is sent.
- AC4: The job runs at most once per day (free-tier limit, PLAN.md §2) and the README states that
  reminders are a daily digest, not real time.

**US9.6** As the user I want one place that lists every payment whose due date is near, where I
can switch on an email alert per payment.  _(Owner request, 2026-11-29)_
- AC1: Given Settings → **Upcoming payments & alerts**, then I see every unpaid bill, card
  statement, loan installment and committee payment that is overdue or due within 30 days: due
  date with "in N days / N days overdue", name, type, amount, status; filters All / Overdue /
  This week; counts of overdue, due in 7 days and alerts switched on.
- AC2: Given a row, when I switch **Email alert** on, then I can pick "On the due date" or "1–30
  days before" and whether to keep emailing daily while overdue; the choice saves immediately.
- AC3: Given an alert is on, then the daily cron emails me once when the due date is within the
  chosen number of days, once on the due date, and daily while overdue if chosen — never more
  than one email per payment per day — and stops as soon as the payment is marked paid.
- AC4: Given email is not configured on the server, then the alert still saves and the row says
  so; it starts sending once `RESEND_API_KEY` is set.

**US9.5** As the user I want a "User activity" page under Settings so that I can see what I did in
the app and anything that failed.  _(Owner request, 2026-11-29)_
- AC1: Given Settings, when I open **User activity**, then I see a table (cards on mobile) of my
  actions newest first with time (Pakistan time), activity (e.g. "Added a loan"), module, status
  **Success/Error** and, for errors, the message the app showed me.
- AC2: Given the page, then **Errors only** filters to failed actions, and counts of actions and
  errors in the last 7 days plus the last activity time are shown.
- AC3: Given any add/edit/pay/delete action, sign-in or sign-out, then a row is written without
  slowing the action; only the action name, outcome and message are stored (never the values I
  typed). Rows are kept for 90 days and are private to my account.
- AC4: Given development mode, then the Next.js dev badge no longer overlaps the user menu.

**US9.4** As the user I want to add my own expense sub-categories so that unusual expenses fit.
[Could]
- AC1: Given Settings, when I add a sub-category under an existing parent (e.g. "Gym" under Other),
  then it appears in the expense forms and in the breakdown under its parent.
- AC2: Given a system category, when I try to delete it, then it is refused; a custom category with
  transactions cannot be deleted until those transactions are moved or deleted.

### F10 — Release readiness  [Must]

**US10.1** As the user I want the README to document setup and free-tier limits so that I can run
and deploy the app myself.
- AC1: Given the README, when read, then it lists every environment variable (required vs optional),
  the steps to create the free database, storage bucket and hosting project, and how to run locally.
- AC2: Given the README, when read, then it documents each free-tier limit from PLAN.md §2 (database
  size, file storage, per-file cap of 10 MB, hosting bandwidth, once-per-day scheduled job, email
  volume and own-address restriction, project pause after 7 days of inactivity and how to restore,
  non-commercial use condition).

**US10.2** As the user I want the app to run with only the required configuration so that optional
services never block me.
- AC1: Given only the required variables are set, when the app starts, then every Must feature works
  and reminder channels are shown as not configured (US9.1 AC3).
- AC2: Given the deployed app, when visited on a phone and a desktop, then CC7 and CC8 hold.

---

## 6. Priorities (MoSCoW)

| ID | Title | Priority | Depends on |
|---|---|---|---|
| CC1–CC8 | Cross-cutting rules | Must | — |
| US0.1 | Sign up / sign in / sign out, profile and category seeding | Must | — |
| US0.2 | App shell and navigation | Must | US0.1 |
| US0.3 | Shared building blocks | Must | US0.2 |
| US1.1 | Add income | Must | US0.3 |
| US1.2 | Edit / delete income | Must | US1.1 |
| US1.3 | Monthly income summary and filter | Must | US1.1 |
| US2.1 | Food daily entries | Must | US0.3 |
| US2.2 | Travel entries | Must | US0.3 |
| US2.3 | Fuel entries | Must | US0.3 |
| US2.4 | Other expenses | Must | US0.3 |
| US2.5 | Monthly totals per category | Must | US2.1–US2.4 |
| US2.6 | Edit / delete expense | Must | US2.1 |
| US3.1 | Rent bills | Must | US0.3 |
| US3.2 | Internet and mobile bills | Must | US0.3 |
| US3.3 | Mark bill paid / unpaid | Must | US3.1, CC4 |
| US3.4 | Bills list, filter and status summary | Must | US3.1 |
| US3.5 | Copy recurring bills to next month | Should | US3.4 |
| US3.6 | Edit / delete bill | Must | US3.1 |
| US4.1 | Add card with bank logo and fallback | Must | US0.3 |
| US4.2 | Card list and utilisation | Must | US4.1 |
| US4.3 | Card details page | Must | US4.1 |
| US4.4 | Statements with PDF upload | Must | US4.3 |
| US4.5 | Eye-icon PDF preview | Must | US4.4 |
| US4.6 | Record payment with market fee | Must | US4.3, CC4 |
| US4.7 | Outstanding and statement auto-update | Must | US4.4, US4.6 |
| US4.8 | Edit / deactivate / delete card | Must | US4.1 |
| US5.1 | Add loan with schedule | Must | US0.3 |
| US5.2 | Loan list and installments | Must | US5.1 |
| US5.3 | Mark installment paid / unpaid | Must | US5.2, CC4 |
| US5.4 | Auto-close, edit, delete loan | Must | US5.3 |
| US5.5 | Bank loan details: bank, borrower, plan length, remaining | Should | US5.1 |
| US5.6 | Friend loan: name, amount, date taken, ad-hoc payments | Should | US5.1 |
| US5.7 | Advance (down payment) on installment purchases | Could | US5.1 |
| US6.1 | Create committee (default Rs 30,000) | Must | US0.3 |
| US6.2 | Monthly rows and mark paid | Must | US6.1, CC4 |
| US6.3 | Committee totals and remaining | Must | US6.2 |
| US6.4 | Edit / delete committee | Must | US6.1 |
| US7.1 | Create savings goal | Must | US0.3 |
| US7.2 | Deposits and withdrawals | Must | US7.1, CC4 |
| US7.3 | Progress, remaining, total savings | Must | US7.2 |
| US7.4 | Edit / archive / delete goal | Must | US7.1 |
| US8.1 | Dashboard KPI tiles | Must | F1–F7 |
| US8.2 | Upcoming and recurring payments | Must | F3–F6 |
| US8.3 | Paid / unpaid / overdue summary | Must | F3–F6 |
| US8.4 | Breakdown and trend charts | Must | US2.5 |
| US8.5 | Month / year filter and history | Must | US8.1 |
| US9.1 | Settings page | Should | US0.1 |
| US9.2 | In-app reminders panel | Should | US8.2 |
| US9.5 | User activity log page | Could | US9.1 |
| US9.6 | Upcoming payments list with per-payment email alerts | Should | US9.3 |
| US9.3 | Daily digest (email) | Should | US9.1, US9.2 |
| US9.4 | Custom expense sub-categories | Could | US9.1 |
| US10.1 | README with free-tier limits | Must | all Must stories |
| US10.2 | Runs with required configuration only | Must | US9.1 |
| — | Budgets, multi-currency, sharing, bank sync, SMS, native apps, export, OCR | Won't | — |

---

## 7. Roadmap (mapped to PLAN.md §5 phases)

| Phase | Contents (stories) | Exit criteria |
|---|---|---|
| 0 Foundation | US0.1, US0.2, US0.3; CC1–CC8 building blocks | Sign in works; shell renders at 380 and 1024 px with bottom nav / sidebar; a sample dialog opens as sheet below 768 px and modal above; categories seeded; CC8 AC1 passes |
| 1 Income & Expenses | US1.1–US1.3, US2.1–US2.6 | Monthly income and expense totals correct for a seeded month; filter switches months; tables become cards below 768 px |
| 2 Bills | US3.1–US3.6 | Mark paid creates / removes a transaction; overdue flips at midnight Karachi without data change; copy to next month skips duplicates |
| 3 Credit Cards | US4.1–US4.8 | Logo fallback verified with images blocked; PDF ≤ 10 MB uploads and previews via eye icon; market fee examples in US4.6 pass; outstanding floors at 0; statement auto-paid |
| 4 Loans & EMI | US5.1–US5.4 | Schedule examples in US5.1 pass; remaining decreases by paid amount; auto-close and reopen work |
| 5 Committee | US6.1–US6.4 | Default Rs 30,000; totals example in US6.3 passes; contribution edit affects only unpaid rows |
| 6 Savings | US7.1–US7.4 | Progress example in US7.3 passes; progress capped at 100 %; withdrawal above saved rejected |
| 7 Dashboard | US8.1–US8.5 | Tiles equal module totals for the same month; upcoming window is 30 days inclusive; charts sum to expense tile; URL reflects month |
| 8 Reminders (Should) | US9.1–US9.3 (US9.4 if time allows) | App works with no optional services; panel count matches rule; cron rejects bad secret; digest sends once per day when configured |
| 9 QA & review | All; CC7 at 380 / 390 / 768 / 1024 / 1440; CC8 two-account test | No open Must defects; calculation suite green; UI QA, functional QA and code review signed off; Lead QA approval |
| 10 Release prep | US10.1, US10.2 | README complete with free-tier limits; fresh deployment from README succeeds with required variables only |

Scope, priority and release decisions above are recommendations for the user to confirm.

---

## 8. Dependencies and risks

| # | Dependency / risk | Impact | Mitigation (product-level) |
|---|---|---|---|
| R1 | Credit card purchases logged as expenses and the card payment also logged as an expense would double count | Wrong monthly expenses and remaining balance | Product rule: card purchases are not entered as individual expenses; the card payment (plus fee) is the expense. Stated in the app's card help text and README. See Q1 |
| R2 | Free database project pauses after 7 days of inactivity (PLAN.md §7) | First visit after a pause fails until restored | README documents restore steps; daily reminder job keeps it awake when configured |
| R3 | Scheduled job limited to once per day on free hosting | Reminders are a daily digest, not real-time | US9.3 AC4 and README state this; in-app panel (US9.2) covers the gap |
| R4 | Bank logos from public favicon services are best-effort | Missing or wrong logos | Monogram fallback is mandatory (US4.1 AC4); README explains how to drop official logos in |
| R5 | Inline PDF rendering varies on mobile browsers | Blank preview on some phones | "Open in new tab" always offered (US4.5 AC2) |
| R6 | File storage limit 1 GB; per-file cap 10 MB | Upload refused when full | Cap enforced (US4.4 AC5); README documents the limit; typical statements are under 1 MB |
| R7 | Email provider sends only to the owner's verified address on free tier | Cannot email anyone else | Acceptable for a single-user app; documented |
| R8 | Time zone drift (UTC vs Karachi) would make overdue flip at the wrong hour | Wrong statuses near midnight | CC2 AC1 and CC3 AC4 are explicit test cases |
| R9 | Cascading deletes remove payments and transactions | Accidental data loss | Confirmation states consequences (CC6 AC3) |
| R10 | Hosting free tier is for non-commercial use only | Terms breach if reused commercially | Documented in README (US10.1 AC2) |
| R11 | Design must exist before frontend build | Rework if screens are built without a spec | ui-ux-designer produces `docs/DESIGN.md` for Phases 0–8 before frontend work on each phase |

---

## 9. Agents required

- ui-ux-designer: **yes** — design tokens, screen specs for 11 sections, responsive rules
  (sidebar / bottom nav, sheet / modal, table / card), status colours, chart styling, PDF preview
  layout, empty states.
- software-architect: **yes (review only)** — ARCHITECTURE.md already exists; review the product
  rules added here that touch data (US4.4 AC4 statement updates outstanding, US5.1 AC2–AC4 schedule
  derivation, US6.2 AC2 open-ended committee rows, US7.2 AC2 withdrawals create no transaction,
  CC4 AC3 read-only linked transactions) and confirm or amend the contract.
- backend-developer: **yes** — all actions, queries, calculations, schedule generation, storage,
  cron and digest.
- frontend-developer: **yes** — all pages, forms, responsive shell, charts, PDF preview.
- mobile-developer: **no** — web-only project; responsiveness is handled by frontend-developer.
- qa-ui-tester: **yes** — CC7 at all widths, design conformance, logo fallback, sheet / modal.
- qa-functional-tester: **yes** — calculation suite (§4 and every example in §5), CC3 date cases,
  CC4 transaction consistency, CC8 two-account checks, upload limits.
- lead-qa: **yes** — release gate (Phase 9).
- brd-documentation: **no** — no external documents to analyse; README is owned by the lead.
- lead-requirements: **no** — requirements are already clarified and approved.

---

## 10. Open questions for the user (resolved by assumption; please confirm or correct)

| # | Assumption made | Alternative if you disagree |
|---|---|---|
| Q1 | Credit card purchases are **not** logged as individual expenses; the card payment (amount + market fee) is the expense. This avoids double counting (R1). | Log purchases as expenses and exclude card payments from the expense total; needs an architecture change |
| Q2 | Creating a statement sets the card's outstanding balance to the statement's total due by default (a checkbox can switch this off) (US4.4 AC4). | Statements never touch outstanding; you edit it manually |
| Q3 | Default market fee percentage on a new card is 2.00 %, editable 1.00–5.00 (US4.1 AC2). | No default; field required |
| Q4 | When total installments is blank, it is derived as ceiling(principal ÷ installment) and the last installment is the remainder so the schedule sums to the principal (US5.1 AC2, AC4). | Make total installments required |
| Q5 | Loan principal, installment amount, day and start date are locked once any installment is paid (US5.4 AC3). | Allow edits with schedule regeneration of unpaid installments only |
| Q6 | Committee remaining amount needs total months; when it is blank, Remaining and Progress show "—" and rows are generated month by month (US6.2 AC2, US6.3 AC2). | Make total months required (common committees are 10–20 months) |
| Q7 | A savings withdrawal reduces the saved amount but creates no income transaction (US7.2 AC2). | Record withdrawals as "Other income" in the month withdrawn |
| Q8 | On the dashboard, "Credit card outstanding" and "Total savings" always show current balances even when a past month is selected (US8.1 AC5). | Store monthly snapshots (extra work; not in PLAN.md) |
| Q9 | Reminders (Phase 8) are included as Should because PLAN.md lists them, although they were not in the original 13 points. | Drop Phase 8 to reduce scope |
| Q10 | Custom expense sub-categories are Could (ARCHITECTURE.md §4 allows them; the request did not ask). | Promote to Should or drop |
| Q11 | One PDF per statement (replaceable); the card details Documents section lists all statement PDFs (US4.3 AC2, US4.4). | Allow several PDFs per statement |
| Q12 | Un-paying any payable is allowed and fully reverses the payment (CC4 AC2). | Disallow un-pay; require delete and re-create |
| Q13 | Annual fee is stored and displayed only; it is not posted as an expense automatically (Won't list). | Post it as an expense on a chosen month each year |
| Q14 | Marking a payable paid from the dashboard's Upcoming list is not included; the row links to the source record (US8.2 AC3). | Add a quick "Mark paid" action on the dashboard (Could) |

_This document is decision-support. Scope, priority and release decisions are confirmed by the
user, not by the product-manager agent._


## 11. Decisions taken during build and QA (lead)

| Topic | Decision |
|---|---|
| Q1–Q3, Q7, Q8, Q11, Q12 | Adopted as assumed. |
| Q4 | Total installments optional; derived as ceil(total payable ÷ installment), remainder last. Total payable (not principal) drives the schedule. |
| Q5 / US5.4 AC3 | Loan terms stay editable after a paid installment; only unpaid installments are regenerated, numbered after the highest paid one (ARCHITECTURE §7.10). |
| Q6 | Open-ended committees supported; rows created through today + 3 months. |
| Q9 / F9 | Reminders shipped (email via Resend, in-app bell + daily cron). Telegram was shipped and later removed by owner request (2026-11-29). Reminder days accept 0–30 (0 = overdue only). |
| Q10 | Custom categories shipped in Settings (Could → done). |
| Q14 | Dashboard rows link to the source record; no quick "Mark paid" on the dashboard. |
| US3.3 copy | A bill due on the last day of a month copies to the last day of the next month (30 Nov → 31 Dec). |
| US4.6 AC2 | Market fee % can be overridden per payment (1–5%), defaulting to the card's setting. |
| CC4 AC3 | Payment-created expenses are listed under the read-only "Payments" tab on the Expenses page with an "Open" link to the source. |
| Not-found ids | Detail pages for unknown ids render the 404 page; because the layout streams first, the HTTP status is 200 (Next.js streaming behaviour). |
