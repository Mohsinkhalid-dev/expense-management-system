import { beforeEach, describe, expect, it } from "vitest";
import {
  createCard,
  createCardPayment,
  createStatement,
  deleteCard,
  deleteCardPayment,
  deleteStatement,
  setCardActive,
  updateCard,
  updateStatement,
} from "@/lib/actions/credit-cards";
import { getCard, getCardsSummary, listCards, listOverdueStatements, listPayments, listStatements, listUpcomingStatements, nextOccurrence } from "@/lib/queries/credit-cards";
import { getMonthlyTotals, listTransactions } from "@/lib/queries/transactions";
import { currentPeriod, dateForDay } from "@/lib/dates";
import { expectOk, resetDatabase, TEST_USER_ID } from "../setup/helpers";

const period = currentPeriod();
const d = (day: number) => dateForDay(period, day);

const cardInput = {
  bankCode: "hbl",
  lastFour: "1234",
  cardholderName: "Test User",
  creditLimit: 300000,
  outstandingBalance: 50000,
  billingDay: 5,
  dueDay: 25,
  annualFee: 5000,
  marketFeePercent: 2.5,
  isActive: true,
};

async function makeCard(overrides = {}) {
  return expectOk(await createCard({ ...cardInput, ...overrides }));
}

describe("credit cards", () => {
  beforeEach(resetDatabase);

  it("validates card fields", async () => {
    expect((await createCard({ ...cardInput, lastFour: "12a4" })).ok).toBe(false);
    expect((await createCard({ ...cardInput, marketFeePercent: 6 })).ok).toBe(false);
    expect((await createCard({ ...cardInput, dueDay: 32 })).ok).toBe(false);
    expect((await createCard({ ...cardInput, bankCode: "unknown-bank" })).ok).toBe(false);
  });

  it("accepts a balance above the credit limit", async () => {
    // Over-limit fees, interest and the annual fee all post on top of the limit, so the owed
    // balance is deliberately uncapped; utilisation then reads above 100% and availability 0.
    const { id } = await makeCard({ creditLimit: 300000, outstandingBalance: 329000 });
    const card = await getCard(TEST_USER_ID, id);
    expect(card).toMatchObject({ outstandingBalance: 329000, availableCredit: 0, utilisationPct: 109.67 });
    expectOk(await updateCard(id, { ...cardInput, creditLimit: 300000, outstandingBalance: 450000 }));
    expect((await getCard(TEST_USER_ID, id))!.outstandingBalance).toBe(450000);
  });

  it("computes utilisation, availability and next dates", async () => {
    const { id } = await makeCard();
    const card = await getCard(TEST_USER_ID, id, "2026-11-28");
    expect(card).toMatchObject({ bankName: "Habib Bank Limited", availableCredit: 250000, utilisationPct: 16.67, nextBillingDate: "2026-12-05", nextDueDate: "2026-12-25" });
    expect(nextOccurrence(31, "2026-02-10")).toBe("2026-02-28");
    const summary = await getCardsSummary(TEST_USER_ID);
    expect(summary).toMatchObject({ totalOutstanding: 50000, totalLimit: 300000, activeCards: 1 });
    expectOk(await setCardActive(id, false));
    expect(await listCards(TEST_USER_ID)).toHaveLength(0);
    expect(await listCards(TEST_USER_ID, { includeInactive: true })).toHaveLength(1);
  });

  it("statement sync sets outstanding; duplicate period rejected", async () => {
    const { id: cardId } = await makeCard();
    const stmt = { cardId, periodMonth: period.month, periodYear: period.year, statementDate: d(5), dueDate: d(25), totalDue: 42000, minimumDue: 2100, syncOutstanding: true };
    const { id: statementId } = expectOk(await createStatement(stmt));
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(42000);
    expect((await createStatement(stmt)).ok).toBe(false);
    const [s] = await listStatements(TEST_USER_ID, cardId, d(20));
    expect(s).toMatchObject({ id: statementId, status: "unpaid", derivedStatus: "unpaid", paidTotal: 0, remaining: 42000, document: null });
    expect((await listStatements(TEST_USER_ID, cardId, d(26)))[0].derivedStatus).toBe("overdue");
  });

  it("market payment keeps the outstanding (card is swiped back) and expenses only the fee; own-funds payment lowers it", async () => {
    const { id: cardId } = await makeCard({ marketFeePercent: 2.5, outstandingBalance: 0 });
    const { id: statementId } = expectOk(
      await createStatement({ cardId, periodMonth: period.month, periodYear: period.year, statementDate: d(5), dueDate: d(25), totalDue: 50000, minimumDue: null, syncOutstanding: true }),
    );
    const pay = expectOk(await createCardPayment({ cardId, statementId, amount: 20000, paymentDate: d(10), method: "market" }));
    expect(pay).toMatchObject({ feeAmount: 500, totalPaid: 20500 });

    // The agent settled Rs 20,000 of the bill but swiped the card for it, so the balance owed is unchanged.
    const card = await getCard(TEST_USER_ID, cardId);
    expect(card!.outstandingBalance).toBe(50000);
    const [trx] = await listTransactions(TEST_USER_ID, { period });
    expect(trx).toMatchObject({ amount: 500, sourceType: "credit_card_payment", sourceId: pay.id });
    expect(trx.category?.slug).toBe("credit-card-payment");
    const [s] = await listStatements(TEST_USER_ID, cardId);
    expect(s).toMatchObject({ paidTotal: 20000, remaining: 30000, status: "unpaid" });

    // Bank transfer: own funds, no fee. Paying the rest marks the statement paid and lowers the balance.
    const second = expectOk(await createCardPayment({ cardId, statementId, amount: 30000, paymentDate: d(12), method: "bank_transfer" }));
    expect(second).toMatchObject({ feeAmount: 0, totalPaid: 30000 });
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(20000);
    expect((await listStatements(TEST_USER_ID, cardId))[0]).toMatchObject({ status: "paid", paidOn: d(12), remaining: 0 });
    expect((await getMonthlyTotals(TEST_USER_ID, period)).expenses).toBe(30500);
    expect(await listPayments(TEST_USER_ID, cardId)).toHaveLength(2);

    // Deleting the own-funds payment restores the balance, removes its expense and reopens the statement.
    expectOk(await deleteCardPayment(second.id));
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(50000);
    expect((await listStatements(TEST_USER_ID, cardId))[0]).toMatchObject({ status: "unpaid", paidOn: null, remaining: 30000 });
    expect(await listTransactions(TEST_USER_ID, { period })).toHaveLength(1);

    // Deleting the market payment removes only its fee expense; the balance was never lowered.
    expectOk(await deleteCardPayment(pay.id));
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(50000);
    expect(await listTransactions(TEST_USER_ID, { period })).toHaveLength(0);
  });

  it("outstanding never goes below zero and updateStatement re-syncs", async () => {
    const { id: cardId } = await makeCard({ outstandingBalance: 1000 });
    expectOk(await createCardPayment({ cardId, amount: 5000, paymentDate: d(10), method: "cash" }));
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(0);
    const { id: statementId } = expectOk(
      await createStatement({ cardId, periodMonth: period.month, periodYear: period.year, statementDate: d(5), dueDate: d(25), totalDue: 9000, minimumDue: null, syncOutstanding: false }),
    );
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(0);
    expectOk(await updateStatement(statementId, { cardId, periodMonth: period.month, periodYear: period.year, statementDate: d(5), dueDate: d(25), totalDue: 9000, minimumDue: null, syncOutstanding: true }));
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(9000);
    expectOk(await deleteStatement(statementId));
    expect(await listStatements(TEST_USER_ID, cardId)).toHaveLength(0);
  });

  it("a zero-balance statement stays paid when edited, and editing an old statement never touches the balance", async () => {
    const { id: cardId } = await makeCard({ outstandingBalance: 0 });
    const zero = { cardId, periodMonth: 1, periodYear: 2026, statementDate: "2026-01-05", dueDate: "2026-01-25", totalDue: 0, minimumDue: null, syncOutstanding: true };
    const { id: zeroId } = expectOk(await createStatement(zero));
    expect((await listStatements(TEST_USER_ID, cardId))[0].status).toBe("paid");
    expectOk(await updateStatement(zeroId, { ...zero, notes: "edited" }));
    expect((await listStatements(TEST_USER_ID, cardId))[0].status).toBe("paid");
    // Newer statement sets the balance; editing the older one afterwards must not overwrite it.
    expectOk(await createStatement({ ...zero, periodMonth: 2, statementDate: "2026-02-05", dueDate: "2026-02-25", totalDue: 7000 }));
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(7000);
    expectOk(await updateStatement(zeroId, { ...zero, totalDue: 5000 }));
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(7000);
  });

  it("upcoming/overdue statement lists and hard delete clean-up", async () => {
    const { id: cardId } = await makeCard();
    expectOk(await createStatement({ cardId, periodMonth: 1, periodYear: 2026, statementDate: "2026-01-05", dueDate: "2026-01-25", totalDue: 1000, minimumDue: null, syncOutstanding: false }));
    expect((await listUpcomingStatements(TEST_USER_ID, "2026-01-20", 7))).toHaveLength(1);
    expect((await listOverdueStatements(TEST_USER_ID, "2026-01-26"))).toHaveLength(1);
    expect((await listOverdueStatements(TEST_USER_ID, "2026-01-25"))).toHaveLength(0);
    expectOk(await createCardPayment({ cardId, amount: 500, paymentDate: "2026-01-20", method: "market" }));
    expect(await listTransactions(TEST_USER_ID, { period: { month: 1, year: 2026 } })).toHaveLength(1);
    expectOk(await updateCard(cardId, { ...cardInput, cardholderName: "Renamed" }));
    expectOk(await deleteCard(cardId));
    expect(await listCards(TEST_USER_ID, { includeInactive: true })).toHaveLength(0);
    expect(await listTransactions(TEST_USER_ID, { period: { month: 1, year: 2026 } })).toHaveLength(0);
  });
});
