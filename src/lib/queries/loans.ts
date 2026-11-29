import "server-only";

import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { loanInstallments, loans } from "@/lib/db/schema";
import type { LoanType } from "@/lib/db/schema";
import { overdueWhere, sumMoney, upcomingWhere } from "@/lib/db/filters";
import { addDaysISO, monthRange, todayISO } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { deriveStatus, type DerivedStatus } from "@/lib/status";

export type InstallmentDto = {
  id: string;
  loanId: string;
  installmentNo: number;
  dueDate: string;
  amount: number;
  status: "paid" | "unpaid";
  derivedStatus: DerivedStatus;
  paidOn: string | null;
  paidAmount: number | null;
  transactionId: string | null;
  notes: string | null;
};

export type LoanDto = {
  id: string;
  lenderName: string;
  loanType: LoanType;
  bankCode: string | null;
  borrowerName: string | null;
  title: string | null;
  principalAmount: number;
  /** Down payment paid up front (0 when none). */
  advanceAmount: number;
  totalPayable: number;
  remainingBalance: number;
  paidTotal: number;
  installmentAmount: number;
  installmentDay: number;
  startDate: string;
  totalInstallments: number;
  paidInstallments: number;
  /** Installments still unpaid (months left on the plan). */
  monthsRemaining: number;
  progressPct: number;
  status: "active" | "closed";
  notes: string | null;
  nextInstallment: InstallmentDto | null;
};

function toInstallmentDto(
  i: typeof loanInstallments.$inferSelect,
  today: string,
): InstallmentDto {
  return {
    id: i.id,
    loanId: i.loanId,
    installmentNo: i.installmentNo,
    dueDate: i.dueDate,
    amount: i.amount,
    status: i.status,
    derivedStatus: deriveStatus(i.status, i.dueDate, today),
    paidOn: i.paidOn,
    paidAmount: i.paidAmount,
    transactionId: i.transactionId,
    notes: i.notes,
  };
}

async function buildLoanDtos(
  userId: string,
  rows: (typeof loans.$inferSelect)[],
  today: string,
): Promise<LoanDto[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((l) => l.id);
  const stats = await db
    .select({
      loanId: loanInstallments.loanId,
      paidCount: sql<number>`count(*) filter (where ${loanInstallments.status} = 'paid')::int`,
      paidTotal:
        sql<number>`coalesce(sum(${loanInstallments.paidAmount}) filter (where ${loanInstallments.status} = 'paid'), 0)`.mapWith(
          Number,
        ),
    })
    .from(loanInstallments)
    .where(
      and(
        eq(loanInstallments.userId, userId),
        inArray(loanInstallments.loanId, ids),
      ),
    )
    .groupBy(loanInstallments.loanId);
  const statsById = new Map(stats.map((s) => [s.loanId, s]));
  const nextRows = await db
    .select()
    .from(loanInstallments)
    .where(
      and(
        eq(loanInstallments.userId, userId),
        inArray(loanInstallments.loanId, ids),
        eq(loanInstallments.status, "unpaid"),
      ),
    )
    .orderBy(
      asc(loanInstallments.dueDate),
      asc(loanInstallments.installmentNo),
    );
  const nextById = new Map<string, typeof loanInstallments.$inferSelect>();
  for (const r of nextRows)
    if (!nextById.has(r.loanId)) nextById.set(r.loanId, r);

  return rows.map((l) => {
    const s = statsById.get(l.id);
    const paidTotal = s?.paidTotal ?? 0;
    const next = nextById.get(l.id);
    return {
      id: l.id,
      lenderName: l.lenderName,
      loanType: l.loanType,
      bankCode: l.bankCode,
      borrowerName: l.borrowerName,
      title: l.title,
      principalAmount: l.principalAmount,
      advanceAmount: l.advanceAmount,
      totalPayable: l.totalPayable,
      remainingBalance: l.remainingBalance,
      paidTotal,
      installmentAmount: l.installmentAmount,
      installmentDay: l.installmentDay,
      startDate: l.startDate,
      totalInstallments: l.totalInstallments,
      paidInstallments: s?.paidCount ?? 0,
      monthsRemaining: Math.max(0, l.totalInstallments - (s?.paidCount ?? 0)),
      progressPct:
        l.totalPayable > 0
          ? Math.min(100, round2((paidTotal / l.totalPayable) * 100))
          : 0,
      status: l.status,
      notes: l.notes,
      nextInstallment: next ? toInstallmentDto(next, today) : null,
    };
  });
}

