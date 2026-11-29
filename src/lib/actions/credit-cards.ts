"use server";

import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, type Tx } from "@/lib/db";
import { creditCardPayments, creditCardStatements, creditCards, documents, transactions } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getBank } from "@/lib/banks";
import { requireCategoryId } from "@/lib/queries/categories";
import { formatMoney, percentOf, round2 } from "@/lib/money";
import {
  cardPaymentInputSchema,
  confirmDocumentSchema,
  creditCardInputSchema,
  statementInputSchema,
  uploadTargetSchema,
  type CardPaymentInput,
  type ConfirmDocumentInput,
  type CreditCardInput,
  type StatementInput,
  type UploadTargetInput,
} from "@/lib/validations/credit-cards";
import { ActionError, fail, fromZodError, NOT_FOUND, ok, run, UNAUTHENTICATED, type ActionResult } from "./_shared";

const BUCKET = "documents";

function revalidate(cardId?: string) {
  ["/credit-cards", "/dashboard", "/expenses"].forEach((p) => revalidatePath(p));
  if (cardId) revalidatePath(`/credit-cards/${cardId}`);
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

function cardValues(v: ReturnType<typeof creditCardInputSchema.parse>) {
  return {
    bankCode: v.bankCode,
    lastFour: v.lastFour,
    cardNetwork: v.cardNetwork,
    expiryMonth: v.expiryMonth,
    expiryYear: v.expiryYear,
    cardholderName: v.cardholderName,
    creditLimit: v.creditLimit,
    outstandingBalance: v.outstandingBalance,
    billingDay: v.billingDay,
    dueDay: v.dueDay,
    annualFee: v.annualFee,
    annualFeeMonth: v.annualFeeMonth,
    marketFeePercent: v.marketFeePercent,
    marketAgentName: v.marketAgentName,
    rewardPoints: v.rewardPoints,
    pointsUsed: v.pointsUsed,
    pointsExpiry: v.pointsExpiry,
    isActive: v.isActive,
    notes: v.notes,
  };
}

export async function createCard(input: CreditCardInput): Promise<ActionResult<{ id: string }>> {
  return run("createCard", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = creditCardInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const [row] = await db.insert(creditCards).values({ userId, ...cardValues(parsed.data) }).returning({ id: creditCards.id });
    revalidate();
    return ok({ id: row.id });
  });
}

export async function updateCard(id: string, input: CreditCardInput): Promise<ActionResult> {
  return run("updateCard", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = creditCardInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const updated = await db
      .update(creditCards)
      .set(cardValues(parsed.data))
      .where(and(eq(creditCards.id, id), eq(creditCards.userId, userId)))
      .returning({ id: creditCards.id });
    if (updated.length === 0) return fail(NOT_FOUND);
    revalidate(id);
    return ok(undefined);
  });
}

export async function setCardActive(id: string, isActive: boolean): Promise<ActionResult> {
  return run("setCardActive", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const updated = await db
      .update(creditCards)
      .set({ isActive })
      .where(and(eq(creditCards.id, id), eq(creditCards.userId, userId)))
      .returning({ id: creditCards.id });
    if (updated.length === 0) return fail(NOT_FOUND);
    revalidate(id);
    return ok(undefined);
  });
}

/** How many expense transactions a hard delete would remove (for the confirm dialog). */
export async function countCardTransactions(id: string): Promise<ActionResult<{ payments: number }>> {
  return run("countCardTransactions", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(creditCardPayments)
      .where(and(eq(creditCardPayments.userId, userId), eq(creditCardPayments.cardId, id)));
    return ok({ payments: row?.n ?? 0 });
  });
}

