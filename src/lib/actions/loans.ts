"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, type Tx } from "@/lib/db";
import { loanInstallments, loans, transactions } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth";
import { formatMoney, round2 } from "@/lib/money";
import { requireCategoryId } from "@/lib/queries/categories";
import { buildSchedule } from "@/lib/loans/schedule";
import { loanInputSchema, payInstallmentSchema, type LoanInput, type PayInstallmentInput } from "@/lib/validations/loans";
import { ActionError, fail, fromZodError, NOT_FOUND, ok, run, UNAUTHENTICATED, type ActionResult } from "./_shared";

function revalidate(loanId?: string) {
  ["/loans", "/dashboard", "/expenses"].forEach((p) => revalidatePath(p));
  if (loanId) revalidatePath(`/loans/${loanId}`);
}

async function recomputeLoan(tx: Tx, loanId: string) {
  const [stats] = await tx
    .select({
      paidTotal: sql<number>`coalesce(sum(${loanInstallments.paidAmount}) filter (where ${loanInstallments.status} = 'paid'), 0)`.mapWith(Number),
      unpaidCount: sql<number>`count(*) filter (where ${loanInstallments.status} = 'unpaid')::int`,
    })
    .from(loanInstallments)
    .where(eq(loanInstallments.loanId, loanId));
  const [loan] = await tx.select({ totalPayable: loans.totalPayable, status: loans.status }).from(loans).where(eq(loans.id, loanId));
  if (!loan) return;
  const remaining = Math.max(0, round2(loan.totalPayable - (stats?.paidTotal ?? 0)));
  const finished = (stats?.unpaidCount ?? 0) === 0 || remaining === 0;
  await tx
    .update(loans)
    .set({ remainingBalance: remaining, status: finished ? "closed" : "active" })
    .where(eq(loans.id, loanId));
}

export async function createLoan(input: LoanInput): Promise<ActionResult<{ id: string }>> {
  return run("createLoan", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = loanInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const schedule = buildSchedule({
      payable: v.totalPayable,
      installment: v.installmentAmount,
      count: v.totalInstallments,
      startDate: v.startDate,
      day: v.installmentDay,
    });
    const id = await db.transaction(async (tx) => {
      const [loan] = await tx
        .insert(loans)
        .values({
          userId,
          lenderName: v.lenderName,
          loanType: v.loanType,
          title: v.title,
          principalAmount: v.principalAmount,
          totalPayable: v.totalPayable,
          remainingBalance: v.totalPayable,
          installmentAmount: v.installmentAmount,
          installmentDay: v.installmentDay,
          startDate: v.startDate,
          totalInstallments: schedule.length,
          notes: v.notes,
        })
        .returning({ id: loans.id });
      await tx.insert(loanInstallments).values(schedule.map((s) => ({ userId, loanId: loan.id, ...s })));
      return loan.id;
    });
    revalidate();
    return ok({ id });
  });
}

/** Edits a loan; unpaid installments are regenerated so the schedule still sums to total payable. */
export async function updateLoan(id: string, input: LoanInput): Promise<ActionResult> {
  return run("updateLoan", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = loanInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    await db.transaction(async (tx) => {
      const [loan] = await tx.select().from(loans).where(and(eq(loans.id, id), eq(loans.userId, userId))).for("update");
      if (!loan) throw new ActionError(NOT_FOUND);
      const paid = await tx
        .select({ installmentNo: loanInstallments.installmentNo, paidAmount: loanInstallments.paidAmount })
        .from(loanInstallments)
        .where(and(eq(loanInstallments.loanId, id), eq(loanInstallments.status, "paid")));
      const paidCount = paid.length;
      // Regenerate after the highest paid number so an out-of-order payment never collides with the unique index.
      const maxPaidNo = paid.reduce((m, p) => Math.max(m, p.installmentNo), 0);
      const paidTotal = round2(paid.reduce((s, p) => s + (p.paidAmount ?? 0), 0));
      if (v.totalPayable < paidTotal) {
        throw new ActionError("Total payable cannot be less than what has already been paid.", {
          totalPayable: [`Already paid ${formatMoney(paidTotal)}`],
        });
      }
      const scheduleChanged =
        loan.totalPayable !== v.totalPayable ||
        loan.installmentAmount !== v.installmentAmount ||
        loan.installmentDay !== v.installmentDay ||
        loan.startDate !== v.startDate ||
        (v.totalInstallments !== null && v.totalInstallments !== loan.totalInstallments);

      let totalInstallments = loan.totalInstallments;
      if (scheduleChanged) {
        const remainingPayable = round2(v.totalPayable - paidTotal);
        if (remainingPayable > 0) {
          const count = v.totalInstallments !== null ? v.totalInstallments - maxPaidNo : null;
          if (count !== null && count < 1) {
            throw new ActionError("Number of installments must be greater than the ones already paid.", {
              totalInstallments: [`${paidCount} already paid`],
            });
          }
          const tail = buildSchedule({
            payable: remainingPayable,
            installment: Math.min(v.installmentAmount, remainingPayable),
            count,
            startDate: v.startDate,
            day: v.installmentDay,
            firstNo: maxPaidNo + 1,
            monthOffset: maxPaidNo,
          });
          await tx.delete(loanInstallments).where(and(eq(loanInstallments.loanId, id), eq(loanInstallments.status, "unpaid")));
          await tx.insert(loanInstallments).values(tail.map((s) => ({ userId, loanId: id, ...s })));
          totalInstallments = maxPaidNo + tail.length;
        } else {
          await tx.delete(loanInstallments).where(and(eq(loanInstallments.loanId, id), eq(loanInstallments.status, "unpaid")));
          totalInstallments = paidCount;
        }
      }
      await tx
        .update(loans)
        .set({
          lenderName: v.lenderName,
          loanType: v.loanType,
          title: v.title,
          principalAmount: v.principalAmount,
          totalPayable: v.totalPayable,
          installmentAmount: v.installmentAmount,
          installmentDay: v.installmentDay,
          startDate: v.startDate,
          totalInstallments,
          notes: v.notes,
        })
        .where(eq(loans.id, id));
      await recomputeLoan(tx, id);
    });
    revalidate(id);
    return ok(undefined);
  });
}

