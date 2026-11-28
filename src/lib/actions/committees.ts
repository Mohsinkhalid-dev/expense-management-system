"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { committeePayments, committees, transactions } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth";
import { currentPeriod, dateForDay, periodFromISO, shiftPeriod } from "@/lib/dates";
import { insertMissingPeriods, periodIndex } from "@/lib/committees/periods";
import { requireCategoryId } from "@/lib/queries/categories";
import { committeeInputSchema, payCommitteeSchema, type CommitteeInput } from "@/lib/validations/committees";
import { ActionError, fail, fromZodError, NOT_FOUND, ok, run, UNAUTHENTICATED, type ActionResult } from "./_shared";

function revalidate() {
  ["/committees", "/dashboard", "/expenses"].forEach((p) => revalidatePath(p));
}

export async function createCommittee(input: CommitteeInput): Promise<ActionResult<{ id: string }>> {
  return run("createCommittee", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = committeeInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const id = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(committees)
        .values({
          userId,
          name: v.name,
          monthlyContribution: v.monthlyContribution,
          totalMonths: v.totalMonths,
          membersCount: v.membersCount,
          startDate: v.startDate,
          dueDay: v.dueDay,
          payoutDate: v.payoutDate,
          notes: v.notes,
        })
        .returning({ id: committees.id });
      await insertMissingPeriods(tx, userId, row.id, v, shiftPeriod(currentPeriod(), 3));
      return row.id;
    });
    revalidate();
    return ok({ id });
  });
}

/** Edits a committee; unpaid rows follow the new contribution/due day; row count follows total months. */
export async function updateCommittee(id: string, input: CommitteeInput): Promise<ActionResult> {
  return run("updateCommittee", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = committeeInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    await db.transaction(async (tx) => {
      const [c] = await tx.select().from(committees).where(and(eq(committees.id, id), eq(committees.userId, userId))).for("update");
      if (!c) throw new ActionError(NOT_FOUND);
      const [paidStats] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(committeePayments)
        .where(and(eq(committeePayments.committeeId, id), eq(committeePayments.status, "paid")));
      if (v.totalMonths !== null && (paidStats?.n ?? 0) > v.totalMonths) {
        throw new ActionError("Total months cannot be fewer than the months already paid.", {
          totalMonths: [`${paidStats?.n} already paid`],
        });
      }
      await tx
        .update(committees)
        .set({
          name: v.name,
          monthlyContribution: v.monthlyContribution,
          totalMonths: v.totalMonths,
          membersCount: v.membersCount,
          startDate: v.startDate,
          dueDay: v.dueDay,
          payoutDate: v.payoutDate,
          notes: v.notes,
        })
        .where(eq(committees.id, id));

      // Unpaid rows: re-align amount and due day; drop rows beyond the new end; add missing rows.
      const unpaid = await tx
        .select()
        .from(committeePayments)
        .where(and(eq(committeePayments.committeeId, id), eq(committeePayments.status, "unpaid")));
      const start = periodFromISO(v.startDate);
      const endIdx = v.totalMonths !== null ? periodIndex(start) + v.totalMonths - 1 : null;
      for (const row of unpaid) {
        const idx = periodIndex({ month: row.periodMonth, year: row.periodYear });
        if (idx < periodIndex(start) || (endIdx !== null && idx > endIdx)) {
          await tx.delete(committeePayments).where(eq(committeePayments.id, row.id));
        } else {
          await tx
            .update(committeePayments)
            .set({ amount: v.monthlyContribution, dueDate: dateForDay({ month: row.periodMonth, year: row.periodYear }, v.dueDay) })
            .where(eq(committeePayments.id, row.id));
        }
      }
      await insertMissingPeriods(tx, userId, id, v, shiftPeriod(currentPeriod(), 3));
    });
    revalidate();
    return ok(undefined);
  });
}

export async function setCommitteeStatus(id: string, status: "active" | "completed"): Promise<ActionResult> {
  return run("setCommitteeStatus", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const updated = await db
      .update(committees)
      .set({ status })
      .where(and(eq(committees.id, id), eq(committees.userId, userId)))
      .returning({ id: committees.id });
    if (updated.length === 0) return fail(NOT_FOUND);
    revalidate();
    return ok(undefined);
  });
}

