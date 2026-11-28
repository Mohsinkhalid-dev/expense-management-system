# Functional QA Report — Expense Management System

_Tester: qa-functional-tester · Date: 2026-11-28 · Status: COMPLETE (module logs appended chronologically; consolidated summary at the end)_

## Result: PASS WITH ISSUES (1 Major, 9 Minor, 2 Trivial; 0 Critical) — see FINAL SUMMARY at the end
Build/branch tested: working tree (no git), Next 16.4.6, local embedded PostgreSQL
Environment: http://localhost:3000, `LOCAL_DEV_USER_ID` auth bypass, synthetic seed data (`scripts/local-db.ts --seed`, DB `postgres://…@127.0.0.1:5433/ems`). Today in Asia/Karachi = 2026-11-28. PDF upload/preview requires Supabase Storage → Not testable locally.

## Automated suite (`npm test`)
vitest v5.1.2 — 9 files, **39 tests passed, 0 failed** (17.2 s) on embedded PostgreSQL port 5434. Run 2026-11-28 20:22 PKT.

## Coverage / Defects / Regression / Not tested
See the per-module tables in the chronological log below and the consolidated **FINAL SUMMARY** section at the end of this file.

## Not tested (short form)
- US4.4 AC5/AC6, US4.5 (PDF upload / preview / expiry) — requires Supabase Storage, not available locally.
- CC8 AC1/AC2/AC4 (sign-out redirect, two-account isolation via UI, bundle secrets) — local auth bypass has no login page; isolation covered only by automated tests (`tests/`).
- US9.3 (email/Telegram digest) — no channel configured locally; cron secret check only.

---
## Module logs (appended as tested)

### Baseline (before testing) — 2026-11-28 20:25 PKT
DB: 19 transactions, 4 bills, 2 cards (HBL ····1234 outstanding 45,000; Meezan ····9876 outstanding 120,000), 1 loan (12 × 20,000, total payable 240,000), 1 committee (12 months × 30,000, Oct paid), 2 goals (0 contributions). Previous aborted QA run left 3 manual rows ("QA decimal test", "Eid bonus", "Edited freelance") — kept, they are synthetic.
Dashboard Nov 2026 reconciles with SQL: Income 170,000 = Σ income; Expenses 17,730.56 = Σ expense; Remaining 152,269.44; Card outstanding 165,000; Savings 0; Overdue 4 / Rs 71,500; Upcoming (30 d) 3 / Rs 51,200; Status this month Paid 0 · Unpaid 1 (1,200) · Overdue 4 (71,500); Recurring bills total 22,700; bell badge 5 = 4 overdue + 1 due within 3 days. All correct.
Observation: seed Oct "Hostel rent" is `paid` with `transaction_id = null` (seed inserted directly, not via payBill) — seed artefact only, not a product defect.

