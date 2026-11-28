import { and, eq, gte, lt, lte, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { addDaysISO } from "@/lib/dates";

/** Any table with a stored status and a due date (bills, statements, installments, committee payments). */
export type PayableColumns = { status: PgColumn; dueDate: PgColumn };

/** unpaid AND due before today (today passed in from todayISO(), never SQL current_date). */
export function overdueWhere(t: PayableColumns, today: string): SQL {
  return and(eq(t.status, "unpaid"), lt(t.dueDate, today))!;
}

/** unpaid AND due today..today+days (inclusive). */
export function upcomingWhere(t: PayableColumns, today: string, days: number): SQL {
  return and(eq(t.status, "unpaid"), gte(t.dueDate, today), lte(t.dueDate, addDaysISO(today, days)))!;
}

/** Derived status expression for ordering/grouping in SQL: 'paid' | 'unpaid' | 'overdue'. */
export function derivedStatusSql(t: PayableColumns, today: string) {
  return sql<"paid" | "unpaid" | "overdue">`case when ${t.status} = 'paid' then 'paid' when ${t.dueDate} < ${today} then 'overdue' else 'unpaid' end`;
}

/** Sort key: overdue first, then unpaid, then paid. */
export function statusRankSql(t: PayableColumns, today: string) {
  return sql<number>`case when ${t.status} = 'paid' then 2 when ${t.dueDate} < ${today} then 0 else 1 end`;
}

/** coalesce(sum(col), 0) as a JS number. */
export function sumMoney(col: PgColumn | SQL) {
  return sql<number>`coalesce(sum(${col}), 0)`.mapWith(Number);
}