/** Hard delete: card, statements, payments, documents and the payments' expense transactions. */
export async function deleteCard(id: string): Promise<ActionResult> {
  return run("deleteCard", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const paths = await db.transaction(async (tx) => {
      const [card] = await tx.select().from(creditCards).where(and(eq(creditCards.id, id), eq(creditCards.userId, userId))).for("update");
      if (!card) throw new ActionError(NOT_FOUND);
      const payments = await tx
        .select({ transactionId: creditCardPayments.transactionId })
        .from(creditCardPayments)
        .where(eq(creditCardPayments.cardId, id));
      const statementIds = (
        await tx.select({ id: creditCardStatements.id }).from(creditCardStatements).where(eq(creditCardStatements.cardId, id))
      ).map((s) => s.id);
      const docs = statementIds.length
        ? await tx
            .delete(documents)
            .where(and(eq(documents.userId, userId), eq(documents.entityType, "credit_card_statement"), inArray(documents.entityId, statementIds)))
            .returning({ storagePath: documents.storagePath })
        : [];
      await tx.delete(creditCards).where(eq(creditCards.id, id)); // cascades statements + payments
      const trxIds = payments.map((p) => p.transactionId).filter((x): x is string => Boolean(x));
      if (trxIds.length) await tx.delete(transactions).where(and(eq(transactions.userId, userId), inArray(transactions.id, trxIds)));
      return docs.map((d) => d.storagePath);
    });
    await removeFiles(paths);
    revalidate(id);
    return ok(undefined);
  });
}

/* ------------------------------------------------------------------ */
/* Statements                                                          */
/* ------------------------------------------------------------------ */

async function statementPaidTotal(tx: Tx, statementId: string): Promise<number> {
  const [row] = await tx
    .select({ total: sql<number>`coalesce(sum(${creditCardPayments.amount}), 0)`.mapWith(Number) })
    .from(creditCardPayments)
    .where(eq(creditCardPayments.statementId, statementId));
  return row?.total ?? 0;
}

/** True when (year, month) is the newest statement period of the card (or the card has none). */
async function isLatestStatement(tx: Tx, cardId: string, periodYear: number, periodMonth: number, excludeId?: string) {
  const [row] = await tx
    .select({ maxIdx: sql<number | null>`max(${creditCardStatements.periodYear} * 12 + ${creditCardStatements.periodMonth})` })
    .from(creditCardStatements)
    .where(excludeId ? and(eq(creditCardStatements.cardId, cardId), sql`${creditCardStatements.id} <> ${excludeId}`) : eq(creditCardStatements.cardId, cardId));
  const maxIdx = row?.maxIdx == null ? null : Number(row.maxIdx);
  return maxIdx === null || periodYear * 12 + periodMonth >= maxIdx;
}

/** Re-derives a statement's paid/unpaid status from its payments. */
async function syncStatementStatus(tx: Tx, statementId: string, paidOnIfPaid: string | null) {
  const [s] = await tx.select().from(creditCardStatements).where(eq(creditCardStatements.id, statementId)).for("update");
  if (!s) return;
  const paid = await statementPaidTotal(tx, statementId);
  const isPaid = paid >= s.totalDue; // 0 ≥ 0: a zero-balance statement stays paid
  await tx
    .update(creditCardStatements)
    .set({ status: isPaid ? "paid" : "unpaid", paidOn: isPaid ? (s.paidOn ?? paidOnIfPaid) : null })
    .where(eq(creditCardStatements.id, statementId));
}

/** Utilisation is capped at 100%: a statement that would push the balance past the limit is refused. */
function overLimit(creditLimit: number) {
  return new ActionError(`Statement total exceeds the card's credit limit (${formatMoney(creditLimit)}). Raise the limit on the card or untick "Set card outstanding".`, {
    totalDue: ["Exceeds the credit limit"],
  });
}

