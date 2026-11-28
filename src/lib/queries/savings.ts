import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { savingsContributions, savingsGoals } from "@/lib/db/schema";
import { monthRange, type Period } from "@/lib/dates";
import { round2 } from "@/lib/money";

export type GoalDto = {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  remaining: number;
  progressPct: number;
  deadline: string | null;
  color: string | null;
  icon: string | null;
  status: "active" | "completed" | "archived";
  notes: string | null;
  lastContributionDate: string | null;
  contributionsCount: number;
};

export type ContributionDto = {
  id: string;
  goalId: string;
  kind: "deposit" | "withdrawal";
  amount: number;
  date: string;
  notes: string | null;
  transactionId: string | null;
};

const signedAmount = sql<number>`coalesce(sum(case when ${savingsContributions.kind} = 'deposit' then ${savingsContributions.amount} else -${savingsContributions.amount} end), 0)`.mapWith(Number);

async function buildDtos(rows: (typeof savingsGoals.$inferSelect)[]): Promise<GoalDto[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((g) => g.id);
  const stats = await db
    .select({
      goalId: savingsContributions.goalId,
      current: signedAmount,
      last: sql<string | null>`max(${savingsContributions.date})`,
      n: sql<number>`count(*)::int`,
    })
    .from(savingsContributions)
    .where(inArray(savingsContributions.goalId, ids))
    .groupBy(savingsContributions.goalId);
  const byId = new Map(stats.map((s) => [s.goalId, s]));
  return rows.map((g) => {
    const s = byId.get(g.id);
    const current = Math.max(0, round2(s?.current ?? 0));
    return {
      id: g.id,
      name: g.name,
      targetAmount: g.targetAmount,
      currentAmount: current,
      remaining: Math.max(0, round2(g.targetAmount - current)),
      progressPct: g.targetAmount > 0 ? Math.min(100, round2((current / g.targetAmount) * 100)) : 0,
      deadline: g.deadline,
      color: g.color,
      icon: g.icon,
      status: g.status,
      notes: g.notes,
      lastContributionDate: s?.last ?? null,
      contributionsCount: s?.n ?? 0,
    };
  });
}

export async function listGoals(userId: string, opts: { includeArchived?: boolean } = {}): Promise<GoalDto[]> {
  const rows = await db
    .select()
    .from(savingsGoals)
    .where(
      opts.includeArchived
        ? eq(savingsGoals.userId, userId)
        : and(eq(savingsGoals.userId, userId), sql`${savingsGoals.status} <> 'archived'`),
    )
    .orderBy(asc(savingsGoals.status), asc(savingsGoals.createdAt));
  return buildDtos(rows);
}

export async function getGoal(userId: string, id: string): Promise<GoalDto | null> {
  const rows = await db.select().from(savingsGoals).where(and(eq(savingsGoals.userId, userId), eq(savingsGoals.id, id)));
  const [dto] = await buildDtos(rows);
  return dto ?? null;
}

export async function listContributions(userId: string, goalId: string): Promise<ContributionDto[]> {
  const rows = await db
    .select()
    .from(savingsContributions)
    .where(and(eq(savingsContributions.userId, userId), eq(savingsContributions.goalId, goalId)))
    .orderBy(desc(savingsContributions.date), desc(savingsContributions.createdAt));
  return rows.map((r) => ({
    id: r.id,
    goalId: r.goalId,
    kind: r.kind,
    amount: r.amount,
    date: r.date,
    notes: r.notes,
    transactionId: r.transactionId,
  }));
}

/** Contribution rows for several goals in one query, grouped by goal id (newest first). */
export async function listContributionsForGoals(userId: string, goalIds: string[]): Promise<Record<string, ContributionDto[]>> {
  const result: Record<string, ContributionDto[]> = Object.fromEntries(goalIds.map((id) => [id, []]));
  if (goalIds.length === 0) return result;
  const rows = await db
    .select()
    .from(savingsContributions)
    .where(and(eq(savingsContributions.userId, userId), inArray(savingsContributions.goalId, goalIds)))
    .orderBy(desc(savingsContributions.date), desc(savingsContributions.createdAt));
  for (const r of rows) {
    (result[r.goalId] ??= []).push({ id: r.id, goalId: r.goalId, kind: r.kind, amount: r.amount, date: r.date, notes: r.notes, transactionId: r.transactionId });
  }
  return result;
}

export type SavingsSummary = { totalSaved: number; totalTarget: number; activeGoals: number; monthDeposits: number };

/** Totals across non-archived goals; `monthDeposits` = deposits − withdrawals inside the period. */
export async function getSavingsSummary(userId: string, period: Period): Promise<SavingsSummary> {
  const { start, end } = monthRange(period);
  // One statement: the active-goal aggregates come from the FROM clause, the two contribution
  // sums are scalar subqueries (aliased c/g so they never collide with the outer savings_goals).
  const signed = sql`sum(case when c.kind = 'deposit' then c.amount else -c.amount end)`;
  const [row] = await db
    .select({
      totalTarget: sql<number>`coalesce(sum(${savingsGoals.targetAmount}), 0)`.mapWith(Number),
      n: sql<number>`count(*)::int`,
      totalSaved: sql<number>`coalesce((select ${signed} from ${savingsContributions} c join ${savingsGoals} g on g.id = c.goal_id where c.user_id = ${userId} and g.status <> 'archived'), 0)`.mapWith(Number),
      monthDeposits: sql<number>`coalesce((select ${signed} from ${savingsContributions} c where c.user_id = ${userId} and c.date between ${start} and ${end}), 0)`.mapWith(Number),
    })
    .from(savingsGoals)
    .where(and(eq(savingsGoals.userId, userId), eq(savingsGoals.status, "active")));
  return {
    totalSaved: Math.max(0, round2(row?.totalSaved ?? 0)),
    totalTarget: row?.totalTarget ?? 0,
    activeGoals: row?.n ?? 0,
    monthDeposits: round2(row?.monthDeposits ?? 0),
  };
}
