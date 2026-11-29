import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { todayISO } from "@/lib/dates";
import { getReminderItems } from "@/lib/queries/dashboard";
import { listProfilesForReminders } from "@/lib/queries/profile";
import {
  digestHtml,
  digestIsEmpty,
  digestSubject,
  digestText,
} from "@/lib/reminders/format";
import { sendEmail } from "@/lib/reminders/senders";
import { processPaymentAlerts } from "@/lib/reminders/alerts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily reminder digest. Triggered by Vercel Cron (see vercel.json) with
 * `Authorization: Bearer ${CRON_SECRET}`. Fails closed when the secret is missing and is
 * idempotent per day via profiles.last_reminder_sent_on. Also keeps the Supabase free-tier
 * project from pausing (one DB query per day).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  const today = todayISO();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const force = new URL(request.url).searchParams.get("force") === "1";

  const users = await listProfilesForReminders();
  const results: Record<
    string,
    { skipped?: string; email?: boolean; overdue?: number; dueSoon?: number }
  > = {};

  for (const u of users) {
    const key = u.id.slice(0, 8);
    if (!force && u.lastReminderSentOn === today) {
      results[key] = { skipped: "already sent today" };
      continue;
    }
    const digest = await getReminderItems(u.id, u.settings.reminderDays, today);
    if (digestIsEmpty(digest)) {
      results[key] = { skipped: "nothing due", overdue: 0, dueSoon: 0 };
      await db
        .update(profiles)
        .set({ lastReminderSentOn: today })
        .where(eq(profiles.id, u.id));
      continue;
    }
    const r: (typeof results)[string] = {
      overdue: digest.overdue.length,
      dueSoon: digest.dueSoon.length,
    };
    if (u.settings.emailReminders && u.email) {
      r.email = await sendEmail(
        u.email,
        digestSubject(digest),
        digestHtml(digest, today, appUrl),
        digestText(digest, today, appUrl),
      );
    }
    await db
      .update(profiles)
      .set({ lastReminderSentOn: today })
      .where(eq(profiles.id, u.id));
    results[key] = r;
  }

  // Per-payment alerts are idempotent on their own (last_sent_on), so a retried run is safe.
  const alerts = await processPaymentAlerts(today, appUrl);

  return NextResponse.json({
    ok: true,
    today,
    users: users.length,
    results,
    alerts: {
      users: alerts.users,
      sent: alerts.sent.length,
      failed: alerts.failed,
    },
  });
}
