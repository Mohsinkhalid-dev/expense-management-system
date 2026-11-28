"use server";

import { requireUserId } from "@/lib/auth";
import { getReminderItems, type PayableItem } from "@/lib/queries/dashboard";
import { getProfile } from "@/lib/queries/profile";
import { fail, ok, run, UNAUTHENTICATED, type ActionResult } from "./_shared";

export async function fetchReminders(): Promise<ActionResult<{ overdue: PayableItem[]; dueSoon: PayableItem[]; days: number }>> {
  return run("fetchReminders", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const profile = await getProfile(userId);
    const days = profile?.settings.reminderDays ?? 3;
    const items = await getReminderItems(userId, days);
    return ok({ ...items, days });
  });
}
