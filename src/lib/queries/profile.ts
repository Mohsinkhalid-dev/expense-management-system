import "server-only";

import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { bills, committeePayments, creditCardStatements, loanInstallments, profiles, type ProfileSettings } from "@/lib/db/schema";
import { todayISO } from "@/lib/dates";

export type ProfileDto = {
  id: string;
  email: string;
  displayName: string | null;
  currency: string;
  settings: Required<Pick<ProfileSettings, "reminderDays" | "emailReminders">>;
  lastReminderSentOn: string | null;
};

export const DEFAULT_REMINDER_DAYS = 3;

export function normaliseSettings(s: ProfileSettings | null | undefined): ProfileDto["settings"] {
  return {
    reminderDays: typeof s?.reminderDays === "number" ? s.reminderDays : DEFAULT_REMINDER_DAYS,
    emailReminders: s?.emailReminders ?? true,
  };
}

function toProfileDto(row: typeof profiles.$inferSelect): ProfileDto {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    currency: row.currency,
    settings: normaliseSettings(row.settings),
    lastReminderSentOn: row.lastReminderSentOn,
  };
}

export async function getProfile(userId: string): Promise<ProfileDto | null> {
  const row = await db.query.profiles.findFirst({ where: eq(profiles.id, userId) });
  return row ? toProfileDto(row) : null;
}

export type ShellData = { profile: ProfileDto; reminders: { overdue: number; dueSoon: number } };

type Payable = typeof bills | typeof creditCardStatements | typeof loanInstallments | typeof committeePayments;
const PAYABLES: Payable[] = [bills, creditCardStatements, loanInstallments, committeePayments];

/**
 * Everything the protected layout needs in ONE statement: the profile row plus the reminder-bell
 * counts, with the "due soon" window read from the profile's own reminderDays inside SQL. Same
 * semantics as getReminderCounts(userId, profile.settings.reminderDays) without the second round trip.
 */
export async function getShellData(userId: string, today = todayISO()): Promise<ShellData | null> {
  const days = sql`coalesce((${profiles.settings} ->> 'reminderDays')::int, ${DEFAULT_REMINDER_DAYS})`;
  const unpaidOf = (t: Payable) => sql`${t.userId} = ${profiles.id} and ${t.status} = 'unpaid'`;
  const overdue = sql.join(
    PAYABLES.map((t) => sql`(select count(*) from ${t} where ${unpaidOf(t)} and ${t.dueDate} < ${today})`),
    sql` + `,
  );
  const dueSoon = sql.join(
    PAYABLES.map(
      (t) =>
        sql`(select count(*) from ${t} where ${unpaidOf(t)} and ${t.dueDate} >= ${today} and ${t.dueDate} <= ${today}::date + ${days})`,
    ),
    sql` + `,
  );
  const [row] = await db
    .select({
      profile: profiles,
      overdue: sql<number>`(${overdue})::int`,
      dueSoon: sql<number>`(${dueSoon})::int`,
    })
    .from(profiles)
    .where(eq(profiles.id, userId));
  if (!row) return null;
  return { profile: toProfileDto(row.profile), reminders: { overdue: row.overdue, dueSoon: row.dueSoon } };
}

export async function listProfilesForReminders() {
  const rows = await db.select().from(profiles);
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    settings: normaliseSettings(row.settings),
    lastReminderSentOn: row.lastReminderSentOn,
  }));
}
