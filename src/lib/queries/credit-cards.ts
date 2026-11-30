import "server-only";

import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { creditCardPayments, creditCardStatements, creditCards, documents } from "@/lib/db/schema";
import type { PaymentMethod } from "@/lib/db/schema";
import { overdueWhere, sumMoney, upcomingWhere } from "@/lib/db/filters";
import { getBank } from "@/lib/banks";
import { CARD_NETWORKS, type CardNetwork } from "@/lib/card-network";
import { addDaysISO, addMonthsClamped, currentPeriod, dateForDay, monthRange, nextDayAfter, periodFromISO, todayISO, type Period } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { deriveStatus, type DerivedStatus } from "@/lib/status";

export type CardDto = {
  id: string;
  bankCode: string;
  bankName: string;
  bankShortName: string;
  bankColor: string;
  lastFour: string;
  cardNetwork: CardNetwork | null;
  expiryMonth: number | null;
  expiryYear: number | null;
  cardholderName: string;
  creditLimit: number;
  outstandingBalance: number;
  availableCredit: number;
  utilisationPct: number;
  billingDay: number;
  dueDay: number;
  /** outstanding / limit × 100; may exceed 100 when over limit (bars clamp visually). */
  nextBillingDate: string;
  nextDueDate: string;
  annualFee: number;
  annualFeeMonth: number | null;
  marketFeePercent: number;
  marketAgentName: string | null;
  rewardPoints: number;
  pointsUsed: number;
  pointsRemaining: number;
  pointsExpiry: string | null;
  isActive: boolean;
  color: string | null;
  notes: string | null;
  latestStatement: {
    id: string;
    periodMonth: number;
    periodYear: number;
    dueDate: string;
    totalDue: number;
    remaining: number;
    derivedStatus: DerivedStatus;
    paidViaAgent: boolean;
  } | null;
};

export type StatementDto = {
  id: string;
  cardId: string;
  periodMonth: number;
  periodYear: number;
  statementDate: string;
  dueDate: string;
  totalDue: number;
  minimumDue: number | null;
  status: "paid" | "unpaid";
  derivedStatus: DerivedStatus;
  paidOn: string | null;
  paidTotal: number;
  remaining: number;
  /** At least one payment on this statement went through a market agent. */
  paidViaAgent: boolean;
  notes: string | null;
  document: { id: string; fileName: string; sizeBytes: number; createdAt: string } | null;
};

export type CardPaymentDto = {
  id: string;
  cardId: string;
  statementId: string | null;
  statementLabel: string | null;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  feePercent: number;
  feeAmount: number;
  totalPaid: number;
  notes: string | null;
  transactionId: string | null;
};

/** Next date on/after today whose day-of-month is `day` (clamped for short months). */
export function nextOccurrence(day: number, today = todayISO()): string {
  const period = periodFromISO(today);
  const thisMonth = dateForDay(period, day);
  return thisMonth >= today ? thisMonth : addMonthsClamped(today, 1, day);
}

function toCardDto(
  c: typeof creditCards.$inferSelect,
  latest: StatementDto | null,
  today: string,
): CardDto {
  const bank = getBank(c.bankCode);
  const available = Math.max(0, round2(c.creditLimit - c.outstandingBalance));
  const nextBillingDate = nextOccurrence(c.billingDay, today);
  return {
    id: c.id,
    bankCode: c.bankCode,
    bankName: bank.name,
    bankShortName: bank.shortName,
    bankColor: bank.color,
    lastFour: c.lastFour,
    cardNetwork: (CARD_NETWORKS as readonly string[]).includes(c.cardNetwork ?? "") ? (c.cardNetwork as CardNetwork) : null,
    expiryMonth: c.expiryMonth,
    expiryYear: c.expiryYear,
    cardholderName: c.cardholderName,
    creditLimit: c.creditLimit,
    outstandingBalance: c.outstandingBalance,
    availableCredit: available,
    utilisationPct: c.creditLimit > 0 ? round2((c.outstandingBalance / c.creditLimit) * 100) : 0,
    billingDay: c.billingDay,
    dueDay: c.dueDay,
    nextBillingDate,
    // The due day belongs to a statement, not to today: a card billed on the 18th and due on
    // the 6th is due the 6th *after* its next statement. Anchoring on today would report the
    // 6th of the month the statement has not been issued in yet. An unpaid statement already
    // carries the real date, so it wins.
    nextDueDate:
      latest && latest.derivedStatus !== "paid"
        ? latest.dueDate
        : nextDayAfter(nextBillingDate, c.dueDay),
    annualFee: c.annualFee,
    annualFeeMonth: c.annualFeeMonth,
    marketFeePercent: c.marketFeePercent,
    marketAgentName: c.marketAgentName,
    rewardPoints: c.rewardPoints,
    pointsUsed: c.pointsUsed,
    pointsRemaining: Math.max(0, c.rewardPoints - c.pointsUsed),
    pointsExpiry: c.pointsExpiry,
    isActive: c.isActive,
    color: c.color,
    notes: c.notes,
    latestStatement: latest
      ? {
          id: latest.id,
          periodMonth: latest.periodMonth,
          periodYear: latest.periodYear,
          dueDate: latest.dueDate,
          totalDue: latest.totalDue,
          remaining: latest.remaining,
          derivedStatus: latest.derivedStatus,
          paidViaAgent: latest.paidViaAgent,
        }
      : null,
  };
}

