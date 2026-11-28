import "server-only";

import { todayISO, type Period } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { addToSummary, emptySummary, type DerivedStatus, type StatusSummary } from "@/lib/status";
import {
  getDailyTotals,
  getExpenseBreakdown,
  type CategoryTotal,
  type DailyTotal,
  type MonthlyTotals,
} from "./transactions";
import { listBillsWindow, listOverdueBills, listUpcomingBills, type BillDto } from "./bills";
import {
  getCardsSummary,
  listOverdueStatements,
  listStatementsWindow,
  listUpcomingStatements,
  type CardsSummary,
} from "./credit-cards";
import {
  getLoansSummary,
  listInstallmentsWindow,
  listOverdueInstallments,
  listUpcomingInstallments,
  type LoansSummary,
} from "./loans";
import {
  getCommitteesSummary,
  listCommitteePaymentsWindow,
  listOverdueCommitteePayments,
  listUpcomingCommitteePayments,
  type CommitteesSummary,
} from "./committees";
import { getSavingsSummary, type SavingsSummary } from "./savings";

export type PayableKind = "bill" | "statement" | "installment" | "committee";

/** One row of the Upcoming / Overdue lists; always links back to its source record. */
export type PayableItem = {
  kind: PayableKind;
  id: string;
  title: string;
  subtitle: string;
  dueDate: string;
  amount: number;
  derivedStatus: DerivedStatus;
  href: string;
  bankCode?: string;
};

export type DashboardData = {
  period: Period;
  today: string;
  totals: MonthlyTotals;
  breakdown: CategoryTotal[];
  daily: DailyTotal[];
  cards: CardsSummary;
  loans: LoansSummary;
  committees: CommitteesSummary;
  savings: SavingsSummary;
  bills: BillDto[];
  billsTotal: number;
  /** Paid / unpaid / overdue across bills, statements, installments and committee payments of the month. */
  statusSummary: StatusSummary & { counts: Record<DerivedStatus, number> };
  overdue: PayableItem[];
  upcoming: PayableItem[];
};

function billItem(b: BillDto): PayableItem {
  return {
    kind: "bill",
    id: b.id,
    title: b.title,
    subtitle: b.provider ? `${b.categoryName} · ${b.provider}` : b.categoryName,
    dueDate: b.dueDate,
    amount: b.status === "paid" ? (b.paidAmount ?? b.amount) : b.amount,
    derivedStatus: b.derivedStatus,
    href: `/bills?month=${b.periodMonth}&year=${b.periodYear}`,
  };
}

type StatementLike = Awaited<ReturnType<typeof listUpcomingStatements>>[number];
function statementItem(s: StatementLike): PayableItem {
  return {
    kind: "statement",
    id: s.id,
    title: `${s.bankName} card •••• ${s.lastFour}`,
    subtitle: `Statement ${String(s.periodMonth).padStart(2, "0")}/${s.periodYear}`,
    dueDate: s.dueDate,
    amount: s.status === "paid" ? s.totalDue : s.remaining,
    derivedStatus: s.derivedStatus,
    href: `/credit-cards/${s.cardId}`,
    bankCode: s.bankCode,
  };
}

type InstallmentLike = Awaited<ReturnType<typeof listUpcomingInstallments>>[number];
function installmentItem(i: InstallmentLike): PayableItem {
  return {
    kind: "installment",
    id: i.id,
    title: i.loanTitle ? `${i.lenderName} · ${i.loanTitle}` : i.lenderName,
    subtitle: `Installment ${i.installmentNo}`,
    dueDate: i.dueDate,
    amount: i.status === "paid" ? (i.paidAmount ?? i.amount) : i.amount,
    derivedStatus: i.derivedStatus,
    href: `/loans/${i.loanId}`,
  };
}

type CommitteeLike = Awaited<ReturnType<typeof listUpcomingCommitteePayments>>[number];
function committeeItem(p: CommitteeLike): PayableItem {
  return {
    kind: "committee",
    id: p.id,
    title: p.committeeName,
    subtitle: `Committee · ${String(p.periodMonth).padStart(2, "0")}/${p.periodYear}`,
    dueDate: p.dueDate,
    amount: p.amount,
    derivedStatus: p.derivedStatus,
    href: `/committees`,
  };
}

const byDue = (a: PayableItem, b: PayableItem) => a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title);

