"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { bills, categories, transactions } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth";
import { BILL_CATEGORY_SLUGS } from "@/lib/categories";
import { addMonthsClamped, dayOfMonthOrEnd, shiftPeriod, type Period } from "@/lib/dates";
import { billInputSchema, payBillSchema, type BillInput, type PayBillInput } from "@/lib/validations/bills";
import { periodSchema } from "@/lib/validations/_common";
import { ActionError, fail, fromZodError, NOT_FOUND, ok, run, UNAUTHENTICATED, type ActionResult } from "./_shared";

function revalidate() {
  ["/bills", "/dashboard", "/expenses"].forEach((p) => revalidatePath(p));
}

async function assertBillCategory(userId: string, categoryId: string) {
  const cat = await db.query.categories.findFirst({
    where: and(eq(categories.id, categoryId), eq(categories.userId, userId), eq(categories.kind, "expense")),
    columns: { id: true, slug: true, parentId: true },
  });
  if (!cat) return false;
  if ((BILL_CATEGORY_SLUGS as readonly string[]).includes(cat.slug)) return true;
  // The Rent / Internet & Mobile groups themselves are valid when they have no sub-categories.
  if (cat.slug === "rent" || cat.slug === "utilities") return true;
  // Custom child categories under Rent / Internet & Mobile are allowed too.
  if (cat.parentId) {
    const parent = await db.query.categories.findFirst({ where: eq(categories.id, cat.parentId), columns: { slug: true } });
    return parent?.slug === "rent" || parent?.slug === "utilities";
  }
  return false;
}

export async function createBill(input: BillInput): Promise<ActionResult<{ id: string }>> {
  return run("createBill", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = billInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    if (!(await assertBillCategory(userId, v.categoryId))) {
      return fail("Select a valid bill category.", { categoryId: ["Select a valid bill category"] });
    }
    const [row] = await db
      .insert(bills)
      .values({
        userId,
        categoryId: v.categoryId,
        title: v.title,
        provider: v.provider,
        amount: v.amount,
        billingDate: v.billingDate,
        dueDate: v.dueDate,
        periodMonth: v.periodMonth,
        periodYear: v.periodYear,
        isRecurring: v.isRecurring,
        notes: v.notes,
      })
      .returning({ id: bills.id });
    revalidate();
    return ok({ id: row.id });
  });
}

export async function updateBill(id: string, input: BillInput): Promise<ActionResult> {
  return run("updateBill", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = billInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    if (!(await assertBillCategory(userId, v.categoryId))) {
      return fail("Select a valid bill category.", { categoryId: ["Select a valid bill category"] });
    }
    await db.transaction(async (tx) => {
      const [bill] = await tx.select().from(bills).where(and(eq(bills.id, id), eq(bills.userId, userId))).for("update");
      if (!bill) throw new ActionError(NOT_FOUND);
      await tx
        .update(bills)
        .set({
          categoryId: v.categoryId,
          title: v.title,
          provider: v.provider,
          amount: v.amount,
          billingDate: v.billingDate,
          dueDate: v.dueDate,
          periodMonth: v.periodMonth,
          periodYear: v.periodYear,
          isRecurring: v.isRecurring,
          notes: v.notes,
        })
        .where(eq(bills.id, id));
      // Keep the linked expense in step with the bill's category/title when already paid.
      if (bill.transactionId) {
        await tx
          .update(transactions)
          .set({ categoryId: v.categoryId, description: billDescription(v.title, v.provider) })
          .where(and(eq(transactions.id, bill.transactionId), eq(transactions.userId, userId)));
      }
    });
    revalidate();
    return ok(undefined);
  });
}

export async function deleteBill(id: string): Promise<ActionResult> {
  return run("deleteBill", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    await db.transaction(async (tx) => {
      const [bill] = await tx.select().from(bills).where(and(eq(bills.id, id), eq(bills.userId, userId))).for("update");
      if (!bill) throw new ActionError(NOT_FOUND);
      await tx.delete(bills).where(eq(bills.id, id));
      if (bill.transactionId) {
        await tx.delete(transactions).where(and(eq(transactions.id, bill.transactionId), eq(transactions.userId, userId)));
      }
    });
    revalidate();
    return ok(undefined);
  });
}

