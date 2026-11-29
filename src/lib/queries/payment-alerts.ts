import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { paymentAlerts, profiles } from "@/lib/db/schema";
import { daysUntil, todayISO } from "@/lib/dates";
import { getReminderItems, type PayableItem } from "@/lib/queries/dashboard";
import {
  MAX_DAYS_BEFORE,
  type AlertKind,
  type AlertStage,
} from "@/lib/payment-alerts";

export type AlertDto = {
  id: string;
  enabled: boolean;
  daysBefore: number;
  remindWhenOverdue: boolean;
  lastSentOn: string | null;
  lastStage: AlertStage | null;
};

/** A payable that is overdue or due within the next 30 days, with its alert (if one was ever set). */
export type DuePayableDto = PayableItem & {
  kind: AlertKind;
  daysLeft: number;
  alert: AlertDto | null;
};

export const alertKey = (kind: string, sourceId: string) =>
  `${kind}:${sourceId}`;

function toAlertDto(a: typeof paymentAlerts.$inferSelect): AlertDto {
  return {
    id: a.id,
    enabled: a.enabled,
    daysBefore: a.daysBefore,
    remindWhenOverdue: a.remindWhenOverdue,
    lastSentOn: a.lastSentOn,
    lastStage: a.lastStage,
  };
}

/** Everything unpaid that is overdue or due within 30 days, newest due first, with alert state. */
export async function listDuePayables(
  userId: string,
  today = todayISO(),
): Promise<DuePayableDto[]> {
  const [{ overdue, dueSoon }, alerts] = await Promise.all([
    getReminderItems(userId, MAX_DAYS_BEFORE, today),
    db.select().from(paymentAlerts).where(eq(paymentAlerts.userId, userId)),
  ]);
  const byKey = new Map(
    alerts.map((a) => [alertKey(a.kind, a.sourceId), toAlertDto(a)]),
  );
  return [...overdue, ...dueSoon].map((item) => ({
    ...item,
    daysLeft: daysUntil(item.dueDate, today),
    alert: byKey.get(alertKey(item.kind, item.id)) ?? null,
  }));
}

export type UserAlertBatch = {
  userId: string;
  email: string;
  alerts: (AlertDto & { kind: AlertKind; sourceId: string })[];
};

/** Enabled alerts for every user, grouped per user with the address to send to (cron). */
export async function listEnabledAlertsByUser(): Promise<UserAlertBatch[]> {
  const rows = await db
    .select({ alert: paymentAlerts, email: profiles.email })
    .from(paymentAlerts)
    .innerJoin(profiles, eq(profiles.id, paymentAlerts.userId))
    .where(eq(paymentAlerts.enabled, true));
  const byUser = new Map<string, UserAlertBatch>();
  for (const { alert, email } of rows) {
    const batch = byUser.get(alert.userId) ?? {
      userId: alert.userId,
      email,
      alerts: [],
    };
    batch.alerts.push({
      ...toAlertDto(alert),
      kind: alert.kind,
      sourceId: alert.sourceId,
    });
    byUser.set(alert.userId, batch);
  }
  return [...byUser.values()];
}
