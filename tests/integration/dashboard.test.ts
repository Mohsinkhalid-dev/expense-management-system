import { beforeEach, describe, expect, it } from "vitest";
import { createBill, payBill } from "@/lib/actions/bills";
import { createCard, createStatement } from "@/lib/actions/credit-cards";
import { createLoan } from "@/lib/actions/loans";
import { createCommittee } from "@/lib/actions/committees";
import { createTransaction } from "@/lib/actions/transactions";
import { addContribution, createGoal } from "@/lib/actions/savings";
import { getDashboardData, getReminderItems } from "@/lib/queries/dashboard";
import { getReminderCounts } from "@/lib/queries/reminders";
import { getShellData } from "@/lib/queries/profile";
import { categoryId, expectOk, resetDatabase, TEST_USER_ID } from "../setup/helpers";

const period = { month: 3, year: 2026 };
const TODAY = "2026-03-15";

describe("dashboard", () => {
  beforeEach(resetDatabase);

  it("aggregates totals, status summary, upcoming and overdue across modules", async () => {
    expectOk(await createTransaction({ type: "income", categoryId: await categoryId("salary"), amount: 150000, date: "2026-03-01" }));
    expectOk(await createTransaction({ type: "expense", categoryId: await categoryId("lunch"), amount: 5000, date: "2026-03-02" }));

    // Bill paid (on time), bill overdue, bill upcoming
    const rent = await categoryId("hostel-rent");
    const paid = expectOk(await createBill({ categoryId: rent, title: "Rent", amount: 18000, dueDate: "2026-03-05", periodMonth: 3, periodYear: 2026, isRecurring: true }));
    expectOk(await payBill({ id: paid.id, paidOn: "2026-03-04", paidAmount: 18000 }));
    expectOk(await createBill({ categoryId: await categoryId("home-internet"), title: "Internet", amount: 3500, dueDate: "2026-03-10", periodMonth: 3, periodYear: 2026, isRecurring: true }));
    expectOk(await createBill({ categoryId: await categoryId("mobile-package"), title: "Mobile", amount: 1200, dueDate: "2026-03-20", periodMonth: 3, periodYear: 2026, isRecurring: true }));

    // Card statement due in 10 days
    const { id: cardId } = expectOk(await createCard({ bankCode: "meezan", lastFour: "9876", cardholderName: "Test User", creditLimit: 150000, outstandingBalance: 0, billingDay: 5, dueDay: 25, annualFee: 0, marketFeePercent: 3, isActive: true }));
    expectOk(await createStatement({ cardId, periodMonth: 3, periodYear: 2026, statementDate: "2026-03-05", dueDate: "2026-03-25", totalDue: 42000, minimumDue: null, syncOutstanding: true }));

    // Loan: first installment overdue (Feb), second due in March
    expectOk(await createLoan({ lenderName: "Sample Bank", loanType: "bank", principalAmount: 40000, totalPayable: 40000, installmentAmount: 20000, installmentDay: 28, startDate: "2026-02-01", totalInstallments: 2 }));
    // Committee: March row due 10th (overdue), later rows upcoming
    expectOk(await createCommittee({ name: "Committee", monthlyContribution: 30000, totalMonths: 3, membersCount: 3, startDate: "2026-03-01", dueDay: 10 }));
    // Savings
    const { id: goalId } = expectOk(await createGoal({ name: "Fund", targetAmount: 100000 }));
    expectOk(await addContribution({ goalId, kind: "deposit", amount: 10000, date: "2026-03-03" }));

    const d = await getDashboardData(TEST_USER_ID, period, TODAY);
    expect(d.totals).toEqual({ income: 150000, expenses: 5000 + 18000 + 10000, remaining: 150000 - 33000 });
    expect(d.cards.totalOutstanding).toBe(42000);
    expect(d.savings.totalSaved).toBe(10000);
    expect(d.loans.totalRemaining).toBe(40000);
    expect(d.billsTotal).toBe(22700);
    expect(d.bills.map((b) => b.derivedStatus)).toEqual(["overdue", "unpaid", "paid"]); // SQL ordering

    // Status summary for March: bills (paid 18000, overdue 3500, unpaid 1200) + statement (unpaid 42000)
    // + March installment (unpaid 20000) + committee March (overdue 30000)
    expect(d.statusSummary).toMatchObject({ paid: 18000, unpaid: 1200 + 42000 + 20000, overdue: 3500 + 30000 });
    expect(d.statusSummary.counts).toEqual({ paid: 1, unpaid: 3, overdue: 2 });

    expect(d.overdue.map((i) => `${i.kind}:${i.dueDate}`)).toEqual(["installment:2026-02-28", "committee:2026-03-10", "bill:2026-03-10"]);
    expect(d.upcoming.map((i) => `${i.kind}:${i.dueDate}`)).toEqual(["bill:2026-03-20", "statement:2026-03-25", "installment:2026-03-28", "committee:2026-04-10"]);
    expect(d.upcoming.find((i) => i.kind === "statement")).toMatchObject({ bankCode: "meezan", amount: 42000, href: `/credit-cards/${cardId}` });
    expect(d.breakdown.map((b) => b.slug).sort()).toEqual(["food", "rent", "savings"]);
    expect(d.breakdown.reduce((s, b) => s + b.total, 0)).toBe(d.totals.expenses);

    const reminders = await getReminderItems(TEST_USER_ID, 5, TODAY);
    expect(reminders.overdue).toHaveLength(3);
    expect(reminders.dueSoon.map((i) => i.dueDate)).toEqual(["2026-03-20"]);
    expect(await getReminderCounts(TEST_USER_ID, 5, TODAY)).toEqual({ overdue: 3, dueSoon: 1 });

    // The layout's single-statement shell query must agree with the per-table counts for the profile's own window.
    const shell = await getShellData(TEST_USER_ID, TODAY);
    expect(shell).not.toBeNull();
    expect(shell!.reminders).toEqual(await getReminderCounts(TEST_USER_ID, shell!.profile.settings.reminderDays, TODAY));
    expect(shell!.reminders.overdue).toBe(3);
  });
});