export async function setLoanStatus(id: string, status: "active" | "closed"): Promise<ActionResult> {
  return run("setLoanStatus", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const updated = await db.update(loans).set({ status }).where(and(eq(loans.id, id), eq(loans.userId, userId))).returning({ id: loans.id });
    if (updated.length === 0) return fail(NOT_FOUND);
    revalidate(id);
    return ok(undefined);
  });
}

export async function countLoanTransactions(id: string): Promise<ActionResult<{ payments: number }>> {
  return run("countLoanTransactions", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(loanInstallments)
      .where(and(eq(loanInstallments.userId, userId), eq(loanInstallments.loanId, id), eq(loanInstallments.status, "paid")));
    return ok({ payments: row?.n ?? 0 });
  });
}

/** Hard delete: loan, its schedule and the paid installments' expense transactions. */
export async function deleteLoan(id: string): Promise<ActionResult> {
  return run("deleteLoan", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    await db.transaction(async (tx) => {
      const [loan] = await tx.select().from(loans).where(and(eq(loans.id, id), eq(loans.userId, userId))).for("update");
      if (!loan) throw new ActionError(NOT_FOUND);
      const trxIds = (
        await tx.select({ transactionId: loanInstallments.transactionId }).from(loanInstallments).where(eq(loanInstallments.loanId, id))
      )
        .map((r) => r.transactionId)
        .filter((x): x is string => Boolean(x));
      await tx.delete(loans).where(eq(loans.id, id)); // cascades installments
      if (trxIds.length) await tx.delete(transactions).where(and(eq(transactions.userId, userId), inArray(transactions.id, trxIds)));
    });
    revalidate(id);
    return ok(undefined);
  });
}

export async function payInstallment(input: PayInstallmentInput): Promise<ActionResult<{ transactionId: string }>> {
  return run("payInstallment", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = payInstallmentSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const { id, paidOn, paidAmount } = parsed.data;
    const categoryId = await requireCategoryId(userId, "loan-installment");
    const result = await db.transaction(async (tx) => {
      const [inst] = await tx
        .select()
        .from(loanInstallments)
        .where(and(eq(loanInstallments.id, id), eq(loanInstallments.userId, userId)))
        .for("update");
      if (!inst) throw new ActionError(NOT_FOUND);
      if (inst.status === "paid" && inst.transactionId) return { transactionId: inst.transactionId, loanId: inst.loanId };
      const [loan] = await tx.select().from(loans).where(eq(loans.id, inst.loanId)).for("update");
      const [trx] = await tx
        .insert(transactions)
        .values({
          userId,
          type: "expense",
          categoryId,
          amount: paidAmount,
          date: paidOn,
          description: `${loan.lenderName} installment ${inst.installmentNo}/${loan.totalInstallments}`,
          sourceType: "loan_installment",
          sourceId: inst.id,
        })
        .returning({ id: transactions.id });
      await tx
        .update(loanInstallments)
        .set({ status: "paid", paidOn, paidAmount, transactionId: trx.id })
        .where(eq(loanInstallments.id, id));
      await recomputeLoan(tx, inst.loanId);
      return { transactionId: trx.id, loanId: inst.loanId };
    });
    revalidate(result.loanId);
    return ok({ transactionId: result.transactionId });
  });
}

export async function unpayInstallment(id: string): Promise<ActionResult> {
  return run("unpayInstallment", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const loanId = await db.transaction(async (tx) => {
      const [inst] = await tx
        .select()
        .from(loanInstallments)
        .where(and(eq(loanInstallments.id, id), eq(loanInstallments.userId, userId)))
        .for("update");
      if (!inst) throw new ActionError(NOT_FOUND);
      if (inst.status === "unpaid") return inst.loanId;
      await tx.select().from(loans).where(eq(loans.id, inst.loanId)).for("update");
      const transactionId = inst.transactionId;
      await tx
        .update(loanInstallments)
        .set({ status: "unpaid", paidOn: null, paidAmount: null, transactionId: null })
        .where(eq(loanInstallments.id, id));
      if (transactionId) await tx.delete(transactions).where(and(eq(transactions.id, transactionId), eq(transactions.userId, userId)));
      await recomputeLoan(tx, inst.loanId);
      return inst.loanId;
    });
    revalidate(loanId);
    return ok(undefined);
  });
}