const paidTotalSql = sql<number>`coalesce((select sum(${creditCardPayments.amount}) from ${creditCardPayments} where ${creditCardPayments.statementId} = ${creditCardStatements.id}), 0)`.mapWith(Number);

const paidViaAgentSql = sql<boolean>`exists(select 1 from ${creditCardPayments} where ${creditCardPayments.statementId} = ${creditCardStatements.id} and ${creditCardPayments.method} = 'market')`;

const statementColumns = {
  s: creditCardStatements,
  paidTotal: paidTotalSql,
  paidViaAgent: paidViaAgentSql,
  docId: documents.id,
  docName: documents.fileName,
  docSize: documents.sizeBytes,
  docCreatedAt: documents.createdAt,
};

type StatementRow = {
  s: typeof creditCardStatements.$inferSelect;
  paidTotal: number;
  paidViaAgent: boolean;
  docId: string | null;
  docName: string | null;
  docSize: number | null;
  docCreatedAt: Date | null;
};

function documentJoin(userId: string) {
  return and(eq(documents.userId, userId), eq(documents.entityType, "credit_card_statement"), eq(documents.entityId, creditCardStatements.id));
}

function toStatementDto({ s, paidTotal, paidViaAgent, docId, docName, docSize, docCreatedAt }: StatementRow, today: string): StatementDto {
  return {
    id: s.id,
    cardId: s.cardId,
    periodMonth: s.periodMonth,
    periodYear: s.periodYear,
    statementDate: s.statementDate,
    dueDate: s.dueDate,
    totalDue: s.totalDue,
    minimumDue: s.minimumDue,
    status: s.status,
    derivedStatus: deriveStatus(s.status, s.dueDate, today),
    paidOn: s.paidOn,
    paidTotal,
    remaining: Math.max(0, round2(s.totalDue - paidTotal)),
    paidViaAgent: Boolean(paidViaAgent),
    notes: s.notes,
    document: docId
      ? { id: docId, fileName: docName!, sizeBytes: docSize!, createdAt: docCreatedAt!.toISOString() }
      : null,
  };
}

async function statementsWithTotals(userId: string, where: ReturnType<typeof and>, today: string): Promise<StatementDto[]> {
  const rows = await db
    .select(statementColumns)
    .from(creditCardStatements)
    .leftJoin(documents, documentJoin(userId))
    .where(and(eq(creditCardStatements.userId, userId), where))
    .orderBy(desc(creditCardStatements.periodYear), desc(creditCardStatements.periodMonth));
  return rows.map((r) => toStatementDto(r, today));
}

export async function listCards(userId: string, opts: { includeInactive?: boolean } = {}, today = todayISO()): Promise<CardDto[]> {
  const cards = await db
    .select()
    .from(creditCards)
    .where(opts.includeInactive ? eq(creditCards.userId, userId) : and(eq(creditCards.userId, userId), eq(creditCards.isActive, true)))
    .orderBy(desc(creditCards.isActive), asc(creditCards.createdAt));
  if (cards.length === 0) return [];
  const statements = await statementsWithTotals(userId, inArray(creditCardStatements.cardId, cards.map((c) => c.id)), today);
  const latestByCard = new Map<string, StatementDto>();
  for (const s of statements) if (!latestByCard.has(s.cardId)) latestByCard.set(s.cardId, s); // already sorted desc
  return cards.map((c) => toCardDto(c, latestByCard.get(c.id) ?? null, today));
}