export async function listLoans(
  userId: string,
  opts: { includeClosed?: boolean } = {},
  today = todayISO(),
): Promise<LoanDto[]> {
  const rows = await db
    .select()
    .from(loans)
    .where(
      opts.includeClosed
        ? eq(loans.userId, userId)
        : and(eq(loans.userId, userId), eq(loans.status, "active")),
    )
    .orderBy(asc(loans.status), asc(loans.createdAt));
  return buildLoanDtos(userId, rows, today);
}

export async function getLoan(
  userId: string,
  id: string,
  today = todayISO(),
): Promise<LoanDto | null> {
  const rows = await db
    .select()
    .from(loans)
    .where(and(eq(loans.userId, userId), eq(loans.id, id)));
  const [dto] = await buildLoanDtos(userId, rows, today);
  return dto ?? null;
}

export async function listInstallments(
  userId: string,
  loanId: string,
  today = todayISO(),
): Promise<InstallmentDto[]> {
  const rows = await db
    .select()
    .from(loanInstallments)
    .where(
      and(
        eq(loanInstallments.userId, userId),
        eq(loanInstallments.loanId, loanId),
      ),
    )
    .orderBy(asc(loanInstallments.installmentNo));
  return rows.map((r) => toInstallmentDto(r, today));
}

export type LoansSummary = {
  totalRemaining: number;
  monthlyCommitment: number;
  activeLoans: number;
};

export async function getLoansSummary(userId: string): Promise<LoansSummary> {
  const [row] = await db
    .select({
      totalRemaining: sumMoney(loans.remainingBalance),
      monthlyCommitment: sumMoney(loans.installmentAmount),
      activeLoans: sql<number>`count(*)::int`,
    })
    .from(loans)
    .where(and(eq(loans.userId, userId), eq(loans.status, "active")));
  return {
    totalRemaining: row?.totalRemaining ?? 0,
    monthlyCommitment: row?.monthlyCommitment ?? 0,
    activeLoans: row?.activeLoans ?? 0,
  };
}

export type InstallmentDueDto = InstallmentDto & {
  lenderName: string;
  loanTitle: string | null;
  loanType: LoanType;
};

async function installmentsDue(
  userId: string,
  where: ReturnType<typeof and>,
  today: string,
): Promise<InstallmentDueDto[]> {
  const rows = await db
    .select({
      i: loanInstallments,
      lenderName: loans.lenderName,
      loanTitle: loans.title,
      loanType: loans.loanType,
    })
    .from(loanInstallments)
    .innerJoin(loans, eq(loanInstallments.loanId, loans.id))
    .where(and(eq(loanInstallments.userId, userId), where))
    .orderBy(asc(loanInstallments.dueDate));
  return rows.map(({ i, lenderName, loanTitle, loanType }) => ({
    ...toInstallmentDto(i, today),
    lenderName,
    loanTitle,
    loanType,
  }));
}

export async function listUpcomingInstallments(
  userId: string,
  today = todayISO(),
  days = 30,
) {
  return installmentsDue(
    userId,
    upcomingWhere(loanInstallments, today, days),
    today,
  );
}

export async function listOverdueInstallments(
  userId: string,
  today = todayISO(),
) {
  return installmentsDue(userId, overdueWhere(loanInstallments, today), today);
}

/** Installments due inside a month (dashboard status summary). */
export async function listInstallmentsForPeriod(
  userId: string,
  period: { month: number; year: number },
  today = todayISO(),
) {
  const { start, end } = monthRange(period);
  return installmentsDue(
    userId,
    sql`${loanInstallments.dueDate} between ${start} and ${end}`,
    today,
  );
}

export type InstallmentsWindow = {
  period: InstallmentDueDto[];
  upcoming: InstallmentDueDto[];
  overdue: InstallmentDueDto[];
};

/** listInstallmentsForPeriod + listUpcomingInstallments + listOverdueInstallments in ONE statement, for the dashboard. */
export async function listInstallmentsWindow(
  userId: string,
  period: { month: number; year: number },
  today = todayISO(),
  days = 30,
): Promise<InstallmentsWindow> {
  const { start, end } = monthRange(period);
  const all = await installmentsDue(
    userId,
    or(
      sql`${loanInstallments.dueDate} between ${start} and ${end}`,
      overdueWhere(loanInstallments, today),
      upcomingWhere(loanInstallments, today, days),
    ),
    today,
  );
  const horizon = addDaysISO(today, days);
  return {
    period: all.filter((i) => i.dueDate >= start && i.dueDate <= end),
    upcoming: all.filter(
      (i) =>
        i.status === "unpaid" && i.dueDate >= today && i.dueDate <= horizon,
    ),
    overdue: all.filter((i) => i.status === "unpaid" && i.dueDate < today),
  };
}