export async function createStatement(input: StatementInput): Promise<ActionResult<{ id: string }>> {
  return run("createStatement", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = statementInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const id = await db.transaction(async (tx) => {
      const [card] = await tx.select().from(creditCards).where(and(eq(creditCards.id, v.cardId), eq(creditCards.userId, userId))).for("update");
      if (!card) throw new ActionError(NOT_FOUND);
      const dup = await tx.query.creditCardStatements.findFirst({
        where: and(
          eq(creditCardStatements.cardId, v.cardId),
          eq(creditCardStatements.periodYear, v.periodYear),
          eq(creditCardStatements.periodMonth, v.periodMonth),
        ),
        columns: { id: true },
      });
      if (dup) throw new ActionError("A statement for that month already exists for this card.", { periodMonth: ["Already exists"] });
      if (v.syncOutstanding && v.totalDue > card.creditLimit) throw overLimit(card.creditLimit);
      const [row] = await tx
        .insert(creditCardStatements)
        .values({
          userId,
          cardId: v.cardId,
          periodMonth: v.periodMonth,
          periodYear: v.periodYear,
          statementDate: v.statementDate,
          dueDate: v.dueDate,
          totalDue: v.totalDue,
          minimumDue: v.minimumDue,
          notes: v.notes,
          status: v.totalDue === 0 ? "paid" : "unpaid",
          paidOn: v.totalDue === 0 ? v.statementDate : null,
        })
        .returning({ id: creditCardStatements.id });
      // Only the newest statement represents the current balance; back-filling history never touches it.
      if (v.syncOutstanding && (await isLatestStatement(tx, v.cardId, v.periodYear, v.periodMonth, row.id))) {
        await tx.update(creditCards).set({ outstandingBalance: v.totalDue }).where(eq(creditCards.id, v.cardId));
      }
      return row.id;
    });
    revalidate(v.cardId);
    return ok({ id });
  });
}

export async function updateStatement(id: string, input: StatementInput): Promise<ActionResult> {
  return run("updateStatement", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = statementInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const cardId = await db.transaction(async (tx) => {
      const [s] = await tx
        .select()
        .from(creditCardStatements)
        .where(and(eq(creditCardStatements.id, id), eq(creditCardStatements.userId, userId)));
      if (!s) throw new ActionError(NOT_FOUND);
      // Lock order everywhere: card first, then statement.
      const [card] = await tx.select({ id: creditCards.id, creditLimit: creditCards.creditLimit }).from(creditCards).where(eq(creditCards.id, s.cardId)).for("update");
      if (v.syncOutstanding && card && v.totalDue > card.creditLimit) throw overLimit(card.creditLimit);
      await tx.select({ id: creditCardStatements.id }).from(creditCardStatements).where(eq(creditCardStatements.id, id)).for("update");
      const dup = await tx.query.creditCardStatements.findFirst({
        where: and(
          eq(creditCardStatements.cardId, s.cardId),
          eq(creditCardStatements.periodYear, v.periodYear),
          eq(creditCardStatements.periodMonth, v.periodMonth),
        ),
        columns: { id: true },
      });
      if (dup && dup.id !== id) throw new ActionError("A statement for that month already exists for this card.", { periodMonth: ["Already exists"] });
      await tx
        .update(creditCardStatements)
        .set({
          periodMonth: v.periodMonth,
          periodYear: v.periodYear,
          statementDate: v.statementDate,
          dueDate: v.dueDate,
          totalDue: v.totalDue,
          minimumDue: v.minimumDue,
          notes: v.notes,
        })
        .where(eq(creditCardStatements.id, id));
      await syncStatementStatus(tx, id, v.statementDate);
      if (v.syncOutstanding && (await isLatestStatement(tx, s.cardId, v.periodYear, v.periodMonth, id))) {
        const paid = await statementPaidTotal(tx, id);
        await tx
          .update(creditCards)
          .set({ outstandingBalance: Math.max(0, round2(v.totalDue - paid)) })
          .where(eq(creditCards.id, s.cardId));
      }
      return s.cardId;
    });
    revalidate(cardId);
    return ok(undefined);
  });
}

/** Deletes a statement and its PDF; payments stay (their statement link is cleared). */
export async function deleteStatement(id: string): Promise<ActionResult> {
  return run("deleteStatement", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const { cardId, paths } = await db.transaction(async (tx) => {
      const [s] = await tx
        .select()
        .from(creditCardStatements)
        .where(and(eq(creditCardStatements.id, id), eq(creditCardStatements.userId, userId)))
        .for("update");
      if (!s) throw new ActionError(NOT_FOUND);
      const docs = await tx
        .delete(documents)
        .where(and(eq(documents.userId, userId), eq(documents.entityType, "credit_card_statement"), eq(documents.entityId, id)))
        .returning({ storagePath: documents.storagePath });
      await tx.delete(creditCardStatements).where(eq(creditCardStatements.id, id));
      return { cardId: s.cardId, paths: docs.map((d) => d.storagePath) };
    });
    await removeFiles(paths);
    revalidate(cardId);
    return ok(undefined);
  });
}

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

