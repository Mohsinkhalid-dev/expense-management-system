import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { paymentAlerts } from "@/lib/db/schema";
import { daysUntil, todayISO } from "@/lib/dates";
import { getReminderItems, type PayableItem } from "@/lib/queries/dashboard";
import {
  alertKey,
  listEnabledAlertsByUser,
} from "@/lib/queries/payment-alerts";
import {
  MAX_DAYS_BEFORE,
  planAlertStage,
  type AlertStage,
} from "@/lib/payment-alerts";
import { alertHtml, alertSubject, alertText } from "./format";
import { sendEmail } from "./senders";

export type AlertSender = (
  to: string,
  subject: string,
  html: string,
  text: string,
) => Promise<boolean>;

export type AlertRunResult = {
  users: number;
  sent: { userId: string; kind: string; stage: AlertStage }[];
  failed: number;
};

/**
 * Daily pass over every enabled per-payment alert (called by the cron after the digest).
 * An item that is paid or deleted simply no longer appears in the due lists, so its alert is
 * silently skipped. A failed send leaves the alert untouched so the next run retries it.
 */
export async function processPaymentAlerts(
  today = todayISO(),
  appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  send: AlertSender = sendEmail,
): Promise<AlertRunResult> {
  const batches = await listEnabledAlertsByUser();
  const result: AlertRunResult = { users: batches.length, sent: [], failed: 0 };
  for (const batch of batches) {
    const { overdue, dueSoon } = await getReminderItems(
      batch.userId,
      MAX_DAYS_BEFORE,
      today,
    );
    const items = new Map<string, PayableItem>(
      [...overdue, ...dueSoon].map((i) => [alertKey(i.kind, i.id), i]),
    );
    for (const alert of batch.alerts) {
      const item = items.get(alertKey(alert.kind, alert.sourceId));
      if (!item) continue;
      const stage = planAlertStage(
        alert,
        daysUntil(item.dueDate, today),
        today,
      );
      if (!stage) continue;
      const ok = await send(
        batch.email,
        alertSubject(item, stage, today),
        alertHtml(item, stage, today, appUrl),
        alertText(item, stage, today, appUrl),
      );
      if (!ok) {
        result.failed += 1;
        continue;
      }
      await db
        .update(paymentAlerts)
        .set({ lastSentOn: today, lastStage: stage })
        .where(eq(paymentAlerts.id, alert.id));
      result.sent.push({ userId: batch.userId, kind: alert.kind, stage });
    }
  }
  return result;
}
