import "server-only";

import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { bills, committeePayments, creditCardStatements, loanInstallments } from "@/lib/db/schema";
import { todayISO } from "@/lib/dates";
import { overdueWhere, upcomingWhere } from "@/lib/db/filters";

/** One cheap query for the bell badge: overdue count + due-within-days count across all payables. */
export async function getReminderCounts(userId: string, days: number, today = todayISO()) {
  const part = (t: typeof bills | typeof creditCardStatements | typeof loanInstallments | typeof committeePayments) =>
    db
      .select({
        overdue: sql<number>`count(*) filter (where ${overdueWhere(t, today)})::int`,
        dueSoon: sql<number>`count(*) filter (where ${upcomingWhere(t, today, days)})::int`,
      })
      .from(t)
      .where(and(eq(t.userId, userId), eq(t.status, "unpaid")));
  const rows = await Promise.all([part(bills), part(creditCardStatements), part(loanInstallments), part(committeePayments)]);
  return rows.reduce(
    (acc, [r]) => ({ overdue: acc.overdue + (r?.overdue ?? 0), dueSoon: acc.dueSoon + (r?.dueSoon ?? 0) }),
    { overdue: 0, dueSoon: 0 },
  );
}