export async function createCardPayment(input: CardPaymentInput): Promise<ActionResult<{ id: string; feeAmount: number; totalPaid: number }>> {
  return run("createCardPayment", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = cardPaymentInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const categoryId = await requireCategoryId(userId, "credit-card-payment");
    const result = await db.transaction(async (tx) => {
      const [card] = await tx.select().from(creditCards).where(and(eq(creditCards.id, v.cardId), eq(creditCards.userId, userId))).for("update");
      if (!card) throw new ActionError(NOT_FOUND);
      if (v.statementId) {
        const s = await tx.query.creditCardStatements.findFirst({
          where: and(eq(creditCardStatements.id, v.statementId), eq(creditCardStatements.cardId, card.id)),
          columns: { id: true },
        });
        if (!s) throw new ActionError("That statement does not belong to this card.", { statementId: ["Invalid statement"] });
      }
      // Market agent: the agent settles the bill and immediately swipes the card for the same amount,
      // so the balance owed does not move — the fee is the only money that really leaves the pocket.
      // Bank transfer / cash: paid from the owner's own funds, so the balance drops by the amount.
      const isMarket = v.method === "market";
      const feePercent = isMarket ? (v.feePercent ?? card.marketFeePercent) : 0;
      const feeAmount = isMarket ? percentOf(v.amount, feePercent) : 0;
      const totalPaid = round2(v.amount + feeAmount);
      const expenseAmount = isMarket ? feeAmount : v.amount;
      const [payment] = await tx
        .insert(creditCardPayments)
        .values({
          userId,
          cardId: card.id,
          statementId: v.statementId,
          amount: v.amount,
          paymentDate: v.paymentDate,
          method: v.method,
          feePercent,
          feeAmount,
          totalPaid,
          notes: v.notes,
        })
        .returning({ id: creditCardPayments.id });
      const bank = getBank(card.bankCode);
      let transactionId: string | null = null;
      if (expenseAmount > 0) {
        const [trx] = await tx
          .insert(transactions)
          .values({
            userId,
            type: "expense",
            categoryId,
            amount: expenseAmount,
            date: v.paymentDate,
            description: isMarket
              ? `${bank.shortName} card bill via market agent — ${feePercent}% fee on ${formatMoney(v.amount)}`
              : `${bank.shortName} card payment`,
            sourceType: "credit_card_payment",
            sourceId: payment.id,
          })
          .returning({ id: transactions.id });
        transactionId = trx.id;
        await tx.update(creditCardPayments).set({ transactionId }).where(eq(creditCardPayments.id, payment.id));
      }
      if (!isMarket) {
        await tx
          .update(creditCards)
          .set({ outstandingBalance: sql`greatest(0, ${creditCards.outstandingBalance} - ${v.amount})` })
          .where(eq(creditCards.id, card.id));
      }
      if (v.statementId) await syncStatementStatus(tx, v.statementId, v.paymentDate);
      return { id: payment.id, feeAmount, totalPaid };
    });
    revalidate(v.cardId);
    return ok(result);
  });
}

/** Removes a payment: restores the outstanding balance, deletes the expense, re-derives statement status. */
export async function deleteCardPayment(id: string): Promise<ActionResult> {
  return run("deleteCardPayment", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const cardId = await db.transaction(async (tx) => {
      const [p] = await tx
        .select()
        .from(creditCardPayments)
        .where(and(eq(creditCardPayments.id, id), eq(creditCardPayments.userId, userId)))
        .for("update");
      if (!p) throw new ActionError(NOT_FOUND);
      await tx.select().from(creditCards).where(eq(creditCards.id, p.cardId)).for("update");
      await tx.delete(creditCardPayments).where(eq(creditCardPayments.id, id));
      if (p.transactionId) await tx.delete(transactions).where(and(eq(transactions.id, p.transactionId), eq(transactions.userId, userId)));
      // A market-agent payment never lowered the balance, so there is nothing to restore.
      if (p.method !== "market") {
        await tx
          .update(creditCards)
          .set({ outstandingBalance: sql`${creditCards.outstandingBalance} + ${p.amount}` })
          .where(eq(creditCards.id, p.cardId));
      }
      if (p.statementId) await syncStatementStatus(tx, p.statementId, null);
      return p.cardId;
    });
    revalidate(cardId);
    return ok(undefined);
  });
}

