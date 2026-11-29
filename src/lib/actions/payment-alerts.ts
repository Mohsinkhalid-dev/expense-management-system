"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  bills,
  committeePayments,
  creditCardStatements,
  loanInstallments,
  paymentAlerts,
} from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth";
import {
  paymentAlertSchema,
  type PaymentAlertInput,
} from "@/lib/validations/payment-alerts";
import type { AlertKind } from "@/lib/payment-alerts";
import {
  fail,
  fromZodError,
  NOT_FOUND,
  ok,
  run,
  UNAUTHENTICATED,
  type ActionResult,
} from "./_shared";

const SOURCE_TABLE = {
  bill: bills,
  statement: creditCardStatements,
  installment: loanInstallments,
  committee: committeePayments,
} as const;

/** True when the payable exists and belongs to the user (any status). */
async function ownsSource(
  userId: string,
  kind: AlertKind,
  sourceId: string,
): Promise<boolean> {
  const t = SOURCE_TABLE[kind];
  const [row] = await db
    .select({ id: t.id })
    .from(t)
    .where(and(eq(t.id, sourceId), eq(t.userId, userId)))
    .limit(1);
  return Boolean(row);
}

/**
 * Creates or updates the alert for one payable. The "already sent" markers are reset when the
 * alert is switched on or its timing changes, so the next cron run re-evaluates it from scratch.
 */
export async function savePaymentAlert(
  input: PaymentAlertInput,
): Promise<ActionResult<{ id: string }>> {
  return run("savePaymentAlert", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = paymentAlertSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    if (!(await ownsSource(userId, v.kind, v.sourceId))) return fail(NOT_FOUND);

    const [existing] = await db
      .select()
      .from(paymentAlerts)
      .where(
        and(
          eq(paymentAlerts.userId, userId),
          eq(paymentAlerts.kind, v.kind),
          eq(paymentAlerts.sourceId, v.sourceId),
        ),
      )
      .limit(1);

    let id: string;
    if (existing) {
      const restart =
        (v.enabled && !existing.enabled) ||
        v.daysBefore !== existing.daysBefore;
      await db
        .update(paymentAlerts)
        .set({
          enabled: v.enabled,
          daysBefore: v.daysBefore,
          remindWhenOverdue: v.remindWhenOverdue,
          ...(restart ? { lastSentOn: null, lastStage: null } : {}),
        })
        .where(eq(paymentAlerts.id, existing.id));
      id = existing.id;
    } else {
      const [row] = await db
        .insert(paymentAlerts)
        .values({
          userId,
          kind: v.kind,
          sourceId: v.sourceId,
          enabled: v.enabled,
          daysBefore: v.daysBefore,
          remindWhenOverdue: v.remindWhenOverdue,
        })
        .returning({ id: paymentAlerts.id });
      id = row.id;
    }
    revalidatePath("/settings/alerts");
    return ok({ id });
  });
}
