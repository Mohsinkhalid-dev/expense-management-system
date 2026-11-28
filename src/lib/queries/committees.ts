import "server-only";

import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { committeePayments, committees } from "@/lib/db/schema";
import { overdueWhere, sumMoney, upcomingWhere } from "@/lib/db/filters";
import { addDaysISO, todayISO } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { deriveStatus, type DerivedStatus } from "@/lib/status";

export type CommitteePaymentDto = {
  id: string;
  committeeId: string;
  periodMonth: number;
  periodYear: number;
  dueDate: string;
  amount: number;
  status: "paid" | "unpaid";
  derivedStatus: DerivedStatus;
  paidOn: string | null;
  transactionId: string | null;
  notes: string | null;
};

export type CommitteeDto = {
  id: string;
  name: string;
  monthlyContribution: number;
  totalMonths: number | null;
  membersCount: number | null;
  startDate: string;
  dueDay: number;
  payoutDate: string | null;
  status: "active" | "completed";
  notes: string | null;
  totalPaid: number;
  monthsPaid: number;
  /** null when the committee is open-ended (no total months). */
  totalCommitment: number | null;
  remaining: number | null;
  monthsRemaining: number | null;
  progressPct: number | null;
  nextPayment: CommitteePaymentDto | null;
  overdueCount: number;
};

function toPaymentDto(p: typeof committeePayments.$inferSelect, today: string): CommitteePaymentDto {
  return {
    id: p.id,
    committeeId: p.committeeId,
    periodMonth: p.periodMonth,
    periodYear: p.periodYear,
    dueDate: p.dueDate,
    amount: p.amount,
    status: p.status,
    derivedStatus: deriveStatus(p.status, p.dueDate, today),
    paidOn: p.paidOn,
    transactionId: p.transactionId,
    notes: p.notes,
  };
}

async function buildDtos(userId: string, rows: (typeof committees.$inferSelect)[], today: string): Promise<CommitteeDto[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((c) => c.id);
  const stats = await db
    .select({
      committeeId: committeePayments.committeeId,
      paidCount: sql<number>`count(*) filter (where ${committeePayments.status} = 'paid')::int`,
      paidTotal: sql<number>`coalesce(sum(${committeePayments.amount}) filter (where ${committeePayments.status} = 'paid'), 0)`.mapWith(Number),
      overdueCount: sql<number>`count(*) filter (where ${overdueWhere(committeePayments, today)})::int`,
    })
    .from(committeePayments)
    .where(and(eq(committeePayments.userId, userId), inArray(committeePayments.committeeId, ids)))
    .groupBy(committeePayments.committeeId);
  const statsById = new Map(stats.map((s) => [s.committeeId, s]));
  const nextRows = await db
    .select()
    .from(committeePayments)
    .where(and(eq(committeePayments.userId, userId), inArray(committeePayments.committeeId, ids), eq(committeePayments.status, "unpaid")))
    .orderBy(asc(committeePayments.dueDate));
  const nextById = new Map<string, typeof committeePayments.$inferSelect>();
  for (const r of nextRows) if (!nextById.has(r.committeeId)) nextById.set(r.committeeId, r);

  return rows.map((c) => {
    const s = statsById.get(c.id);
    const totalPaid = s?.paidTotal ?? 0;
    const monthsPaid = s?.paidCount ?? 0;
    const totalCommitment = c.totalMonths ? round2(c.monthlyContribution * c.totalMonths) : null;
    const next = nextById.get(c.id);
    return {
      id: c.id,
      name: c.name,
      monthlyContribution: c.monthlyContribution,
      totalMonths: c.totalMonths,
      membersCount: c.membersCount,
      startDate: c.startDate,
      dueDay: c.dueDay,
      payoutDate: c.payoutDate,
      status: c.status,
      notes: c.notes,
      totalPaid,
      monthsPaid,
      totalCommitment,
      remaining: totalCommitment !== null ? Math.max(0, round2(totalCommitment - totalPaid)) : null,
      monthsRemaining: c.totalMonths ? Math.max(0, c.totalMonths - monthsPaid) : null,
      progressPct: totalCommitment ? Math.min(100, round2((totalPaid / totalCommitment) * 100)) : null,
      nextPayment: next ? toPaymentDto(next, today) : null,
      overdueCount: s?.overdueCount ?? 0,
    };
  });
}

export async function listCommittees(userId: string, opts: { includeCompleted?: boolean } = {}, today = todayISO()): Promise<CommitteeDto[]> {
  const rows = await db
    .select()
    .from(committees)
    .where(opts.includeCompleted ? eq(committees.userId, userId) : and(eq(committees.userId, userId), eq(committees.status, "active")))
    .orderBy(asc(committees.status), asc(committees.createdAt));
  return buildDtos(userId, rows, today);
}