export async function countCommitteeTransactions(id: string): Promise<ActionResult<{ payments: number }>> {
  return run("countCommitteeTransactions", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(committeePayments)
      .where(and(eq(committeePayments.userId, userId), eq(committeePayments.committeeId, id), eq(committeePayments.status, "paid")));
    return ok({ payments: row?.n ?? 0 });
  });
}

export async function deleteCommittee(id: string): Promise<ActionResult> {
  return run("deleteCommittee", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    await db.transaction(async (tx) => {
      const [c] = await tx.select().from(committees).where(and(eq(committees.id, id), eq(committees.userId, userId))).for("update");
      if (!c) throw new ActionError(NOT_FOUND);
      const trxIds = (
        await tx.select({ transactionId: committeePayments.transactionId }).from(committeePayments).where(eq(committeePayments.committeeId, id))
      )
        .map((r) => r.transactionId)
        .filter((x): x is string => Boolean(x));
      await tx.delete(committees).where(eq(committees.id, id));
      if (trxIds.length) await tx.delete(transactions).where(and(eq(transactions.userId, userId), inArray(transactions.id, trxIds)));
    });
    revalidate();
    return ok(undefined);
  });
}

export async function payCommitteePayment(input: { id: string; paidOn: string; amount?: number | null }): Promise<ActionResult<{ transactionId: string }>> {
  return run("payCommitteePayment", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = payCommitteeSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const { id, paidOn, amount: amountOverride } = parsed.data;
    const categoryId = await requireCategoryId(userId, "committee-contribution");
    const result = await db.transaction(async (tx) => {
      const [p] = await tx
        .select()
        .from(committeePayments)
        .where(and(eq(committeePayments.id, id), eq(committeePayments.userId, userId)))
        .for("update");
      if (!p) throw new ActionError(NOT_FOUND);
      if (p.status === "paid" && p.transactionId) return { transactionId: p.transactionId };
      const [c] = await tx
        .select({ name: committees.name, totalMonths: committees.totalMonths })
        .from(committees)
        .where(eq(committees.id, p.committeeId))
        .for("update");
      const paidAmount = amountOverride ?? p.amount;
      const [trx] = await tx
        .insert(transactions)
        .values({
          userId,
          type: "expense",
          categoryId,
          amount: paidAmount,
          date: paidOn,
          description: `${c?.name ?? "Committee"} · ${String(p.periodMonth).padStart(2, "0")}/${p.periodYear}`,
          sourceType: "committee_payment",
          sourceId: p.id,
        })
        .returning({ id: transactions.id });
      await tx
        .update(committeePayments)
        .set({ status: "paid", paidOn, amount: paidAmount, transactionId: trx.id })
        .where(eq(committeePayments.id, id));
      // Auto-complete when every scheduled month is paid.
      if (c?.totalMonths) {
        const [left] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(committeePayments)
          .where(and(eq(committeePayments.committeeId, p.committeeId), eq(committeePayments.status, "unpaid")));
        const [paidCount] = await tx
          .select({ n: sql<number>`count(*)::int` })
          .from(committeePayments)
          .where(and(eq(committeePayments.committeeId, p.committeeId), eq(committeePayments.status, "paid")));
        if ((left?.n ?? 0) === 0 && (paidCount?.n ?? 0) >= c.totalMonths) {
          await tx.update(committees).set({ status: "completed" }).where(eq(committees.id, p.committeeId));
        }
      }
      return { transactionId: trx.id };
    });
    revalidate();
    return ok(result);
  });
}

export async function unpayCommitteePayment(id: string): Promise<ActionResult> {
  return run("unpayCommitteePayment", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    await db.transaction(async (tx) => {
      const [p] = await tx
        .select()
        .from(committeePayments)
        .where(and(eq(committeePayments.id, id), eq(committeePayments.userId, userId)))
        .for("update");
      if (!p) throw new ActionError(NOT_FOUND);
      if (p.status === "unpaid") return;
      const transactionId = p.transactionId;
      await tx.update(committeePayments).set({ status: "unpaid", paidOn: null, transactionId: null }).where(eq(committeePayments.id, id));
      if (transactionId) await tx.delete(transactions).where(and(eq(transactions.id, transactionId), eq(transactions.userId, userId)));
      await tx.update(committees).set({ status: "active" }).where(and(eq(committees.id, p.committeeId), eq(committees.status, "completed")));
    });
    revalidate();
    return ok(undefined);
  });
}