function billDescription(title: string, provider: string | null) {
  return provider ? `${title} · ${provider}` : title;
}

/** Marks a bill paid and records the expense in one transaction (idempotent). */
export async function payBill(input: PayBillInput): Promise<ActionResult<{ transactionId: string }>> {
  return run("payBill", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = payBillSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const { id, paidOn, paidAmount } = parsed.data;
    const result = await db.transaction(async (tx) => {
      const [bill] = await tx.select().from(bills).where(and(eq(bills.id, id), eq(bills.userId, userId))).for("update");
      if (!bill) throw new ActionError(NOT_FOUND);
      if (bill.status === "paid" && bill.transactionId) return { transactionId: bill.transactionId };
      const [trx] = await tx
        .insert(transactions)
        .values({
          userId,
          type: "expense",
          categoryId: bill.categoryId,
          amount: paidAmount,
          date: paidOn,
          description: billDescription(bill.title, bill.provider),
          sourceType: "bill",
          sourceId: bill.id,
        })
        .returning({ id: transactions.id });
      await tx
        .update(bills)
        .set({ status: "paid", paidOn, paidAmount, transactionId: trx.id })
        .where(eq(bills.id, id));
      return { transactionId: trx.id };
    });
    revalidate();
    return ok(result);
  });
}

/** Reverses payBill: bill back to unpaid and the linked expense removed. */
export async function unpayBill(id: string): Promise<ActionResult> {
  return run("unpayBill", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    await db.transaction(async (tx) => {
      const [bill] = await tx.select().from(bills).where(and(eq(bills.id, id), eq(bills.userId, userId))).for("update");
      if (!bill) throw new ActionError(NOT_FOUND);
      if (bill.status === "unpaid") return;
      const transactionId = bill.transactionId;
      await tx.update(bills).set({ status: "unpaid", paidOn: null, paidAmount: null, transactionId: null }).where(eq(bills.id, id));
      if (transactionId) {
        await tx.delete(transactions).where(and(eq(transactions.id, transactionId), eq(transactions.userId, userId)));
      }
    });
    revalidate();
    return ok(undefined);
  });
}

/**
 * Copies every recurring bill of `from` into the following month as unpaid, skipping any
 * (category, title) that already exists there. Returns how many were created.
 */
export async function copyBillsToNextMonth(from: Period): Promise<ActionResult<{ created: number; skipped: number }>> {
  return run("copyBillsToNextMonth", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = periodSchema.safeParse(from);
    if (!parsed.success) return fromZodError(parsed.error);
    const to = shiftPeriod(parsed.data, 1);
    const result = await db.transaction(async (tx) => {
      const source = await tx
        .select()
        .from(bills)
        .where(
          and(
            eq(bills.userId, userId),
            eq(bills.periodYear, parsed.data.year),
            eq(bills.periodMonth, parsed.data.month),
            eq(bills.isRecurring, true),
          ),
        );
      if (source.length === 0) return { created: 0, skipped: 0 };
      const existing = await tx
        .select({ categoryId: bills.categoryId, title: bills.title })
        .from(bills)
        .where(and(eq(bills.userId, userId), eq(bills.periodYear, to.year), eq(bills.periodMonth, to.month)));
      const taken = new Set(existing.map((e) => `${e.categoryId}::${e.title.trim().toLowerCase()}`));
      const toInsert = source.filter((b) => !taken.has(`${b.categoryId}::${b.title.trim().toLowerCase()}`));
      if (toInsert.length) {
        await tx.insert(bills).values(
          toInsert.map((b) => ({
            userId,
            categoryId: b.categoryId,
            title: b.title,
            provider: b.provider,
            amount: b.amount,
            billingDate: b.billingDate ? addMonthsClamped(b.billingDate, 1, dayOfMonthOrEnd(b.billingDate)) : null,
            dueDate: addMonthsClamped(b.dueDate, 1, dayOfMonthOrEnd(b.dueDate)),
            periodMonth: to.month,
            periodYear: to.year,
            isRecurring: true,
            copiedFromId: b.id,
            notes: b.notes,
          })),
        );
      }
      return { created: toInsert.length, skipped: source.length - toInsert.length };
    });
    revalidate();
    return ok(result);
  });
}