export async function getCard(userId: string, id: string, today = todayISO()): Promise<CardDto | null> {
  const [c] = await db.select().from(creditCards).where(and(eq(creditCards.userId, userId), eq(creditCards.id, id)));
  if (!c) return null;
  const statements = await statementsWithTotals(userId, eq(creditCardStatements.cardId, id), today);
  return toCardDto(c, statements[0] ?? null, today);
}

export async function listStatements(userId: string, cardId: string, today = todayISO()): Promise<StatementDto[]> {
  return statementsWithTotals(userId, eq(creditCardStatements.cardId, cardId), today);
}

export async function listPayments(userId: string, cardId: string): Promise<CardPaymentDto[]> {
  const rows = await db
    .select({
      p: creditCardPayments,
      sMonth: creditCardStatements.periodMonth,
      sYear: creditCardStatements.periodYear,
    })
    .from(creditCardPayments)
    .leftJoin(creditCardStatements, eq(creditCardPayments.statementId, creditCardStatements.id))
    .where(and(eq(creditCardPayments.userId, userId), eq(creditCardPayments.cardId, cardId)))
    .orderBy(desc(creditCardPayments.paymentDate), desc(creditCardPayments.createdAt));
  return rows.map(({ p, sMonth, sYear }) => ({
    id: p.id,
    cardId: p.cardId,
    statementId: p.statementId,
    statementLabel: sMonth && sYear ? `${String(sMonth).padStart(2, "0")}/${sYear}` : null,
    amount: p.amount,
    paymentDate: p.paymentDate,
    method: p.method,
    feePercent: p.feePercent,
    feeAmount: p.feeAmount,
    totalPaid: p.totalPaid,
    notes: p.notes,
    transactionId: p.transactionId,
  }));
}

export type CardsSummary = {
  totalOutstanding: number;
  totalLimit: number;
  activeCards: number;
  totalAnnualFees: number;
  /** Market-agent fees actually paid (all cards) in the period's month and in its year. */
  agentFeesMonth: number;
  agentFeesYear: number;
  /** Card bill amounts settled through market agents (fee excluded), same windows. */
  agentPaidMonth: number;
  agentPaidYear: number;
};

export async function getCardsSummary(userId: string, period: Period = currentPeriod()): Promise<CardsSummary> {
  const { start, end } = monthRange(period);
  const yearStart = `${period.year}-01-01`;
  const yearEnd = `${period.year}-12-31`;
  const agentSum = (column: typeof creditCardPayments.feeAmount | typeof creditCardPayments.amount, from: string, to: string) =>
    sql<number>`coalesce((select sum(${column}) from ${creditCardPayments} where ${creditCardPayments.userId} = ${userId} and ${creditCardPayments.method} = 'market' and ${creditCardPayments.paymentDate} between ${from} and ${to}), 0)`.mapWith(Number);
  const [row] = await db
    .select({
      totalOutstanding: sumMoney(creditCards.outstandingBalance),
      totalLimit: sumMoney(creditCards.creditLimit),
      totalAnnualFees: sumMoney(creditCards.annualFee),
      activeCards: sql<number>`count(*)::int`,
      agentFeesMonth: agentSum(creditCardPayments.feeAmount, start, end),
      agentFeesYear: agentSum(creditCardPayments.feeAmount, yearStart, yearEnd),
      agentPaidMonth: agentSum(creditCardPayments.amount, start, end),
      agentPaidYear: agentSum(creditCardPayments.amount, yearStart, yearEnd),
    })
    .from(creditCards)
    .where(and(eq(creditCards.userId, userId), eq(creditCards.isActive, true)));
  return {
    totalOutstanding: row?.totalOutstanding ?? 0,
    totalLimit: row?.totalLimit ?? 0,
    totalAnnualFees: row?.totalAnnualFees ?? 0,
    activeCards: row?.activeCards ?? 0,
    agentFeesMonth: row?.agentFeesMonth ?? 0,
    agentFeesYear: row?.agentFeesYear ?? 0,
    agentPaidMonth: row?.agentPaidMonth ?? 0,
    agentPaidYear: row?.agentPaidYear ?? 0,
  };
}

export type StatementDueDto = StatementDto & { bankCode: string; bankName: string; lastFour: string };

