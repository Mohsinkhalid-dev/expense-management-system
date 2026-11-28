import { beforeEach, describe, expect, it } from "vitest";
import {
  createCommittee,
  deleteCommittee,
  payCommitteePayment,
  unpayCommitteePayment,
  updateCommittee,
} from "@/lib/actions/committees";
import { getCommittee, getCommitteesSummary, listCommitteePayments, listCommittees } from "@/lib/queries/committees";
import { ensureCommitteePeriods } from "@/lib/committees/periods";
import { listTransactions } from "@/lib/queries/transactions";
import { currentPeriod, shiftPeriod } from "@/lib/dates";
import { expectOk, resetDatabase, TEST_USER_ID } from "../setup/helpers";

const base = { name: "Office committee", monthlyContribution: 30000, totalMonths: 12, membersCount: 12, startDate: "2026-01-01", dueDay: 10 };

describe("committees", () => {
  beforeEach(resetDatabase);

  it("creates all period rows and computes totals", async () => {
    const { id } = expectOk(await createCommittee(base));
    const rows = await listCommitteePayments(TEST_USER_ID, id);
    expect(rows).toHaveLength(12);
    expect(rows[0]).toMatchObject({ periodMonth: 1, periodYear: 2026, dueDate: "2026-01-10", amount: 30000, status: "unpaid" });
    expect(rows[11]).toMatchObject({ periodMonth: 12, periodYear: 2026 });
    const c = await getCommittee(TEST_USER_ID, id);
    expect(c).toMatchObject({ totalCommitment: 360000, remaining: 360000, monthsRemaining: 12, progressPct: 0, totalPaid: 0 });
  });

  it("pay / unpay keeps the expense ledger and remaining in step", async () => {
    const { id } = expectOk(await createCommittee(base));
    const [jan, feb] = await listCommitteePayments(TEST_USER_ID, id);
    expectOk(await payCommitteePayment({ id: jan.id, paidOn: "2026-01-09" }));
    expectOk(await payCommitteePayment({ id: feb.id, paidOn: "2026-02-09" }));
    expectOk(await payCommitteePayment({ id: feb.id, paidOn: "2026-02-10" })); // idempotent
    let c = await getCommittee(TEST_USER_ID, id);
    expect(c).toMatchObject({ totalPaid: 60000, monthsPaid: 2, remaining: 300000, monthsRemaining: 10 });
    expect(c!.progressPct).toBeCloseTo(16.67, 1);
    const trx = await listTransactions(TEST_USER_ID, { period: { month: 1, year: 2026 } });
    expect(trx[0]).toMatchObject({ amount: 30000, sourceType: "committee_payment" });
    expect(trx[0].category?.slug).toBe("committee-contribution");

    expectOk(await unpayCommitteePayment(feb.id));
    c = await getCommittee(TEST_USER_ID, id);
    expect(c).toMatchObject({ totalPaid: 30000, monthsPaid: 1 });
    expect(await listTransactions(TEST_USER_ID, { period: { month: 2, year: 2026 } })).toHaveLength(0);
    expect(await getCommitteesSummary(TEST_USER_ID)).toMatchObject({ totalPaid: 30000, monthlyCommitment: 30000, activeCommittees: 1 });
  });

  it("open-ended committees get rows through today + 3 months", async () => {
    const start = shiftPeriod(currentPeriod(), -1);
    const { id } = expectOk(await createCommittee({ ...base, totalMonths: null, startDate: `${start.year}-${String(start.month).padStart(2, "0")}-01` }));
    const rows = await listCommitteePayments(TEST_USER_ID, id);
    expect(rows).toHaveLength(5); // last month, this month, +3
    await ensureCommitteePeriods(TEST_USER_ID);
    expect(await listCommitteePayments(TEST_USER_ID, id)).toHaveLength(5); // idempotent
    const c = await getCommittee(TEST_USER_ID, id);
    expect(c).toMatchObject({ totalCommitment: null, remaining: null, monthsRemaining: null, progressPct: null });
  });

  it("updating the contribution and months adjusts unpaid rows only", async () => {
    const { id } = expectOk(await createCommittee(base));
    const [jan] = await listCommitteePayments(TEST_USER_ID, id);
    expectOk(await payCommitteePayment({ id: jan.id, paidOn: "2026-01-09" }));
    expectOk(await updateCommittee(id, { ...base, monthlyContribution: 35000, totalMonths: 10, dueDay: 15 }));
    const rows = await listCommitteePayments(TEST_USER_ID, id);
    expect(rows).toHaveLength(10);
    expect(rows[0]).toMatchObject({ amount: 30000, status: "paid", dueDate: "2026-01-10" });
    expect(rows[1]).toMatchObject({ amount: 35000, status: "unpaid", dueDate: "2026-02-15" });
    expect((await updateCommittee(id, { ...base, totalMonths: 0 })).ok).toBe(false);
    expectOk(await deleteCommittee(id));
    expect(await listCommittees(TEST_USER_ID, { includeCompleted: true })).toHaveLength(0);
    expect(await listTransactions(TEST_USER_ID, { period: { month: 1, year: 2026 } })).toHaveLength(0);
  });
});
