import { beforeEach, describe, expect, it } from "vitest";
import { createBill, deleteBill, payBill } from "@/lib/actions/bills";
import { createCard, createCardPayment } from "@/lib/actions/credit-cards";
import { getBill, listBills } from "@/lib/queries/bills";
import { getCard, listCards } from "@/lib/queries/credit-cards";
import { listTransactions } from "@/lib/queries/transactions";
import { currentPeriod, dateForDay } from "@/lib/dates";
import { authState, categoryId, expectOk, OTHER_USER_ID, resetDatabase, TEST_USER_ID } from "../setup/helpers";

const period = currentPeriod();

describe("user isolation", () => {
  beforeEach(resetDatabase);

  it("another user cannot read, pay or delete my records by id", async () => {
    const rent = await categoryId("hostel-rent");
    const { id: billId } = expectOk(await createBill({ categoryId: rent, title: "Rent", amount: 100, dueDate: dateForDay(period, 5), periodMonth: period.month, periodYear: period.year, isRecurring: true }));
    const { id: cardId } = expectOk(await createCard({ bankCode: "ubl", lastFour: "0000", cardholderName: "Me", creditLimit: 1000, outstandingBalance: 500, billingDay: 1, dueDay: 20, annualFee: 0, marketFeePercent: 1, isActive: true }));

    authState.userId = OTHER_USER_ID;
    expect(await getBill(OTHER_USER_ID, billId)).toBeNull();
    expect(await listBills(OTHER_USER_ID, { period })).toHaveLength(0);
    expect(await getCard(OTHER_USER_ID, cardId)).toBeNull();
    expect(await listCards(OTHER_USER_ID)).toHaveLength(0);
    expect((await payBill({ id: billId, paidOn: dateForDay(period, 1), paidAmount: 100 })).ok).toBe(false);
    expect((await deleteBill(billId)).ok).toBe(false);
    expect((await createCardPayment({ cardId, amount: 100, paymentDate: dateForDay(period, 1), method: "cash" })).ok).toBe(false);
    // Using another user's category id is rejected too
    expect((await createBill({ categoryId: rent, title: "x", amount: 1, dueDate: dateForDay(period, 1), periodMonth: period.month, periodYear: period.year, isRecurring: true })).ok).toBe(false);

    authState.userId = TEST_USER_ID;
    expect((await getBill(TEST_USER_ID, billId))!.status).toBe("unpaid");
    expect((await getCard(TEST_USER_ID, cardId))!.outstandingBalance).toBe(500);
    expect(await listTransactions(TEST_USER_ID, { period })).toHaveLength(0);
  });

  it("unauthenticated calls fail cleanly", async () => {
    authState.userId = null;
    const r = await createBill({ categoryId: "00000000-0000-4000-8000-000000000000", title: "x", amount: 1, dueDate: "2026-01-01", periodMonth: 1, periodYear: 2026, isRecurring: true });
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/session/i) });
  });
});
