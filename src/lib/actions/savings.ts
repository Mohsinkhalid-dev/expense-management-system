"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, type Tx } from "@/lib/db";
import { savingsContributions, savingsGoals, transactions } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth";
import { formatMoney, round2 } from "@/lib/money";
import { requireCategoryId } from "@/lib/queries/categories";
import { contributionInputSchema, savingsGoalInputSchema, type ContributionInput, type SavingsGoalInput } from "@/lib/validations/savings";
import { ActionError, fail, fromZodError, NOT_FOUND, ok, run, UNAUTHENTICATED, type ActionResult } from "./_shared";

function revalidate() {
  ["/savings", "/dashboard", "/expenses"].forEach((p) => revalidatePath(p));
}

async function currentAmount(tx: Tx, goalId: string): Promise<number> {
  const [row] = await tx
    .select({
      total: sql<number>`coalesce(sum(case when ${savingsContributions.kind} = 'deposit' then ${savingsContributions.amount} else -${savingsContributions.amount} end), 0)`.mapWith(Number),
    })
    .from(savingsContributions)
    .where(eq(savingsContributions.goalId, goalId));
  return round2(row?.total ?? 0);
}

/** Flips active ⇄ completed based on the saved amount (never touches archived goals). */
async function syncGoalStatus(tx: Tx, goalId: string) {
  const [g] = await tx.select().from(savingsGoals).where(eq(savingsGoals.id, goalId)).for("update");
  if (!g || g.status === "archived") return;
  const current = await currentAmount(tx, goalId);
  const status = current >= g.targetAmount ? "completed" : "active";
  if (status !== g.status) await tx.update(savingsGoals).set({ status }).where(eq(savingsGoals.id, goalId));
}

export async function createGoal(input: SavingsGoalInput): Promise<ActionResult<{ id: string }>> {
  return run("createGoal", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = savingsGoalInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const [row] = await db
      .insert(savingsGoals)
      .values({ userId, name: v.name, targetAmount: v.targetAmount, deadline: v.deadline, color: v.color, notes: v.notes })
      .returning({ id: savingsGoals.id });
    revalidate();
    return ok({ id: row.id });
  });
}

export async function updateGoal(id: string, input: SavingsGoalInput): Promise<ActionResult> {
  return run("updateGoal", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = savingsGoalInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    await db.transaction(async (tx) => {
      const [g] = await tx.select().from(savingsGoals).where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId))).for("update");
      if (!g) throw new ActionError(NOT_FOUND);
      await tx
        .update(savingsGoals)
        .set({ name: v.name, targetAmount: v.targetAmount, deadline: v.deadline, color: v.color, notes: v.notes })
        .where(eq(savingsGoals.id, id));
      await syncGoalStatus(tx, id);
    });
    revalidate();
    return ok(undefined);
  });
}

export async function setGoalStatus(id: string, status: "active" | "completed" | "archived"): Promise<ActionResult> {
  return run("setGoalStatus", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const updated = await db
      .update(savingsGoals)
      .set({ status })
      .where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId)))
      .returning({ id: savingsGoals.id });
    if (updated.length === 0) return fail(NOT_FOUND);
    revalidate();
    return ok(undefined);
  });
}

export async function countGoalTransactions(id: string): Promise<ActionResult<{ deposits: number }>> {
  return run("countGoalTransactions", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(savingsContributions)
      .where(and(eq(savingsContributions.userId, userId), eq(savingsContributions.goalId, id), eq(savingsContributions.kind, "deposit")));
    return ok({ deposits: row?.n ?? 0 });
  });
}

/** Hard delete: goal, its contributions and the deposits' expense transactions. */
export async function deleteGoal(id: string): Promise<ActionResult> {
  return run("deleteGoal", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    await db.transaction(async (tx) => {
      const [g] = await tx.select().from(savingsGoals).where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId))).for("update");
      if (!g) throw new ActionError(NOT_FOUND);
      const trxIds = (
        await tx.select({ transactionId: savingsContributions.transactionId }).from(savingsContributions).where(eq(savingsContributions.goalId, id))
      )
        .map((r) => r.transactionId)
        .filter((x): x is string => Boolean(x));
      await tx.delete(savingsGoals).where(eq(savingsGoals.id, id));
      if (trxIds.length) await tx.delete(transactions).where(and(eq(transactions.userId, userId), inArray(transactions.id, trxIds)));
    });
    revalidate();
    return ok(undefined);
  });
}

/** Deposit → expense transaction (Savings Transfer); withdrawal → no transaction, must not exceed saved amount. */
export async function addContribution(input: ContributionInput): Promise<ActionResult<{ id: string }>> {
  return run("addContribution", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = contributionInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const categoryId = await requireCategoryId(userId, "savings-transfer");
    const id = await db.transaction(async (tx) => {
      const [g] = await tx.select().from(savingsGoals).where(and(eq(savingsGoals.id, v.goalId), eq(savingsGoals.userId, userId))).for("update");
      if (!g) throw new ActionError(NOT_FOUND);
      if (g.status === "archived") throw new ActionError("This goal is archived. Restore it before adding contributions.");
      if (v.kind === "withdrawal") {
        const current = await currentAmount(tx, g.id);
        if (v.amount > current) {
          throw new ActionError("You cannot withdraw more than the saved amount.", { amount: [`Saved amount is ${formatMoney(current)}`] });
        }
      }
      const [row] = await tx
        .insert(savingsContributions)
        .values({ userId, goalId: g.id, kind: v.kind, amount: v.amount, date: v.date, notes: v.notes })
        .returning({ id: savingsContributions.id });
      if (v.kind === "deposit") {
        const [trx] = await tx
          .insert(transactions)
          .values({
            userId,
            type: "expense",
            categoryId,
            amount: v.amount,
            date: v.date,
            description: `Savings · ${g.name}`,
            sourceType: "savings_contribution",
            sourceId: row.id,
          })
          .returning({ id: transactions.id });
        await tx.update(savingsContributions).set({ transactionId: trx.id }).where(eq(savingsContributions.id, row.id));
      }
      await syncGoalStatus(tx, g.id);
      return row.id;
    });
    revalidate();
    return ok({ id });
  });
}

export async function deleteContribution(id: string): Promise<ActionResult> {
  return run("deleteContribution", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    await db.transaction(async (tx) => {
      const [c] = await tx
        .select()
        .from(savingsContributions)
        .where(and(eq(savingsContributions.id, id), eq(savingsContributions.userId, userId)))
        .for("update");
      if (!c) throw new ActionError(NOT_FOUND);
      if (c.kind === "deposit") {
        // Deleting a deposit must not push the balance below zero.
        const current = await currentAmount(tx, c.goalId);
        if (current - c.amount < 0) throw new ActionError("Cannot delete this deposit: later withdrawals depend on it.");
      }
      await tx.delete(savingsContributions).where(eq(savingsContributions.id, id));
      if (c.transactionId) await tx.delete(transactions).where(and(eq(transactions.id, c.transactionId), eq(transactions.userId, userId)));
      await syncGoalStatus(tx, c.goalId);
    });
    revalidate();
    return ok(undefined);
  });
}