export async function getCommittee(userId: string, id: string, today = todayISO()): Promise<CommitteeDto | null> {
  const rows = await db.select().from(committees).where(and(eq(committees.userId, userId), eq(committees.id, id)));
  const [dto] = await buildDtos(userId, rows, today);
  return dto ?? null;
}

export async function listCommitteePayments(userId: string, committeeId: string, today = todayISO()): Promise<CommitteePaymentDto[]> {
  const rows = await db
    .select()
    .from(committeePayments)
    .where(and(eq(committeePayments.userId, userId), eq(committeePayments.committeeId, committeeId)))
    .orderBy(asc(committeePayments.periodYear), asc(committeePayments.periodMonth));
  return rows.map((r) => toPaymentDto(r, today));
}

/** Payment rows for several committees in one query, grouped by committee id. */
export async function listCommitteePaymentsForCommittees(
  userId: string,
  committeeIds: string[],
  today = todayISO(),
): Promise<Record<string, CommitteePaymentDto[]>> {
  const result: Record<string, CommitteePaymentDto[]> = Object.fromEntries(committeeIds.map((id) => [id, []]));
  if (committeeIds.length === 0) return result;
  const rows = await db
    .select()
    .from(committeePayments)
    .where(and(eq(committeePayments.userId, userId), inArray(committeePayments.committeeId, committeeIds)))
    .orderBy(asc(committeePayments.periodYear), asc(committeePayments.periodMonth));
  for (const r of rows) (result[r.committeeId] ??= []).push(toPaymentDto(r, today));
  return result;
}

export type CommitteesSummary = { totalPaid: number; monthlyCommitment: number; activeCommittees: number };

export async function getCommitteesSummary(userId: string): Promise<CommitteesSummary> {
  const [row] = await db
    .select({
      monthlyCommitment: sumMoney(committees.monthlyContribution),
      n: sql<number>`count(*)::int`,
      totalPaid: sql<number>`coalesce((select sum(${committeePayments.amount}) from ${committeePayments} where ${committeePayments.userId} = ${userId} and ${committeePayments.status} = 'paid'), 0)`.mapWith(Number),
    })
    .from(committees)
    .where(and(eq(committees.userId, userId), eq(committees.status, "active")));
  return { totalPaid: row?.totalPaid ?? 0, monthlyCommitment: row?.monthlyCommitment ?? 0, activeCommittees: row?.n ?? 0 };
}

export type CommitteePaymentDueDto = CommitteePaymentDto & { committeeName: string };

async function paymentsDue(userId: string, where: ReturnType<typeof and>, today: string): Promise<CommitteePaymentDueDto[]> {
  const rows = await db
    .select({ p: committeePayments, committeeName: committees.name })
    .from(committeePayments)
    .innerJoin(committees, eq(committeePayments.committeeId, committees.id))
    .where(and(eq(committeePayments.userId, userId), where))
    .orderBy(asc(committeePayments.dueDate));
  return rows.map(({ p, committeeName }) => ({ ...toPaymentDto(p, today), committeeName }));
}

export async function listUpcomingCommitteePayments(userId: string, today = todayISO(), days = 30) {
  return paymentsDue(userId, upcomingWhere(committeePayments, today, days), today);
}

export async function listOverdueCommitteePayments(userId: string, today = todayISO()) {
  return paymentsDue(userId, overdueWhere(committeePayments, today), today);
}

export async function listCommitteePaymentsForPeriod(userId: string, period: { month: number; year: number }, today = todayISO()) {
  return paymentsDue(userId, and(eq(committeePayments.periodYear, period.year), eq(committeePayments.periodMonth, period.month)), today);
}

export type CommitteePaymentsWindow = {
  period: CommitteePaymentDueDto[];
  upcoming: CommitteePaymentDueDto[];
  overdue: CommitteePaymentDueDto[];
};

/** listCommitteePaymentsForPeriod + listUpcomingCommitteePayments + listOverdueCommitteePayments in ONE statement, for the dashboard. */
export async function listCommitteePaymentsWindow(
  userId: string,
  period: { month: number; year: number },
  today = todayISO(),
  days = 30,
): Promise<CommitteePaymentsWindow> {
  const all = await paymentsDue(
    userId,
    or(
      and(eq(committeePayments.periodYear, period.year), eq(committeePayments.periodMonth, period.month)),
      overdueWhere(committeePayments, today),
      upcomingWhere(committeePayments, today, days),
    ),
    today,
  );
  const horizon = addDaysISO(today, days);
  return {
    period: all.filter((p) => p.periodYear === period.year && p.periodMonth === period.month),
    upcoming: all.filter((p) => p.status === "unpaid" && p.dueDate >= today && p.dueDate <= horizon),
    overdue: all.filter((p) => p.status === "unpaid" && p.dueDate < today),
  };
}
