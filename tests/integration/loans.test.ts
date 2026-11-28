import { beforeEach, describe, expect, it } from "vitest";
import { createLoan, deleteLoan, payInstallment, setLoanStatus, unpayInstallment, updateLoan } from "@/lib/actions/loans";
import { getLoan, getLoansSummary, listInstallments, listLoans, listOverdueInstallments, listUpcomingInstallments } from "@/lib/queries/loans";
import { listTransactions } from "@/lib/queries/transactions";
import { expectOk, resetDatabase, TEST_USER_ID } from "../setup/helpers";

const base = {
  lenderName: "Sample Bank",
  loanType: "bank" as const,
  principalAmount: 200000,
  totalPayable: 240000,
  installmentAmount: 20000,
  installmentDay: 31,
  startDate: "2026-01-10",
  totalInstallments: null as number | null,
};

describe("loans", () => {
  beforeEach(resetDatabase);

  it("derives the schedule count, clamps dates and sums to total payable", async () => {
    const { id } = expectOk(await createLoan({ ...base, totalPayable: 250000 }));
    const rows = await listInstallments(TEST_USER_ID, id);
    expect(rows).toHaveLength(13); // ceil(250000 / 20000)
    expect(rows[0]).toMatchObject({ installmentNo: 1, dueDate: "2026-01-31", amount: 20000 });
    expect(rows[1].dueDate).toBe("2026-02-28");
    expect(rows[12].amount).toBe(10000); // remainder
    expect(rows.reduce((s, r) => s + r.amount, 0)).toBe(250000);
    const loan = await getLoan(TEST_USER_ID, id);
    expect(loan).toMatchObject({ totalInstallments: 13, remainingBalance: 250000, paidInstallments: 0, progressPct: 0, status: "active" });
    expect(loan!.nextInstallment?.installmentNo).toBe(1);
  });

  it("rolls the first installment to the next month when the day has passed", async () => {
    const { id } = expectOk(await createLoan({ ...base, startDate: "2026-01-20", installmentDay: 15, totalPayable: 40000, totalInstallments: 2 }));
    const rows = await listInstallments(TEST_USER_ID, id);
    expect(rows.map((r) => r.dueDate)).toEqual(["2026-02-15", "2026-03-15"]);
  });

  it("rejects too many installments for the total", async () => {
    const r = await createLoan({ ...base, totalPayable: 100000, installmentAmount: 20000, totalInstallments: 6 });
    expect(r.ok).toBe(false);
  });

  it("paying installments recomputes the balance and closes the loan", async () => {
    const { id } = expectOk(await createLoan({ ...base, totalPayable: 40000, totalInstallments: 2 }));
    const [first, second] = await listInstallments(TEST_USER_ID, id);
    expectOk(await payInstallment({ id: first.id, paidOn: "2026-01-30", paidAmount: 20000 }));
    let loan = await getLoan(TEST_USER_ID, id);
    expect(loan).toMatchObject({ remainingBalance: 20000, paidInstallments: 1, progressPct: 50, status: "active" });
    expect((await listTransactions(TEST_USER_ID, { period: { month: 1, year: 2026 } }))[0]).toMatchObject({ amount: 20000, sourceType: "loan_installment" });

    expectOk(await payInstallment({ id: second.id, paidOn: "2026-02-27", paidAmount: 20000 }));
    loan = await getLoan(TEST_USER_ID, id);
    expect(loan).toMatchObject({ remainingBalance: 0, status: "closed", progressPct: 100 });
    expect(await listLoans(TEST_USER_ID)).toHaveLength(0);
    expect(await listLoans(TEST_USER_ID, { includeClosed: true })).toHaveLength(1);

    expectOk(await unpayInstallment(second.id));
    loan = await getLoan(TEST_USER_ID, id);
    expect(loan).toMatchObject({ remainingBalance: 20000, status: "active" });
    expect(await listTransactions(TEST_USER_ID, { period: { month: 2, year: 2026 } })).toHaveLength(0);
    expect((await getLoansSummary(TEST_USER_ID))).toMatchObject({ totalRemaining: 20000, monthlyCommitment: 20000, activeLoans: 1 });
  });

  it("editing regenerates only the unpaid tail", async () => {
    const { id } = expectOk(await createLoan({ ...base, totalPayable: 60000, totalInstallments: 3 }));
    const [first] = await listInstallments(TEST_USER_ID, id);
    expectOk(await payInstallment({ id: first.id, paidOn: "2026-01-30", paidAmount: 20000 }));
    expectOk(await updateLoan(id, { ...base, totalPayable: 70000, installmentAmount: 25000, totalInstallments: 3 }));
    const rows = await listInstallments(TEST_USER_ID, id);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ installmentNo: 1, status: "paid", paidAmount: 20000 });
    expect(rows[1]).toMatchObject({ installmentNo: 2, amount: 25000, status: "unpaid" });
    expect(rows[2]).toMatchObject({ installmentNo: 3, amount: 25000 });
    expect((await getLoan(TEST_USER_ID, id))!.remainingBalance).toBe(50000);
    expect((await updateLoan(id, { ...base, totalPayable: 10000 })).ok).toBe(false); // less than paid
  });

  it("editing after an out-of-order payment renumbers after the highest paid installment", async () => {
    const { id } = expectOk(await createLoan({ ...base, totalPayable: 60000, totalInstallments: 3 }));
    const [, second] = await listInstallments(TEST_USER_ID, id);
    expectOk(await payInstallment({ id: second.id, paidOn: "2026-02-20", paidAmount: 20000 }));
    expectOk(await updateLoan(id, { ...base, totalPayable: 60000, installmentAmount: 20000, totalInstallments: 4 }));
    const rows = await listInstallments(TEST_USER_ID, id);
    expect(rows.map((r) => [r.installmentNo, r.status])).toEqual([
      [2, "paid"],
      [3, "unpaid"],
      [4, "unpaid"],
    ]);
    expect(rows.filter((r) => r.status === "unpaid").reduce((s, r) => s + r.amount, 0)).toBe(40000);
  });

  it("lists due installments and deletes with its expenses", async () => {
    const { id } = expectOk(await createLoan({ ...base, totalPayable: 40000, totalInstallments: 2 }));
    expect(await listUpcomingInstallments(TEST_USER_ID, "2026-01-25", 7)).toHaveLength(1);
    expect(await listOverdueInstallments(TEST_USER_ID, "2026-03-01")).toHaveLength(2);
    const [first] = await listInstallments(TEST_USER_ID, id);
    expectOk(await payInstallment({ id: first.id, paidOn: "2026-01-30", paidAmount: 20000 }));
    expectOk(await setLoanStatus(id, "closed"));
    expectOk(await deleteLoan(id));
    expect(await listLoans(TEST_USER_ID, { includeClosed: true })).toHaveLength(0);
    expect(await listTransactions(TEST_USER_ID, { period: { month: 1, year: 2026 } })).toHaveLength(0);
  });
});
