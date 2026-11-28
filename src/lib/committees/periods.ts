import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { db, type Tx } from "@/lib/db";
import { committeePayments, committees } from "@/lib/db/schema";
import { currentPeriod, dateForDay, periodFromISO, shiftPeriod, type Period } from "@/lib/dates";

export function periodIndex(p: Period) {
  return p.year * 12 + (p.month - 1);
}

type CommitteeShape = { startDate: string; totalMonths: number | null; dueDay: number; monthlyContribution: number };

/** Period rows from the start month through `through` (inclusive), capped by totalMonths when set. */
export function periodsFor(c: CommitteeShape, through: Period) {
  const start = periodFromISO(c.startDate);
  const count = c.totalMonths ?? Math.max(1, periodIndex(through) - periodIndex(start) + 1);
  const rows: { periodMonth: number; periodYear: number; dueDate: string; amount: number }[] = [];
  for (let i = 0; i < count; i++) {
    const p = shiftPeriod(start, i);
    rows.push({ periodMonth: p.month, periodYear: p.year, dueDate: dateForDay(p, c.dueDay), amount: c.monthlyContribution });
  }
  return rows;
}

export async function insertMissingPeriods(tx: Tx, userId: string, committeeId: string, c: CommitteeShape, through: Period) {
  const rows = periodsFor(c, through);
  if (rows.length === 0) return;
  await tx
    .insert(committeePayments)
    .values(rows.map((r) => ({ userId, committeeId, ...r })))
    .onConflictDoNothing({ target: [committeePayments.committeeId, committeePayments.periodYear, committeePayments.periodMonth] });
}

/**
 * Makes sure every active open-ended committee of `userId` has payment rows through
 * today + `monthsAhead`. Server-only helper for pages (NOT a Server Action): the caller
 * must pass the authenticated user's id. Idempotent and cheap when nothing is missing.
 */
export async function ensureCommitteePeriods(userId: string, monthsAhead = 3): Promise<void> {
  const open = await db
    .select()
    .from(committees)
    .where(and(eq(committees.userId, userId), eq(committees.status, "active"), sql`${committees.totalMonths} is null`));
  if (open.length === 0) return;
  const through = shiftPeriod(currentPeriod(), Math.min(Math.max(monthsAhead, 0), 12));
  await db.transaction(async (tx) => {
    for (const c of open) await insertMissingPeriods(tx, userId, c.id, c, through);
  });
}
