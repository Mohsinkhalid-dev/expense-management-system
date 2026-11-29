import "server-only";
import { after } from "next/server";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { activityLogs } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth";
import { UNLOGGED_OPERATIONS, type ActivityStatus } from "@/lib/activity";
import type { ActionResult } from "@/lib/actions/_shared";

/** Rows older than this are pruned opportunistically whenever a new one is written. */
const RETENTION_DAYS = 90;

/**
 * Writes one activity row. Only the operation name, the outcome and the user-facing message are
 * stored — never submitted values, so no amounts, names or card digits end up in the log.
 */
export async function logActivity(
  userId: string,
  operation: string,
  status: ActivityStatus,
  message: string | null = null,
): Promise<void> {
  try {
    await db
      .insert(activityLogs)
      .values({ userId, operation, status, message });
    // Roughly one prune per twenty writes keeps the table bounded without a cron.
    if (Math.random() < 0.05) {
      await db
        .delete(activityLogs)
        .where(
          and(
            eq(activityLogs.userId, userId),
            lt(
              activityLogs.createdAt,
              sql`now() - make_interval(days => ${RETENTION_DAYS})`,
            ),
          ),
        );
    }
  } catch (error) {
    // The log must never break the action that produced it.
    console.error(
      "[activity-log]",
      error instanceof Error ? error.message : error,
    );
  }
}

/**
 * Called by run()/guard() with the finished result. The row is written after the response is sent
 * (`after`), so the user never waits for it; outside a request (tests) it is written inline.
 */
export async function recordActivity<T>(
  operation: string,
  result: ActionResult<T>,
): Promise<void> {
  if (UNLOGGED_OPERATIONS.has(operation)) return;
  const userId = await requireUserId().catch(() => null);
  if (!userId) return;
  const status: ActivityStatus = result.ok ? "ok" : "error";
  const message = result.ok ? null : result.error;
  const write = () => logActivity(userId, operation, status, message);
  try {
    after(write);
  } catch {
    await write();
  }
}
