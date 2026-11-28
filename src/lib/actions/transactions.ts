"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { categories, transactions } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth";
import { transactionInputSchema, type TransactionInput } from "@/lib/validations/transactions";
import { fail, fromZodError, guard, NOT_FOUND, ok, UNAUTHENTICATED, type ActionResult } from "./_shared";

const PATHS = ["/dashboard", "/income", "/expenses"];
function revalidate() {
  PATHS.forEach((p) => revalidatePath(p));
}

async function assertCategory(userId: string, categoryId: string, kind: "income" | "expense") {
  const cat = await db.query.categories.findFirst({
    where: and(eq(categories.id, categoryId), eq(categories.userId, userId), eq(categories.kind, kind)),
    columns: { id: true, slug: true },
  });
  return cat ?? null;
}

/** US1.1 AC2: income other than salary must say where it came from. */
function describeIncomeError(type: "income" | "expense", slug: string, description: string | null) {
  if (type === "income" && slug !== "salary" && !description) {
    return fail("Please describe the source of this income.", { description: ["Required for income other than salary"] });
  }
  return null;
}

export async function createTransaction(input: TransactionInput): Promise<ActionResult<{ id: string }>> {
  return guard("createTransaction", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = transactionInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const cat = await assertCategory(userId, v.categoryId, v.type);
    if (!cat) return fail("Select a valid category.", { categoryId: ["Select a valid category"] });
    const descError = describeIncomeError(v.type, cat.slug, v.description);
    if (descError) return descError;
    const [row] = await db
      .insert(transactions)
      .values({
        userId,
        type: v.type,
        categoryId: v.categoryId,
        amount: v.amount,
        date: v.date,
        description: v.description,
        notes: v.notes,
      })
      .returning({ id: transactions.id });
    revalidate();
    return ok({ id: row.id });
  });
}

export async function updateTransaction(id: string, input: TransactionInput): Promise<ActionResult> {
  return guard("updateTransaction", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = transactionInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const existing = await db.query.transactions.findFirst({
      where: and(eq(transactions.id, id), eq(transactions.userId, userId)),
      columns: { id: true, sourceType: true },
    });
    if (!existing) return fail(NOT_FOUND);
    if (existing.sourceType) {
      return fail("This entry was created by a payment. Edit the payment instead.");
    }
    const cat = await assertCategory(userId, v.categoryId, v.type);
    if (!cat) return fail("Select a valid category.", { categoryId: ["Select a valid category"] });
    const descError = describeIncomeError(v.type, cat.slug, v.description);
    if (descError) return descError;
    await db
      .update(transactions)
      .set({
        type: v.type,
        categoryId: v.categoryId,
        amount: v.amount,
        date: v.date,
        description: v.description,
        notes: v.notes,
      })
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId), isNull(transactions.sourceType)));
    revalidate();
    return ok(undefined);
  });
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  return guard("deleteTransaction", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const existing = await db.query.transactions.findFirst({
      where: and(eq(transactions.id, id), eq(transactions.userId, userId)),
      columns: { id: true, sourceType: true },
    });
    if (!existing) return fail(NOT_FOUND);
    if (existing.sourceType) {
      return fail("This entry was created by a payment. Undo the payment instead.");
    }
    await db.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, userId), isNull(transactions.sourceType)));
    revalidate();
    return ok(undefined);
  });
}
