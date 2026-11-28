import { beforeEach, describe, expect, it } from "vitest";
import { addContribution, createGoal, deleteContribution, deleteGoal, setGoalStatus, updateGoal } from "@/lib/actions/savings";
import { getGoal, getSavingsSummary, listContributions, listGoals } from "@/lib/queries/savings";
import { getMonthlyTotals, listTransactions } from "@/lib/queries/transactions";
import { currentPeriod, dateForDay } from "@/lib/dates";
import { expectOk, resetDatabase, TEST_USER_ID } from "../setup/helpers";

const period = currentPeriod();
const d = (day: number) => dateForDay(period, day);

describe("savings", () => {
  beforeEach(resetDatabase);

  it("deposits create a savings-transfer expense; withdrawals do not and are capped", async () => {
    const { id } = expectOk(await createGoal({ name: "Emergency fund", targetAmount: 500000 }));
    expectOk(await addContribution({ goalId: id, kind: "deposit", amount: 100000, date: d(1) }));
    let goal = await getGoal(TEST_USER_ID, id);
    expect(goal).toMatchObject({ currentAmount: 100000, remaining: 400000, progressPct: 20, status: "active", contributionsCount: 1 });
    const trx = await listTransactions(TEST_USER_ID, { period });
    expect(trx).toHaveLength(1);
    expect(trx[0]).toMatchObject({ amount: 100000, sourceType: "savings_contribution" });
    expect(trx[0].category?.slug).toBe("savings-transfer");

    expect((await addContribution({ goalId: id, kind: "withdrawal", amount: 150000, date: d(2) })).ok).toBe(false);
    expectOk(await addContribution({ goalId: id, kind: "withdrawal", amount: 40000, date: d(2) }));
    goal = await getGoal(TEST_USER_ID, id);
    expect(goal!.currentAmount).toBe(60000);
    expect(await listTransactions(TEST_USER_ID, { period })).toHaveLength(1); // no income created
    expect((await getMonthlyTotals(TEST_USER_ID, period)).income).toBe(0);
    const summary = await getSavingsSummary(TEST_USER_ID, period);
    expect(summary).toMatchObject({ totalSaved: 60000, totalTarget: 500000, activeGoals: 1, monthDeposits: 60000 });
  });

  it("auto-completes when the target is reached and reverts on withdrawal", async () => {
    const { id } = expectOk(await createGoal({ name: "Laptop", targetAmount: 1000 }));
    expectOk(await addContribution({ goalId: id, kind: "deposit", amount: 1000, date: d(1) }));
    expect((await getGoal(TEST_USER_ID, id))!.status).toBe("completed");
    expectOk(await addContribution({ goalId: id, kind: "withdrawal", amount: 100, date: d(2) }));
    expect((await getGoal(TEST_USER_ID, id))!.status).toBe("active");
    const [w] = await listContributions(TEST_USER_ID, id);
    expect(w.kind).toBe("withdrawal");
    expectOk(await deleteContribution(w.id));
    expect((await getGoal(TEST_USER_ID, id))!.status).toBe("completed");
    expectOk(await updateGoal(id, { name: "Laptop", targetAmount: 2000 }));
    expect((await getGoal(TEST_USER_ID, id))!.status).toBe("active");
  });

  it("archives, blocks contributions on archived goals, and deletes with expenses", async () => {
    const { id } = expectOk(await createGoal({ name: "Trip", targetAmount: 50000 }));
    expectOk(await addContribution({ goalId: id, kind: "deposit", amount: 5000, date: d(1) }));
    expectOk(await setGoalStatus(id, "archived"));
    expect(await listGoals(TEST_USER_ID)).toHaveLength(0);
    expect(await listGoals(TEST_USER_ID, { includeArchived: true })).toHaveLength(1);
    expect((await addContribution({ goalId: id, kind: "deposit", amount: 1, date: d(2) })).ok).toBe(false);
    expectOk(await deleteGoal(id));
    expect(await listTransactions(TEST_USER_ID, { period })).toHaveLength(0);
  });
});