/* ------------------------------------------------------------------ */
/* Documents (PDF statements): browser → Storage, server records it    */
/* ------------------------------------------------------------------ */

async function removeFiles(paths: string[]) {
  if (paths.length === 0) return;
  try {
    const supabase = await createClient();
    const { error } = await supabase.storage.from(BUCKET).remove(paths);
    if (error) console.error("[storage:remove]", error.message);
  } catch (e) {
    console.error("[storage:remove]", e instanceof Error ? e.message : e);
  }
}

/** Step 1: validate and hand the browser a signed upload target. */
export async function createUploadTarget(input: UploadTargetInput): Promise<ActionResult<{ path: string; token: string }>> {
  return run("createUploadTarget", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = uploadTargetSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const statement = await db.query.creditCardStatements.findFirst({
      where: and(eq(creditCardStatements.id, v.statementId), eq(creditCardStatements.userId, userId)),
      columns: { id: true },
    });
    if (!statement) return fail(NOT_FOUND);
    const path = `${userId}/credit_card_statement/${v.statementId}/${randomUUID()}.pdf`;
    const supabase = await createClient();
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !data) {
      console.error("[storage:signedUpload]", error?.message);
      return fail("Could not prepare the upload. Check that the 'documents' bucket exists (see supabase/setup.sql).");
    }
    return ok({ path: data.path, token: data.token });
  });
}

/** Step 3: the browser uploaded the file; record it (replacing any previous PDF for the statement). */
export async function confirmDocument(input: ConfirmDocumentInput): Promise<ActionResult<{ id: string }>> {
  return run("confirmDocument", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = confirmDocumentSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const prefix = `${userId}/credit_card_statement/${v.statementId}/`;
    const shape = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.pdf$`, "i");
    if (!shape.test(v.storagePath)) return fail("Invalid upload path.");
    const statement = await db.query.creditCardStatements.findFirst({
      where: and(eq(creditCardStatements.id, v.statementId), eq(creditCardStatements.userId, userId)),
      columns: { id: true, cardId: true },
    });
    if (!statement) return fail(NOT_FOUND);

    const supabase = await createClient();
    const folder = v.storagePath.slice(0, v.storagePath.lastIndexOf("/"));
    const fileName = v.storagePath.slice(v.storagePath.lastIndexOf("/") + 1);
    const { data: listed, error: listError } = await supabase.storage.from(BUCKET).list(folder, { search: fileName });
    if (listError || !listed?.some((f) => f.name === fileName)) return fail("The uploaded file could not be found in storage.");

    const { id, oldPaths } = await db.transaction(async (tx) => {
      const old = await tx
        .delete(documents)
        .where(and(eq(documents.userId, userId), eq(documents.entityType, "credit_card_statement"), eq(documents.entityId, v.statementId)))
        .returning({ storagePath: documents.storagePath });
      const [row] = await tx
        .insert(documents)
        .values({
          userId,
          entityType: "credit_card_statement",
          entityId: v.statementId,
          bucket: BUCKET,
          storagePath: v.storagePath,
          fileName: v.fileName,
          mimeType: "application/pdf",
          sizeBytes: v.sizeBytes,
        })
        .returning({ id: documents.id });
      return { id: row.id, oldPaths: old.map((d) => d.storagePath).filter((p) => p !== v.storagePath) };
    });
    await removeFiles(oldPaths);
    revalidate(statement.cardId);
    return ok({ id });
  });
}

export async function deleteDocument(id: string): Promise<ActionResult> {
  return run("deleteDocument", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const [doc] = await db.delete(documents).where(and(eq(documents.id, id), eq(documents.userId, userId))).returning();
    if (!doc) return fail(NOT_FOUND);
    await removeFiles([doc.storagePath]);
    const s = await db.query.creditCardStatements.findFirst({ where: eq(creditCardStatements.id, doc.entityId), columns: { cardId: true } });
    revalidate(s?.cardId);
    return ok(undefined);
  });
}