### Module 1 — Income & Expenses (F1, F2, CC1, CC5, CC6) — 20:40 PKT
| AC | Test | Result |
|---|---|---|
| CC1 AC1 | Income form: submit empty / 0 / -5 / letters / 1e12 | PASS — "Enter an amount", "Amount must be greater than 0" (×2), letters rejected by number input, "Amount is too large"; nothing saved |
| CC2 AC2/AC3 | Date defaults to 2026-11-28 (today Karachi); 2026-02-30 and blank → "Enter a valid date (YYYY-MM-DD)" | PASS |
| US1.1 AC1 | Add Other Income Rs 2,500 on 2026-11-20 | PASS — row in DB (category Other Income), list newest-first, total 172,500 / Other 17,500 updated without reload |
| US1.1 AC2 | Other income with empty description must be refused | **FAIL** — accepted, saved with `description = null` (defect #1) |
| US1.2 AC1 | Edit amount 2,500→3,000 and date →2026-10-20 | PASS — DB updated; Nov total back to 170,000; Oct shows entry and total 153,000 |
| US1.1 AC3 / US1.3 AC2 | Month filter (Previous month → `?month=10&year=2026`) | PASS |
| US1.2 AC2 / CC6 AC3 | Delete with confirm ("QA edited other income on 20 Oct 2026 will be removed permanently.") | PASS — row gone, Oct total 150,000 |
| US2.1 AC1 | Food tab: Breakfast Rs 300 today | PASS — Food total 2,650→2,950; All 17,730.56→18,030.56 |
| US2.1 AC2 | Entries grouped by day with daily subtotal | **FAIL (minor)** — flat table, two 2 Nov rows shown separately, no daily subtotal (defect #2) |
| US2.1 AC3 | Per-sub-category totals (Lunch 2× 1,200, Dinner 900, Breakfast 350, Snacks 200) | PASS |
| US2.2 AC1 | Travel tab: InDrive Rs 480.5 | PASS — shown "Rs 480.50", Travel 3,130→3,610.50 |
| CC1 AC2 | Decimal formatting | PASS — 480.5 → Rs 480.50; 1250.56 → Rs 1,250.56; integers without decimals |
| US2.3 AC1 | Fuel tab: Bike Fuel Rs 1,000, Urdu+emoji description | PASS — rendered intact, Fuel 7,500→8,500 |
| US2.4 AC1 | Other tab: Rs 700 with XSS/SQL-shaped description | PASS — stored and rendered as literal text, no script/img executed |
| CC5 AC1 | Description 201 chars | PASS — "Must be 200 characters or fewer" |
| CC5 AC2 | Submit disabled while saving; toast; dialog closes; list refreshes | PASS (see defect #3 for sub-render window) |
| Robustness | 3 synchronous submit clicks | **FAIL (minor)** — 3 identical rows created (defect #3); 2 clicks 80 ms apart → 1 row |
| US2.5 AC2 | Tab header shows category monthly total; page shows overall total | PASS |
| US2.5 AC3 | Expenses "All expenses this month" = Dashboard "Expenses" tile | PASS (17,730.56 both, before edits) |
| US2.6 AC1 | Edit Other 701→750; delete ×3 with confirm | PASS — DB count/Σ match UI (Nov expense Σ = 20,261.06) |
| CC6 AC1 | Newest first | PASS |
| US2.6 AC2 / CC4 AC3 | Payment-created expense read-only | tested in Module 2 |

_Note 20:47 PKT: preview server `43b48ffb…` ended ("stopped by the user") during navigation to /bills; the DB on 5433 kept running. Restarted with `preview_start ems-local` → new serverId `43fd598d-1e59-4421-a2d6-c6e92e8689a6` (`scripts/dev-local.sh` only runs `next dev`; no reseed). Data continuity verified by SQL counts._

### Module 2 — Bills (F3, CC3, CC4, CC6) — 21:05 PKT
| AC | Test | Result |
|---|---|---|
| US3.4 AC1/AC2, CC3 | Nov 2026 list grouped Rent / Internet & Mobile; summary Total 22,700 (3), Paid 0, Unpaid 1,200 (1), Overdue 21,500 (2); labels "23 days overdue", "Due in 2 days" | PASS — matches SQL |
| US3.1 AC1, US3.2 AC1 | Add bill: 4 categories offered (Home Internet Bill, Mobile Package, Hostel Rent, House Rent); period defaults Nov 2026; recurring switch default on | PASS |
| US3.2 AC2 | Billing 2026-11-10 > due 2026-11-05 | PASS — "Due date must be on or after the billing date", not saved |
| US3.1 AC2 | Second rent (House Rent) in same month as Hostel Rent | PASS — Rent group shows 2 |
| US3.3 AC1 | Mark paid dialog defaults: amount = bill amount, date = today; 0 rejected | PASS |
| US3.3 AC2 / CC4 AC1 | Pay 24,500 on 2026-11-03 | PASS — bill `paid`, paid_amount 24500, transaction_id set; exactly one expense 24,500 in House Rent dated 2026-11-03 with source_type=bill; row shows "Rs 25,000 · Paid Rs 24,500 on 3 Nov 2026" |
| US3.3 AC3 / CC4 AC2 | Mark as unpaid (confirm names the Rs 24,500 expense) | PASS — status unpaid, transaction row deleted, transaction_id null |
| US3.6 AC1 | Edit amount 25,000→26,000 | PASS — summary Unpaid 27,200 |
| US3.3 AC1 | Pay with defaults (26,000 today) | PASS — DB transaction 26,000 dated 2026-11-28 |
| US3.6 AC2 / CC4 AC4 / CC6 AC3 | Delete paid bill; confirm says "This also deletes its Rs 26,000 expense transaction." | PASS — bill and transaction both gone; Nov expense Σ back to 20,261.06 |
| US3.5 AC1 | Copy to December 2026 (4 recurring) | PASS with deviation — 4 created, unpaid, no payment data, same amount/provider; Hostel 5 Nov→5 Dec, Internet 1/10 Nov→1/10 Dec, House rent billing 10 Nov→10 Dec. **But due 30 Nov → 31 Dec** (month-end mapped to month-end), AC says "+1 month, day clamped" → 30 Dec (defect #4, intentional per TODO #7 — needs product decision) |
| US3.5 AC2 | Copy again | PASS — "All 4 bills already exist in December 2026 — nothing copied."; bill count stays 9 |
| US3.5 AC3 | Month with no recurring bills (Jan 2027) | PASS — copy-forward action not offered; empty state with "Copy from December 2026" and "Add bill" |
| CC6 AC2 | Empty state | PASS |
| CC4 AC3 | Linked transaction read-only in Expenses list | NOT REACHABLE — Expenses page has only Food/Travel/Fuel/Other tabs; bill/card/loan/committee/savings expenses never appear in any list (only in totals). Code guard in `src/lib/actions/transactions.ts` (sourceType check) inspected but not executed (defect #5, minor) |

### Module 3 — Credit cards (F4, CC4, CC6) — 21:45 PKT
_Environment note: a 4th card ("The Bank of Punjab ···· 1234", outstanding 229,999.19) was created at 20:23 PKT by a different session sharing this local DB; totals below include it._
| AC | Test | Result |
|---|---|---|
| US4.1 AC1 | Bank list | PASS — 20 Pakistani banks + "Other bank", incl. all 8 named in the AC |
| US4.1 AC2/AC3, CC1, CC5 | Card form attacks: lastFour "123"/"abcd" (maxlength stops "12345"), outstanding −1, billing 0, due 32, annual fee −5, fee 0.5 then 6 | PASS — "Enter exactly 4 digits", "Amount cannot be negative" ×2, "Day must be between 1 and 31" ×2, "Fee must be between 1% and 5%"; nothing saved |
| US4.1 AC2 | Create UBL ···· 4321, limit 200,000, outstanding 30,000, days 5/25, fee 2.5 | PASS — DB row matches; fee default was 2 |
| US4.1 AC5 | Number shown as "•••• 4321" only | PASS |
| US4.2 AC2, US4.3 AC1 | Detail KPIs | PASS — Outstanding 30,000, Available 170,000, Utilisation 15 %, billing 5th, due 25th, fee 2.5 %, annual fee 0; Statements/Payments/Documents tabs |
| US4.2 AC2 | Utilisation > 100 % (BoP card 229,999.19 / 200,000) | PASS — "115% used · Rs 0 available" |
| US4.4 AC2 | Period Nov 2026 → statement 2026-11-05, due 2026-11-25; Dec → 12-05 / 12-25 | PASS (31-in-April clamp not testable on a day-5 card) |
| US4.4 AC1/AC4 | Statement 80,000 with sync on | PASS — outstanding 30,000 → 80,000 |
| US4.4 AC3 | Duplicate Nov 2026 | PASS — field "Already exists" + toast, not saved |
| US4.4 AC4 | Dec statement 10,000 with sync off | PASS — outstanding stays 80,000 |
| CC3 | Nov statement due 25 Nov shows "3 days overdue"/Overdue; Dec "Due in 27 days"/Unpaid | PASS |
| US4.6 AC1 | Payment form: amount defaults to statement remaining, date today, methods Bank transfer / Market / Cash / Other, statement defaults to oldest unpaid | PASS |
| US4.6 AC2 | Market: fee pre-filled from card and **editable 1–5 %** | **PARTIAL FAIL** — fee % shown and live preview correct, but not editable ("comes from the card's settings"); schema has no feePercent (defect #6, minor) |
| US4.6 AC3 / CC4 AC1 / US4.7 AC1 | Market 50,000 @ 2.5 % | PASS — fee 1,250, total 51,250, one expense 51,250 in Credit Card Payment, outstanding 80,000 → 30,000, statement still unpaid |
| US4.6 AC4 | Market 12,345 @ 3 % → fee 370.35; 10,001 @ 1.25 % → fee 125.01 | PASS — DB fee_amount 370.35 / 125.01, transactions 12,715.35 / 10,126.01 |
| US4.8 AC1 | Editing card fee % (2.5→3→1.25) leaves earlier payments at their fee | PASS |
| US4.6 AC5 | Bank transfer 20,000 | PASS — fee fields hidden, fee 0, total 20,000, transaction 20,000 |
| US4.7 AC2 | Outstanding 7,654 − 20,000 | PASS — floors at Rs 0 |
| US4.7 AC3 | Σ payments 92,346 ≥ 80,000 | PASS — Nov statement Paid, paid_on 2026-11-28 |
| US4.6 AC6 | Payments list columns date/method/statement/amount/fee (%)/total | PASS |
| US4.7 AC4 | Delete bank-transfer payment (confirm explains +20,000 and transaction removal) | PASS — outstanding 20,000, transaction row deleted, Nov statement back to unpaid/overdue |
| US4.8 AC2 | Deactivate | PASS — banner on detail; list hides card, header Total outstanding 394,999.19 / 3 active; "Show inactive" → "Inactive cards (1)"; dashboard tile 394,999.19 = Σ active (SQL). Observation: its overdue statement still counted in dashboard Overdue (79,154) although banner says "excluded from … the dashboard" (defect #7, minor) |
| US4.8 AC2 | Activate | PASS — total 414,999.19, 4 active |
| US4.8 AC3 / CC6 AC3/AC4 | Delete card; confirm: "…all its statements, payments and PDFs. This also deletes 3 expense transactions." | PASS — card, 2 statements, 3 payments, 3 transactions removed; Nov expense Σ back to 20,261.06 |
| US4.4 AC5/AC6, US4.5, US4.3 AC2 | PDF upload / preview / documents | NOT TESTABLE LOCALLY (Supabase Storage) |

### Module 4 — Loans & EMI (F5, CC4, CC6) — 22:05 PKT
| AC | Test | Result |
|---|---|---|
| US5.2 AC1 | List: lender, type, installment, remaining, next due, status (seed: 240,000 remaining, 0/12, Due 15 Nov 2026 Overdue) | PASS |
| US5.1 AC1 | Add loan form: lender, type (Bank/Personal/Other), title, principal, total payable (defaults to principal), installment, count (optional, "Auto"), day (select 1–31), start date (default today), notes | PASS |
| CC5 AC1 | Installment 150,000 > payable 100,000 | PASS — "Installment cannot exceed the total payable" |
| US5.1 AC2/AC3/AC4 | Principal 100,000, installment 30,000, day 5, start 2026-11-10, count blank | PASS — preview "4 installments of Rs 30,000 · last Rs 10,000 · last due 5 Mar 2027"; DB rows #1 2026-12-05 30,000, #2 2027-01-05 30,000, #3 2027-02-05 30,000, #4 2027-03-05 10,000; total_installments 4; remaining 100,000; status active |
| US5.2 AC2 | Detail table columns #, due date, amount, status, paid on, paid amount, ordered by number | PASS |
| US5.3 AC1/AC2 / CC4 AC1 | Pay #1 with 25,000 (default was 30,000, date today) | PASS — remaining 75,000, progress 25 %, DB paid_amount 25,000, one expense 25,000 in Loan Installment ("QA Lender installment 1/4") |
| US5.3 AC1 | Pay #2 default 30,000 | PASS — remaining 45,000, next due 5 Feb |
| US5.3 AC3 / CC4 AC2 | Unpay #2 (confirm explains reversal) | PASS — remaining 75,000, transaction removed (only 1 loan transaction left) |
| US5.4 AC3 | Edit after a paid installment | **CONFLICT** — fields are not locked; installment 30,000→25,000 regenerated unpaid #2–#4 at 25,000 (paid #1 kept, Σ = 100,000). Matches ARCHITECTURE §7.10 and the dialog hint, contradicts REQUIREMENTS US5.4 AC3 "locked" (defect #8, documentation) |
| US5.4 AC1 | Pay #2, #3, #4 | PASS — remaining 50,000 → 25,000 → 0; toast "Loan closed — all installments paid"; status Closed; next due "Closed · All installments settled" |
| US5.4 AC2 | Unpay #4 on closed loan | PASS — status Active, remaining 25,000, 3 of 4 paid |
| US5.4 AC4 / CC6 AC3/AC4 | Delete loan; confirm "…its 4 installments and 3 expense transactions" | PASS — loan, installments, 3 transactions removed; total transactions back to 23, Nov expense Σ 20,261.06 |
| US5.3 AC4 / CC3 | Seed installment #1 due 15 Nov shows Overdue, "13 days overdue" on dashboard | PASS |

_Note 22:12 PKT: the browser tab was found on `/expenses?tab=travel` without my navigation, and the DB received a card from another session at 20:23 PKT — a second session appears to share both the preview tab and the local DB. I re-verify the URL before every step; unexplained drift in shared totals is noted where it matters._

### Module 5 — Committees (F6, CC4, CC6) — 22:30 PKT (part 1)
| AC | Test | Result |
|---|---|---|
| US6.1 AC1 | Add form: contribution pre-filled 30,000 (editable), name, start date (default today), due day, optional total months / members / payout date / notes | PASS |
| CC5 AC1 | Due day 0 | PASS — "Day must be between 1 and 31" |
| US6.1 AC2 / US6.2 AC1 | Create "QA Committee": 12 months, start 2026-11-01, due day 10, 10 members | PASS — status Active; DB has exactly 12 rows Nov 2026 → Oct 2027, each due_date = 10th, amount 30,000, unpaid; Nov shows Overdue (18 days) |
| US6.3 AC1 (before pay) | Committed 360,000, Remaining 360,000, 0 of 12, 0 % | PASS |
| US6.2 AC3 / CC4 AC1 | Payments dialog → Mark paid Nov (paid-on defaults today; **amount not editable**, fixed to the row amount) | PASS with deviation — toast "Contribution paid · Rs 330,000 remaining"; row "Paid 28 Nov 2026"; AC wording "amount (default the contribution)" implies editable (defect #9, minor) |
| US6.3 AC1 (after pay) | Total paid 30,000 · 1 of 12 · Committed 360,000 · Remaining 330,000 · 8 % · next due 10 Dec | PASS (1/12 = 8.33 → 8 %) |
| US6.2 AC3 / CC4 AC2 | Mark as unpaid (confirm names the Rs 30,000 expense of 28 Nov) | PASS — card back to 0 / 360,000 / Overdue; DB: row unpaid, transaction_id null, 0 committee transactions |

### Module 5 — Committees (part 2) — 22:40 PKT
| AC | Test | Result |
|---|---|---|
| US6.2 AC4 / US6.4 AC1 | Re-pay Nov, then edit contribution 30,000 → 35,000 | PASS — DB: Nov (paid) stays 30,000, Dec 2026–Oct 2027 become 35,000; card Committed 420,000, Total paid 30,000, Remaining 390,000, 7 % |
| US6.3 AC4 | Mark completed manually | PASS — toast, hidden from active list; "Show completed" → "Completed (1)" with status Completed; menu offers Reopen |
| US6.1 / US6.2 AC2 / US6.3 AC2 | Open-ended committee (total months blank, start 2026-09-01, due day 15) | PASS — rows pre-created Sep 2026 → Feb 2027 (current month + 3, per ARCHITECTURE §7.11), each 30,000 on the 15th; card shows Committed "—", Remaining "— · Set total months to track progress", "3 months overdue" |
| US6.4 AC2 / CC6 AC3/AC4 | Delete completed QA Committee; confirm "…all its monthly rows… This also deletes 1 expense transaction…" | see cascade line below |
| US6.4 AC2 (cascade) | DB after both deletes | PASS — both QA committees, all 18 rows and the 1 committee transaction removed; total transactions back to 23; open-ended delete confirm correctly said "No expense transactions are linked to it." |

### Module 6 — Savings (F7, CC4, CC6) — 22:55 PKT
| AC | Test | Result |
|---|---|---|
| US7.1 AC1 / CC5 AC1 | New goal: empty name + target 0 → "Goal name is required", "Amount must be greater than 0"; create "QA Goal" 500,000 | PASS — card "Rs 0 of Rs 500,000 · 0% · Rs 500,000 to go"; header Total target 1,250,000 |
| US7.2 AC1 / CC4 AC1 | Deposit 120,000 (date default today; dialog says "Recorded as a Savings expense") | PASS — DB contribution with transaction 120,000 in Savings Transfer; card 120,000 / 24 % / 380,000 to go; Nov expense Σ 20,261.06 → 140,261.06 |
| US7.2 AC2 | Withdraw 20,000 (dialog: "no income or expense is recorded", shows Available 120,000) | PASS — DB withdrawal row with transaction_id null; saved 100,000 |
| US7.2 AC2 | Withdraw 120,000 when saved 100,000 | PASS — "Cannot withdraw more than the current amount", form stays open |
| US7.3 AC1 | Target 500,000, deposits 120,000, withdrawals 20,000 | PASS — Saved 100,000, 400,000 to go, 20 % |
| US7.3 AC2 / AC4 | Deposit 450,000 → saved 550,000 | PASS — badge Completed, "100% · Target reached", progressbar aria-valuenow 100 / width 100 % |
| US7.3 AC3 / US8.1 AC4 | Savings header Total saved 550,000 = Dashboard "Total savings (current)" 550,000 | PASS |
| CC1 AC3 | Dashboard Remaining with expenses > income | PASS — "-Rs 420,261.06 · 347% of income spent" |
| US7.4 AC2 | Archive | PASS — hidden from list, Total saved 550,000 → 0 (archived excluded); "Show archived" shows badge Archived + Restore; Restore → back, Total saved 550,000 |
| US7.2 AC3 | History → delete the 450,000 deposit (confirm mentions its expense transaction) | PASS — DB transaction removed, saved back to 100,000, goal automatically back to active |
| US7.4 AC3 / CC6 AC3/AC4 | Delete goal; confirm "This also deletes 2 contributions and 1 expense transaction from Expenses." | PASS — goal, 2 contributions and the 120,000 transaction removed; total transactions back to 23; Nov expense Σ 20,261.06 |

### Module 7 — Dashboard (F8, CC1, CC2, CC3) — 23:05 PKT
SQL reference (after all QA data removed): Nov 2026 income 170,000 · expenses 20,261.06 (Fuel 8,500 / Other 5,200.56 / Travel 3,610.50 / Food 2,950) · overdue 4 items 71,500 · upcoming 28 Nov–28 Dec 5 items 72,700 · Σ active cards 394,999.19 · savings 0 · recurring bills 22,700. Oct 2026 income 150,000 · expenses 6,100 (Fuel 5,500 / Food 600) · payables due in Oct: 2 paid 48,000.
| AC | Test | Result |
|---|---|---|
| US8.5 AC1 | `/dashboard?month=10&year=2026` | PASS — "Your money in October 2026." |
| US8.1 AC1 | Oct tiles Income 150,000 / Expenses 6,100 / Remaining 143,900 ("4% of income spent") | PASS = SQL |
| US8.1 AC5 | Past month: "Card outstanding (current) Rs 394,999.19 · 3 active cards", "Total savings (current) Rs 0" | PASS — current balances, labelled (current) |
| US8.3 AC1 | Oct "Payment status this month": Paid 2 / Rs 48,000, Unpaid 0, Overdue 0 | PASS = SQL (Oct hostel rent 18,000 + Oct committee 30,000) |
| US8.3 AC2 | Overdue list while viewing Oct lists all 4 Nov overdue items with days overdue (23, 18, 18, 13), oldest first | PASS |
| US8.2 AC1/AC2 | Upcoming (30 days) 5 items Rs 72,700: Mobile 30 Nov "Due in 2 days", Hostel 5 Dec, Internet 10 Dec, Committee 10 Dec, Loan #2 15 Dec "Due in 17 days"; Dec 31 bills (33 days) excluded | PASS = SQL |
| US8.4 AC1 | Oct breakdown: Fuel 90 % Rs 5,500, Food 10 % Rs 600, Total Rs 6,100 = Expenses tile | PASS |
| US8.2 AC4 | Oct recurring: Hostel rent due 5 Oct Paid, Total this month 18,000 | PASS |
| Robustness | `?month=13&year=2026`, `?month=abc&year=1999` | PASS — falls back to current month (November 2026), no error |
| US8.1 AC1 / CC2 AC2 | Current month default (November 2026): Income 170,000 / Expenses 20,261.06 / Remaining 149,738.94 ("12% of income spent") | PASS = SQL |
| US8.1 AC3 | Card outstanding (current) 394,999.19 · 3 active cards | PASS = Σ active in SQL |
| US8.3 AC1/AC3 | Nov status: Paid 0, Unpaid 1 / 1,200 (Mobile due 30 Nov counts as Unpaid), Overdue 4 / 71,500 | PASS |
| US8.2 AC1 | Nov Overdue 4 / 71,500; Upcoming 5 / 72,700 with "Due in N days" | PASS = SQL |
| US8.2 AC3 | Overdue/upcoming rows link to source: bills → `/bills?month=11&year=2026` (Dec copies → `month=12`), committee → `/committees`, installment → `/loans/<id>` | PASS |
| US8.4 AC1 | Nov breakdown Fuel 42 % 8,500 · Other 26 % 5,200.56 · Travel 18 % 3,610.50 · Food 15 % 2,950 · Total 20,261.06 = Expenses tile | PASS (percentages rounded, Σ 101 %) |
| US8.4 AC2 | Daily spending chart renders bars for the 11 days with expenses | PARTIAL — bar values not readable from the DOM (Recharts SVG); per-day sum not verified numerically |
| US8.4 AC3 / US8.5 AC2 | `?month=5&year=2025` (no data) | PASS — tiles Rs 0, "Nothing spent yet this month", "No expenses yet", "No bills for this month", status "No bills, card statements…" |
| US8.2 AC4 | Nov recurring: Hostel 18,000 Overdue, Internet 3,500 Overdue, Mobile 1,200 Unpaid, total 22,700 | PASS |
| US8.5 AC1 | "Previous month" button → `/dashboard?month=10&year=2026` | PASS |
| US9.3 AC3 | `GET /api/cron/reminders` without header → 401; with wrong bearer → 401; POST → 405 | PASS |

### Module 8 — Settings & categories (F9.1, F9.4) — 23:15 PKT
| AC | Test | Result |
|---|---|---|
| US9.1 AC2 | Reminder days default 3; 31 and −1 rejected ("Enter days"); **15 accepted** | PASS with deviation — AC says 1–14; schema/UI allow 0–30 ("0 means only overdue items") (defect #10, minor/doc) |
| US9.1 AC3 | Email digest switch disabled with "Not configured on the server yet (add RESEND_API_KEY…)"; Telegram "Not configured… (add TELEGRAM_BOT_TOKEN…)" | PASS |
| US9.1 AC1 | Display name "QA Tester ✓" → saved, shell shows "QA Tester ✓" immediately | PASS |
| US9.1 AC2 | Reload after save | PASS — display name, reminder days 5, Telegram id 123456789 persisted; DB `settings = {reminderDays:5, emailReminders:true, telegramChatId:"123456789"}` |
| US9.4 AC2 | System categories | PASS — all 18 carry a lock ("System category"), no delete control |
| US9.4 AC1 | Add custom category "Gym" (Expense, parent Other) | PASS — appears under Other with "Delete Gym"; DB row is_system=false, parent Other; empty-name submit created nothing |
| US9.4 AC1 | Use "Gym" in Expenses → Other tab (Rs 1,500 "QA gym") | PASS — option offered, row "Gym · Other", Other total 6,700.56, sub-category chip "Gym 1×"; dashboard breakdown Other 31 % Rs 6,700.56 (Gym rolled up under its parent), Total 21,761.06 = Expenses tile |
| US9.4 AC2 | Delete "Gym" while used by 1 entry | PASS — confirm "Only possible when no entries use this category."; server refuses: toast "This category is used by 1 entry. Reassign them first."; category remains |

### Module 9 — Reminders bell & panel (US9.2) — 23:30 PKT
Rule under test: badge = overdue count + unpaid payables with due date ≤ today + N (N = reminder days). Today 2026-11-28; overdue = 4; upcoming due dates: Mobile 30 Nov (2 d), Hostel 5 Dec (7 d), Internet 10 Dec (12 d), Committee 10 Dec (12 d), Loan #2 15 Dec (17 d).
| AC | Test | Result |
|---|---|---|
| US9.2 AC1 | N = 3 (default) | PASS — "Reminders: 5 items" (4 overdue + Mobile) |
| US9.2 AC1 | N = 5 | PASS — 5 (curl and shell agree) |
| US9.2 AC1 | N = 10 | PASS — 6; panel lists OVERDUE (Hostel 23 d, Internet 18 d, Committee 18 d, Loan #1 13 d) and "DUE WITHIN 10 DAYS" (Mobile "Due in 2 days", Hostel 5 Dec "Due in 7 days"), each with amount and status badge |
| US9.2 AC1 | N = 12 | PASS — 8 (adds Internet + Committee due 10 Dec) |
| US9.2 AC1 | N = 0 | PASS — 4 (overdue only, as the UI hint states) |
| US9.2 AC1 | Badge updates immediately after saving settings, no reload | PASS |
| US9.2 AC2 | "Nothing due" state | NOT TESTED — seed always has overdue items; would require paying/deleting seed payables |

### Module 10 — Robustness & logs — 23:45 PKT
| Check | Result |
|---|---|
| Double submit (3 synchronous clicks) | FAIL minor — defect #3; realistic 80 ms double-click handled |
| XSS / SQL-shaped text (`<script>…`, `<img onerror>`, `'"; DROP TABLE…`) in description | PASS — stored and rendered as literal text; no script/img element created, no alert |
| Urdu/RTL + emoji description (پیٹرول موٹر سائیکل 🚲) | PASS — stored and rendered intact |
| 201-char description | PASS — "Must be 200 characters or fewer" |
| Amount 1e12 | PASS — "Amount is too large" |
| `/loans/00000000-0000-4000-8000-000000000009`, `/credit-cards/…0009`, `/loans/not-a-uuid` | PASS (UX) / Trivial #11 — "Page not found" rendered, HTTP status 200 (streamed) |
| `/nope` | PASS — HTTP 404 |
| `/dashboard?month=13`, `?month=abc&year=1999` | PASS — falls back to current month |
| `GET /api/cron/reminders` without / with wrong secret | PASS — 401; POST → 405 |
| Server log (`next dev`) at end of run | PASS — no server-side errors; only browser-forwarded `setPointerCapture` errors caused by this harness's synthetic pointer events |
| Browser console | Only "Failed to load resource 404" entries — static bank-logo lookups that fall back to the monogram by design (probe: /banks/hbl.svg       404; /banks/meezan.svg    404; /banks/bop.svg       404); no application errors |
| Browser network | Only `net::ERR_ABORTED` RSC prefetch/refresh requests cancelled by navigation; no 5xx |
| Data integrity at end | PASS — 0 orphan `source_type` transactions; transaction count back to 23 after all cascades |

---
## FINAL SUMMARY (consolidated) — 2026-11-28 23:40 PKT

## Result: PASS WITH ISSUES
All Must-level calculations and flows executed through the UI reconcile exactly with the database (CC1, CC3, CC4, CC6 cascade, US3–US8 formulas, US9.2 bell rule). No Critical defects. One Major (explicit AC not implemented) and nine Minor/documentation findings. Automated suite 39/39 green.

Build/branch tested: working tree (no git repo), Next 16.4.6 / React 19.3 / Drizzle 0.45 / zod 4; dev server `scripts/dev-local.sh`.
Environment: local embedded PostgreSQL 5433 with synthetic seed, `LOCAL_DEV_USER_ID` auth bypass, desktop viewport 1280×900, today = 2026-11-28 (Asia/Karachi). A second session shared the same DB and preview tab during the run (extra BoP card created 20:23 PKT, tab moved once, server stopped once at 20:47 PKT and restarted).

## Coverage (totals)
| Result | Count | Notes |
|---|---|---|
| PASS | 112 | detailed per-module tables above |
| PASS with deviation / CONFLICT | 7 | #4 #6 #8 #9 #10 + two documentation conflicts |
| FAIL | 3 | #1 (Major), #2, #3 (Minor) |
| PARTIAL | 2 | daily chart bar values; CC4 AC3 UI unreachable |
| Not testable locally | 6 | PDF upload/preview/expiry (US4.4 AC5–6, US4.5, US4.3 AC2), US9.2 AC2, US9.3 AC1/AC2/AC4 |

## Defects
| # | Severity | Title | Steps to reproduce | Expected | Actual | Evidence |
|---|---|---|---|---|---|---|
| 1 | **Major** | "Other income" accepted without a description (US1.1 AC2) | 1. Income → Add income. 2. Category = Other Income. 3. Amount 2500, date 2026-11-20, Description empty. 4. Add. | Field error asking for a description; nothing saved | Toast "Income added"; row saved with `description = null` | `transactions` row 48c84cba… (amount 2500, Other Income, description null); `src/lib/validations/transactions.ts` has no such refinement |
| 2 | Minor | Food tab has no per-day grouping / daily subtotal (US2.1 AC2) | 1. Expenses → Food, November 2026 (two entries on 2 Nov). | Entries grouped by day with a daily subtotal | Flat table; "2 Nov 2026" rows listed separately, no subtotal | Expenses page DOM, no "subtotal" text |
| 3 | Minor | Rapid repeated submit creates duplicate rows (CC5 AC2) | 1. Expenses → Other → Add other, amount 700. 2. Fire three clicks on the Add button synchronously (`btn.click()` ×3, or any clicks that land before React re-renders with `pending=true`). | One row | Three identical rows ("Expense added" ×3); two clicks 80 ms apart → one row | DB rows 5b9dd461…, b7ee4c38…, 2c969281… created 50–130 ms apart; server log shows 3 `createTransaction` calls |
| 4 | Minor (product decision) | Copy to next month maps month-end due dates to month-end (US3.5 AC1 literal: "+1 month, day clamped") | 1. Bills, Nov 2026 with a bill due 30 Nov. 2. Copy to December 2026. | Due 30 Dec (30 exists in December) | Due 31 Dec | `bills` rows Mobile package / QA House rent period 12 due 2026-12-31; TODO.md bug #7 shows this was intentional — REQUIREMENTS must be aligned |
| 5 | Minor | Payment-created expenses are invisible in the Expenses module (CC4 AC3 unverifiable) | 1. Pay a bill/card/loan/committee/savings. 2. Expenses page. | Entry shown read-only with its source | Only Food/Travel/Fuel/Other tabs exist; rent, card, loan, committee, savings expenses appear only in totals/breakdown | `src/app/(app)/expenses/page.tsx` `EXPENSE_TAB_SLUGS`; server guard in `actions/transactions.ts` not executable from UI |
| 6 | Minor | Market fee % not editable per payment (US4.6 AC2) | 1. Card detail → Record payment → Method = Market. | Fee % pre-filled and editable 1.00–5.00 | Read-only text "The fee percentage comes from the card's settings" | `cardPaymentInputSchema` has no `feePercent` |
| 7 | Minor | Inactive card's unpaid statement still counted in dashboard Overdue/Upcoming | 1. Card with an overdue statement → Deactivate. 2. Dashboard. | Per banner "excluded from totals and the dashboard" | Outstanding tile excludes it (correct) but Overdue list/total includes its statement (79,154 = 71,500 + 7,654) | Dashboard curl after deactivation |
| 8 | Minor (documentation) | Loan fields editable after a paid installment (US5.4 AC3 says locked) | 1. Loan with #1 paid → Edit → installment 30,000→25,000 → Save. | Per REQUIREMENTS: fields locked; per ARCHITECTURE §7.10: regenerate unpaid rows | Unpaid rows regenerated (#2–#4 → 25,000; paid #1 kept; Σ = payable) — consistent with ARCHITECTURE | Loan e2bd10b8… rows; dialog hint text |
| 9 | Minor | Committee "Mark paid" has no amount field (US6.2 AC3 "amount (default the contribution)") | 1. Committees → Payments → Mark paid. | Paid date and editable amount | Date only; amount fixed to the row amount | `payCommitteeSchema` = {id, paidOn} |
| 10 | Minor (documentation) | Reminder days accept 0–30 (US9.1 AC2 says 1–14) | 1. Settings → reminder days 15 → Save. | Rejected | "Settings saved"; UI documents 0 as valid | `profileSettingsSchema` min 0 max 30 |
| 11 | Trivial | Not-found ids return HTTP 200 (UI shows "Page not found") | `curl -I /loans/00000000-0000-4000-8000-000000000009` | 404 | 200 with "Page not found" streamed inside the loading shell (`/nope` is a true 404) | curl output |
| 12 | Trivial | Reminder-days out of range shows generic "Enter days" | Settings → reminder days 31 or −1 | Range message | "Enter days" | Settings form |

Severity scale: Critical (data loss, security hole, blocked flow) · Major (feature wrong) · Minor (edge case) · Trivial.

## Regression
| Area re-tested | Result |
|---|---|
| TODO #1 dashboard month-end (`?month=10`, 30-day month) | PASS |
| TODO #4 first installment rolls to next month when day passed (start 10 Nov, day 5 → 5 Dec) | PASS |
| TODO #5 billing date ≤ due date server rule | PASS (field error) |
| TODO #7 month-end bill copy (30 Nov → 31 Dec) | Behaves as fixed; conflicts with AC text (defect #4) |
| TODO #8 utilisation above 100 % | PASS ("115% used · Rs 0 available") |
| TODO #9 `/income` loads | PASS |
| After every delete (bill, card, loan, committee, goal, category): transaction count returned to 23, Nov expense Σ 20,261.06, zero orphan `source_type` transactions | PASS |

## Not tested
- US4.4 AC5/AC6, US4.5 AC1–AC4, US4.3 AC2 (PDF upload, size/type limits, preview, link expiry, documents list) — Supabase Storage unavailable locally.
- US9.3 AC1/AC2/AC4 (email/Telegram digest content, once-per-day) — no channel configured; only the 401 secret check ran.
- US9.2 AC2 "nothing due" state — seed always has overdue items.
- CC8 AC1/AC2/AC3/AC4 (sign-out redirect, two-account isolation, bundle secrets) — no login page in local bypass; isolation covered only by `tests/integration/isolation.test.ts` (automated, passing).
- US0.1 sign-up/sign-in flows — not available locally.
- CC7 responsive/tap-target checks — UI QA scope; dialogs/tables not exercised below 768 px here.
- US4.4 AC2 "day 31 in April" statement default — no card with billing day 31.
- CC5 AC4 crafted request bypassing the browser — server actions not called directly; validation schemas inspected only.
- Concurrency (same record edited in two places) — not executed.
- US8.4 AC2 per-day bar values — not numerically verified (SVG only).

## Final state of shared data (for the next tester)
Transactions 23 (Nov Σ expense 20,261.06, income 170,000); bills 8 (4 seed + 4 December copies incl. "QA House rent" Dec, all unpaid); cards 3 (HBL, Meezan, BoP from the other session), no statements/payments; seed loan and committee untouched; 2 seed goals, 0 contributions; no custom categories; profile display name "Test User", reminder days 3, Telegram id "123456789" (synthetic). My four manual Nov expenses ("QA breakfast" 300, "QA ride" 480.50, Urdu fuel 1,000, "QA edited other" 750) remain.
