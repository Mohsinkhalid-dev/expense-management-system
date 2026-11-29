import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { activityLogs } from "@/lib/db/schema";
import {
  activityLabel,
  activityModule,
  type ActivityModule,
  type ActivityStatus,
} from "@/lib/activity";

export type ActivityDto = {
  id: string;
  operation: string;
  label: string;
  module: ActivityModule;
  status: ActivityStatus;
  message: string | null;
  /** ISO timestamp (UTC). */
  createdAt: string;
};

export type ActivitySummary = {
  actionsLast7Days: number;
  errorsLast7Days: number;
  lastActivityAt: string | null;
};

export async function listActivity(
  userId: string,
  opts: { status?: ActivityStatus; limit?: number } = {},
): Promise<ActivityDto[]> {
  const where = opts.status
    ? and(eq(activityLogs.userId, userId), eq(activityLogs.status, opts.status))
    : eq(activityLogs.userId, userId);
  const rows = await db
    .select()
    .from(activityLogs)
    .where(where)
    .orderBy(desc(activityLogs.createdAt), desc(activityLogs.id))
    .limit(Math.min(500, opts.limit ?? 200));
  return rows.map((r) => ({
    id: r.id,
    operation: r.operation,
    label: activityLabel(r.operation),
    module: activityModule(r.operation),
    status: r.status,
    message: r.message,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function getActivitySummary(
  userId: string,
): Promise<ActivitySummary> {
  const [row] = await db
    .select({
      actions: sql<number>`count(*) filter (where ${activityLogs.status} = 'ok')::int`,
      errors: sql<number>`count(*) filter (where ${activityLogs.status} = 'error')::int`,
    })
    .from(activityLogs)
    .where(
      and(
        eq(activityLogs.userId, userId),
        gte(activityLogs.createdAt, sql`now() - interval '7 days'`),
      ),
    );
  const [last] = await db
    .select({ createdAt: activityLogs.createdAt })
    .from(activityLogs)
    .where(eq(activityLogs.userId, userId))
    .orderBy(desc(activityLogs.createdAt))
    .limit(1);
  return {
    actionsLast7Days: row?.actions ?? 0,
    errorsLast7Days: row?.errors ?? 0,
    lastActivityAt: last?.createdAt.toISOString() ?? null,
  };
}