function toDueDto(r: StatementRow & { bankCode: string; lastFour: string }, today: string): StatementDueDto {
  const bank = getBank(r.bankCode);
  return { ...toStatementDto(r, today), bankCode: bank.code, bankName: bank.shortName, lastFour: r.lastFour };
}

/** One statement: statements + paid totals + document + card, active cards only (inactive cards stay off the dashboard and reminders). */
function dueSelect(userId: string) {
  return db
    .select({ ...statementColumns, bankCode: creditCards.bankCode, lastFour: creditCards.lastFour })
    .from(creditCardStatements)
    .innerJoin(creditCards, and(eq(creditCards.id, creditCardStatements.cardId), eq(creditCards.isActive, true)))
    .leftJoin(documents, documentJoin(userId));
}

async function statementsDue(userId: string, where: ReturnType<typeof and>, today: string): Promise<StatementDueDto[]> {
  const rows = await dueSelect(userId)
    .where(and(eq(creditCardStatements.userId, userId), where))
    .orderBy(asc(creditCardStatements.dueDate));
  return rows.map((r) => toDueDto(r, today));
}

export async function listUpcomingStatements(userId: string, today = todayISO(), days = 30) {
  return statementsDue(userId, upcomingWhere(creditCardStatements, today, days), today);
}

export async function listOverdueStatements(userId: string, today = todayISO()) {
  return statementsDue(userId, overdueWhere(creditCardStatements, today), today);
}

/** Statements with a due date inside the month (for the dashboard's paid/unpaid/overdue summary). */
export async function listStatementsForPeriod(userId: string, period: { month: number; year: number }, today = todayISO()) {
  return statementsDue(
    userId,
    and(eq(creditCardStatements.periodYear, period.year), eq(creditCardStatements.periodMonth, period.month)),
    today,
  );
}

export type StatementsWindow = { period: StatementDueDto[]; upcoming: StatementDueDto[]; overdue: StatementDueDto[] };

/** listStatementsForPeriod + listUpcomingStatements + listOverdueStatements in ONE statement, for the dashboard. */
export async function listStatementsWindow(
  userId: string,
  period: { month: number; year: number },
  today = todayISO(),
  days = 30,
): Promise<StatementsWindow> {
  const rows = await dueSelect(userId)
    .where(
      and(
        eq(creditCardStatements.userId, userId),
        or(
          and(eq(creditCardStatements.periodYear, period.year), eq(creditCardStatements.periodMonth, period.month)),
          overdueWhere(creditCardStatements, today),
          upcomingWhere(creditCardStatements, today, days),
        ),
      ),
    )
    .orderBy(asc(creditCardStatements.dueDate));
  const all = rows.map((r) => toDueDto(r, today));
  const horizon = addDaysISO(today, days);
  return {
    period: all.filter((s) => s.periodYear === period.year && s.periodMonth === period.month),
    upcoming: all.filter((s) => s.status === "unpaid" && s.dueDate >= today && s.dueDate <= horizon),
    overdue: all.filter((s) => s.status === "unpaid" && s.dueDate < today),
  };
}

export type DocumentDto = { id: string; bucket: string; storagePath: string; fileName: string; mimeType: string; sizeBytes: number };

export async function getDocument(userId: string, id: string): Promise<DocumentDto | null> {
  const [d] = await db.select().from(documents).where(and(eq(documents.userId, userId), eq(documents.id, id)));
  return d ? { id: d.id, bucket: d.bucket, storagePath: d.storagePath, fileName: d.fileName, mimeType: d.mimeType, sizeBytes: d.sizeBytes } : null;
}

/** All documents belonging to a card's statements (Documents section on the card page). */
export async function listCardDocuments(userId: string, cardId: string) {
  const rows = await db
    .select({
      id: documents.id,
      fileName: documents.fileName,
      sizeBytes: documents.sizeBytes,
      createdAt: documents.createdAt,
      statementId: creditCardStatements.id,
      periodMonth: creditCardStatements.periodMonth,
      periodYear: creditCardStatements.periodYear,
    })
    .from(documents)
    .innerJoin(
      creditCardStatements,
      and(eq(documents.entityType, "credit_card_statement"), eq(documents.entityId, creditCardStatements.id)),
    )
    .where(and(eq(documents.userId, userId), eq(creditCardStatements.cardId, cardId)))
    .orderBy(desc(creditCardStatements.periodYear), desc(creditCardStatements.periodMonth));
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}
