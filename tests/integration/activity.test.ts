import { beforeEach, describe, expect, it } from "vitest";
import { createLoan, countLoanTransactions } from "@/lib/actions/loans";
import { logActivity } from "@/lib/activity-log";
import { getActivitySummary, listActivity } from "@/lib/queries/activity";
import { activityLabel, activityModule } from "@/lib/activity";
import {
  authState,
  expectOk,
  OTHER_USER_ID,
  resetDatabase,
  TEST_USER_ID,
} from "../setup/helpers";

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

describe("user activity log", () => {
  beforeEach(resetDatabase);

  it("records successful and failed actions with friendly labels, but not read-only helpers", async () => {
    const { id } = expectOk(await createLoan(base));
    expect(
      (
        await createLoan({
          ...base,
          totalPayable: 100000,
          installmentAmount: 20000,
          totalInstallments: 6,
        })
      ).ok,
    ).toBe(false);
    expectOk(await countLoanTransactions(id));

    const rows = await listActivity(TEST_USER_ID);
    expect(rows.map((r) => [r.operation, r.status])).toEqual([
      ["createLoan", "error"],
      ["createLoan", "ok"],
    ]);
    expect(rows[0]).toMatchObject({ label: "Added a loan", module: "Loans" });
    expect(rows[0].message).toBeTruthy();
    expect(rows[1].message).toBeNull();

    expect(await listActivity(TEST_USER_ID, { status: "error" })).toHaveLength(
      1,
    );
    expect(await getActivitySummary(TEST_USER_ID)).toMatchObject({
      actionsLast7Days: 1,
      errorsLast7Days: 1,
    });
    expect(
      (await getActivitySummary(TEST_USER_ID)).lastActivityAt,
    ).toBeTruthy();
  });

  it("keeps each user's log private and never throws into the action", async () => {
    await logActivity(OTHER_USER_ID, "signIn", "ok");
    expect(await listActivity(TEST_USER_ID)).toHaveLength(0);
    authState.userId = OTHER_USER_ID;
    expect((await listActivity(OTHER_USER_ID)).map((r) => r.label)).toEqual([
      "Signed in",
    ]);
    // An invalid status violates the check constraint; the helper swallows it.
    await expect(
      logActivity(OTHER_USER_ID, "signIn", "nope" as "ok"),
    ).resolves.toBeUndefined();
  });

  it("humanises unknown operations and maps modules", () => {
    expect(activityLabel("archiveWidget")).toBe("Archive widget");
    expect(activityModule("createCardPayment")).toBe("Credit cards");
    expect(activityModule("recordPersonalPayment")).toBe("Loans");
    expect(activityModule("signOut")).toBe("Account");
  });
});
