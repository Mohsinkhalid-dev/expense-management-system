import { beforeEach, describe, expect, it } from "vitest";
import { createTransaction, deleteTransaction, updateTransaction } from "@/lib/actions/transactions";
import { getExpenseBreakdown, getMonthlyTotals, listTransactions } from "@/lib/queries/transactions";
import { currentPeriod, dateForDay } from "@/lib/dates";
import { categoryId, expectOk, resetDatabase, TEST_USER_ID } from "../setup/helpers";

const period = currentPeriod();
const d = (day: number) => dateForDay(period, day);

describe("transactions", () => {
  beforeEach(resetDatabase);

  it("creates income and expenses and totals them per month", async () => {
    const salary = await categoryId("salary");
    const lunch = await categoryId("lunch");
    expectOk(await createTransaction({ type: "income", categoryId: salary, amount: 150000, date: d(1), description: "Salary" }));
    expectOk(await createTransaction({ type: "expense", categoryId: lunch, amount: 650.5, date: d(2) }));
    expectOk(await createTransaction({ type: "expense", categoryId: lunch, amount: 349.5, date: d(3) }));

    const totals = await getMonthlyTotals(TEST_USER_ID, period);
    expect(totals).toEqual({ income: 150000, expenses: 1000, remaining: 149000 });
    expect(typeof totals.income).toBe("number");

    const rows = await listTransactions(TEST_USER_ID, { type: "expense", period, parentSlug: "food" });
    expect(rows).toHaveLength(2);
    expect(rows[0].category?.parentSlug).toBe("food");

    const breakdown = await getExpenseBreakdown(TEST_USER_ID, period);
    expect(breakdown).toHaveLength(1);
    expect(breakdown[0]).toMatchObject({ slug: "food", total: 1000, count: 2 });
  });

  it("rejects invalid input with field errors", async () => {
    const lunch = await categoryId("lunch");
    const r = await createTransaction({ type: "expense", categoryId: lunch, amount: 0, date: "2026-13-40" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.fieldErrors?.amount?.[0]).toMatch(/greater than 0/);
      expect(r.fieldErrors?.date?.[0]).toMatch(/valid date/);
    }
  });

  it("rejects a category of the wrong kind", async () => {
    const salary = await categoryId("salary");
    const r = await createTransaction({ type: "expense", categoryId: salary, amount: 10, date: d(1) });
    expect(r.ok).toBe(false);
  });

  it("updates and deletes", async () => {
    const lunch = await categoryId("lunch");
    const dinner = await categoryId("dinner");
    const { id } = expectOk(await createTransaction({ type: "expense", categoryId: lunch, amount: 100, date: d(1) }));
    expectOk(await updateTransaction(id, { type: "expense", categoryId: dinner, amount: 250, date: d(2), description: "Changed" }));
    const [row] = await listTransactions(TEST_USER_ID, { period });
    expect(row).toMatchObject({ amount: 250, date: d(2), description: "Changed" });
    expect(row.category?.slug).toBe("dinner");
    expectOk(await deleteTransaction(id));
    expect(await listTransactions(TEST_USER_ID, { period })).toHaveLength(0);
  });
});
