import { beforeEach, describe, expect, it } from "vitest";
import { copyBillsToNextMonth, createBill, deleteBill, payBill, unpayBill, updateBill } from "@/lib/actions/bills";
import { deleteTransaction, updateTransaction } from "@/lib/actions/transactions";
import { getBillsSummary, listBills, listOverdueBills, listUpcomingBills } from "@/lib/queries/bills";
import { getMonthlyTotals, listTransactions } from "@/lib/queries/transactions";
import { currentPeriod, dateForDay, shiftPeriod } from "@/lib/dates";
import { categoryId, expectOk, resetDatabase, TEST_USER_ID } from "../setup/helpers";

const period = currentPeriod();
const d = (day: number) => dateForDay(period, day);

async function makeBill(overrides: Partial<Parameters<typeof createBill>[0]> = {}) {
  const cat = await categoryId("hostel-rent");
  return expectOk(
    await createBill({
      categoryId: cat,
      title: "Hostel rent",
      provider: "Sample Hostel",
      amount: 18000,
      dueDate: d(5),
      periodMonth: period.month,
      periodYear: period.year,
      isRecurring: true,
      ...overrides,
    }),
  );
}

describe("bills", () => {
  beforeEach(resetDatabase);

  it("rejects a non-bill category", async () => {
    const lunch = await categoryId("lunch");
    const r = await createBill({ categoryId: lunch, title: "x", amount: 1, dueDate: d(1), periodMonth: period.month, periodYear: period.year, isRecurring: true });
    expect(r.ok).toBe(false);
  });

  it("pay creates exactly one expense; unpay removes it", async () => {
    const { id } = await makeBill();
    const { transactionId } = expectOk(await payBill({ id, paidOn: d(4), paidAmount: 18000 }));
    const again = expectOk(await payBill({ id, paidOn: d(6), paidAmount: 18000 }));
    expect(again.transactionId).toBe(transactionId); // idempotent

    const trx = await listTransactions(TEST_USER_ID, { period });
    expect(trx).toHaveLength(1);
    expect(trx[0]).toMatchObject({ amount: 18000, date: d(4), sourceType: "bill", sourceId: id, type: "expense" });
    expect(trx[0].category?.slug).toBe("hostel-rent");
    expect((await getMonthlyTotals(TEST_USER_ID, period)).expenses).toBe(18000);

    const [bill] = await listBills(TEST_USER_ID, { period });
    expect(bill).toMatchObject({ status: "paid", derivedStatus: "paid", paidOn: d(4), paidAmount: 18000, transactionId });

    // Linked expense is locked in the Transactions module
    expect((await updateTransaction(transactionId, { type: "expense", categoryId: bill.categoryId, amount: 1, date: d(1) })).ok).toBe(false);
    expect((await deleteTransaction(transactionId)).ok).toBe(false);

    expectOk(await unpayBill(id));
    expect(await listTransactions(TEST_USER_ID, { period })).toHaveLength(0);
    const [after] = await listBills(TEST_USER_ID, { period });
    expect(after).toMatchObject({ status: "unpaid", paidOn: null, paidAmount: null, transactionId: null });
  });

  it("derives overdue from the due date and today", async () => {
    const { id } = await makeBill({ dueDate: "2026-01-10" });
    const [overdue] = await listBills(TEST_USER_ID, { period }, "2026-01-11");
    expect(overdue.derivedStatus).toBe("overdue");
    const [dueToday] = await listBills(TEST_USER_ID, { period }, "2026-01-10");
    expect(dueToday.derivedStatus).toBe("unpaid");
    expect((await listOverdueBills(TEST_USER_ID, "2026-01-11")).map((b) => b.id)).toEqual([id]);
    expect((await listUpcomingBills(TEST_USER_ID, "2026-01-08", 3)).map((b) => b.id)).toEqual([id]);
    expect(await listUpcomingBills(TEST_USER_ID, "2026-01-06", 3)).toHaveLength(0);
    const summary = await getBillsSummary(TEST_USER_ID, period, "2026-01-11");
    expect(summary).toMatchObject({ overdue: 18000, unpaid: 0, paid: 0, total: 18000, count: 1 });
  });

  it("deleting a paid bill removes its expense; editing keeps the expense in sync", async () => {
    const { id } = await makeBill();
    expectOk(await payBill({ id, paidOn: d(4), paidAmount: 18000 }));
    const internet = await categoryId("home-internet");
    expectOk(await updateBill(id, { categoryId: internet, title: "Internet", provider: "ISP", amount: 18000, dueDate: d(5), periodMonth: period.month, periodYear: period.year, isRecurring: true }));
    const [trx] = await listTransactions(TEST_USER_ID, { period });
    expect(trx.category?.slug).toBe("home-internet");
    expect(trx.description).toBe("Internet · ISP");
    expectOk(await deleteBill(id));
    expect(await listTransactions(TEST_USER_ID, { period })).toHaveLength(0);
  });

  it("copies recurring bills to the next month once, with clamped dates", async () => {
    await makeBill({ dueDate: dateForDay(period, 31) });
    await makeBill({ title: "One-off deposit", isRecurring: false });
    const next = shiftPeriod(period, 1);
    expect(expectOk(await copyBillsToNextMonth(period))).toEqual({ created: 1, skipped: 0 });
    expect(expectOk(await copyBillsToNextMonth(period))).toEqual({ created: 0, skipped: 1 });
    const copied = await listBills(TEST_USER_ID, { period: next });
    expect(copied).toHaveLength(1);
    expect(copied[0]).toMatchObject({ title: "Hostel rent", status: "unpaid", dueDate: dateForDay(next, 31) });
    // Dedupe is case-insensitive on the title: a differently-cased copy still counts as existing.
    await makeBill({ title: "HOSTEL RENT", periodMonth: next.month, periodYear: next.year, isRecurring: false });
    expect(expectOk(await copyBillsToNextMonth(period))).toEqual({ created: 0, skipped: 1 });
  });
});