/** Month totals derived from the per-day rows, so the dashboard needs no separate totals query. */
function totalsFromDaily(daily: DailyTotal[]): MonthlyTotals {
  const income = round2(daily.reduce((s, d) => s + d.income, 0));
  const expenses = round2(daily.reduce((s, d) => s + d.expenses, 0));
  return { income, expenses, remaining: round2(income - expenses) };
}

export type DashboardOptions = {
  /**
   * The in-flight ensureCommitteePeriods() promise. Only the committee-payment query waits on it,
   * so the rest of the fan-out overlaps the period top-up instead of queueing behind it.
   */
  committeeSync?: Promise<unknown>;
};

/** Ten single-depth statements in one parallel wave (the pool holds ten connections). */
export async function getDashboardData(
  userId: string,
  period: Period,
  today = todayISO(),
  opts: DashboardOptions = {},
): Promise<DashboardData> {
  const committeeSync = opts.committeeSync ?? Promise.resolve();
  const [daily, breakdown, cards, loans, committees, savings, billsW, statementsW, installmentsW, committeeW] =
    await Promise.all([
      getDailyTotals(userId, period),
      getExpenseBreakdown(userId, period),
      getCardsSummary(userId),
      getLoansSummary(userId),
      getCommitteesSummary(userId),
      getSavingsSummary(userId, period),
      listBillsWindow(userId, period, today, 30),
      listStatementsWindow(userId, period, today, 30),
      listInstallmentsWindow(userId, period, today, 30),
      committeeSync.then(() => listCommitteePaymentsWindow(userId, period, today, 30)),
    ]);

  const summary = emptySummary();
  const counts: Record<DerivedStatus, number> = { paid: 0, unpaid: 0, overdue: 0 };
  const add = (status: DerivedStatus, amount: number) => {
    addToSummary(summary, status, amount);
    counts[status] += 1;
  };
  for (const b of billsW.period) add(b.derivedStatus, b.status === "paid" ? (b.paidAmount ?? b.amount) : b.amount);
  for (const s of statementsW.period) add(s.derivedStatus, s.status === "paid" ? s.totalDue : s.remaining);
  for (const i of installmentsW.period) add(i.derivedStatus, i.status === "paid" ? (i.paidAmount ?? i.amount) : i.amount);
  for (const p of committeeW.period) add(p.derivedStatus, p.amount);

  const overdue = [
    ...billsW.overdue.map(billItem),
    ...statementsW.overdue.map(statementItem),
    ...installmentsW.overdue.map(installmentItem),
    ...committeeW.overdue.map(committeeItem),
  ].sort(byDue);

  const upcoming = [
    ...billsW.upcoming.map(billItem),
    ...statementsW.upcoming.map(statementItem),
    ...installmentsW.upcoming.map(installmentItem),
    ...committeeW.upcoming.map(committeeItem),
  ].sort(byDue);

  return {
    period,
    today,
    totals: totalsFromDaily(daily),
    breakdown,
    daily,
    cards,
    loans,
    committees,
    savings,
    bills: billsW.period,
    billsTotal: round2(billsW.period.reduce((s, b) => s + b.amount, 0)),
    statusSummary: { ...summary, counts },
    overdue,
    upcoming,
  };
}

/** Overdue (any month) + due within `days`, for the reminders bell and the cron digest. */
export async function getReminderItems(userId: string, days: number, today = todayISO()) {
  const [overdueBills, overdueStatements, overdueInstallments, overdueCommittee, dueBills, dueStatements, dueInstallments, dueCommittee] =
    await Promise.all([
      listOverdueBills(userId, today),
      listOverdueStatements(userId, today),
      listOverdueInstallments(userId, today),
      listOverdueCommitteePayments(userId, today),
      listUpcomingBills(userId, today, days),
      listUpcomingStatements(userId, today, days),
      listUpcomingInstallments(userId, today, days),
      listUpcomingCommitteePayments(userId, today, days),
    ]);
  return {
    overdue: [
      ...overdueBills.map(billItem),
      ...overdueStatements.map(statementItem),
      ...overdueInstallments.map(installmentItem),
      ...overdueCommittee.map(committeeItem),
    ].sort(byDue),
    dueSoon: [
      ...dueBills.map(billItem),
      ...dueStatements.map(statementItem),
      ...dueInstallments.map(installmentItem),
      ...dueCommittee.map(committeeItem),
    ].sort(byDue),
  };
}
