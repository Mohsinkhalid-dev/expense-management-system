import { beforeEach, describe, expect, it } from "vitest";
import { createBill, payBill } from "@/lib/actions/bills";
import { savePaymentAlert } from "@/lib/actions/payment-alerts";
import { listDuePayables } from "@/lib/queries/payment-alerts";
import { processPaymentAlerts } from "@/lib/reminders/alerts";
import { planAlertStage } from "@/lib/payment-alerts";
import { addDaysISO, periodFromISO } from "@/lib/dates";
import {
  authState,
  categoryId,
  expectOk,
  OTHER_USER_ID,
  resetDatabase,
  TEST_USER_ID,
} from "../setup/helpers";

const today = "2026-11-29";

async function makeBill(dueDate: string, title = "Home internet") {
  const period = periodFromISO(dueDate);
  const cat = await categoryId("hostel-rent");
  return expectOk(
    await createBill({
      categoryId: cat,
      title,
      provider: "Nayatel",
      amount: 3500,
      dueDate,
      periodMonth: period.month,
      periodYear: period.year,
      isRecurring: true,
    }),
  );
}

describe("payment alerts", () => {
  beforeEach(resetDatabase);

  it("plans at most one email per day: upcoming once, due once, overdue daily", () => {
    const rule = {
      daysBefore: 2,
      remindWhenOverdue: true,
      lastSentOn: null,
      lastStage: null,
    } as const;
    expect(planAlertStage(rule, 5, today)).toBeNull();
    expect(planAlertStage(rule, 2, today)).toBe("upcoming");
    expect(
      planAlertStage(
        { ...rule, lastSentOn: "2026-11-27", lastStage: "upcoming" },
        1,
        today,
      ),
    ).toBeNull();
    expect(
      planAlertStage(
        { ...rule, lastSentOn: "2026-11-27", lastStage: "upcoming" },
        0,
        today,
      ),
    ).toBe("due");
    expect(
      planAlertStage(
        { ...rule, lastSentOn: today, lastStage: "due" },
        0,
        today,
      ),
    ).toBeNull();
    expect(
      planAlertStage(
        { ...rule, lastSentOn: "2026-11-28", lastStage: "due" },
        -1,
        today,
      ),
    ).toBe("overdue");
    expect(
      planAlertStage(
        { ...rule, lastSentOn: "2026-11-28", lastStage: "overdue" },
        -2,
        today,
      ),
    ).toBe("overdue");
    expect(
      planAlertStage(
        {
          ...rule,
          remindWhenOverdue: false,
          lastSentOn: "2026-11-28",
          lastStage: "due",
        },
        -1,
        today,
      ),
    ).toBeNull();
    // Alert created on the due date itself still gets the "due" email.
    expect(planAlertStage(rule, 0, today)).toBe("due");
  });

  it("lists due payables with their alert and saves per-item settings", async () => {
    const { id } = await makeBill(addDaysISO(today, 2));
    await makeBill(addDaysISO(today, 40), "Far away");
    let rows = await listDuePayables(TEST_USER_ID, today);
    expect(rows.map((r) => [r.kind, r.daysLeft, r.alert])).toEqual([
      ["bill", 2, null],
    ]);

    expectOk(
      await savePaymentAlert({
        kind: "bill",
        sourceId: id,
        enabled: true,
        daysBefore: 3,
        remindWhenOverdue: false,
      }),
    );
    rows = await listDuePayables(TEST_USER_ID, today);
    expect(rows[0].alert).toMatchObject({
      enabled: true,
      daysBefore: 3,
      remindWhenOverdue: false,
      lastSentOn: null,
    });

    // Another user cannot attach an alert to this bill.
    authState.userId = OTHER_USER_ID;
    expect(
      (
        await savePaymentAlert({
          kind: "bill",
          sourceId: id,
          enabled: true,
          daysBefore: 1,
          remindWhenOverdue: true,
        })
      ).ok,
    ).toBe(false);
    authState.userId = TEST_USER_ID;
    expect(
      (
        await savePaymentAlert({
          kind: "bill",
          sourceId: id,
          enabled: true,
          daysBefore: 31,
          remindWhenOverdue: true,
        })
      ).ok,
    ).toBe(false);
  });

  it("sends the staged emails through the cron pass and stops once the bill is paid", async () => {
    const { id } = await makeBill(addDaysISO(today, 2));
    expectOk(
      await savePaymentAlert({
        kind: "bill",
        sourceId: id,
        enabled: true,
        daysBefore: 2,
        remindWhenOverdue: true,
      }),
    );
    const outbox: { to: string; subject: string }[] = [];
    const send = async (to: string, subject: string) => {
      outbox.push({ to, subject });
      return true;
    };

    let r = await processPaymentAlerts(today, "https://app.test", send);
    expect(r.sent.map((s) => s.stage)).toEqual(["upcoming"]);
    expect(outbox[0].subject).toMatch(/Home internet/);
    expect(outbox[0].subject).toMatch(/in 2 days/);
    // Same day again: nothing. Next day (1 day left): nothing, upcoming already went.
    expect(
      (await processPaymentAlerts(today, "https://app.test", send)).sent,
    ).toHaveLength(0);
    expect(
      (
        await processPaymentAlerts(
          addDaysISO(today, 1),
          "https://app.test",
          send,
        )
      ).sent,
    ).toHaveLength(0);
    // Due date → "due"; day after → "overdue" (daily).
    expect(
      (
        await processPaymentAlerts(
          addDaysISO(today, 2),
          "https://app.test",
          send,
        )
      ).sent.map((s) => s.stage),
    ).toEqual(["due"]);
    expect(
      (
        await processPaymentAlerts(
          addDaysISO(today, 3),
          "https://app.test",
          send,
        )
      ).sent.map((s) => s.stage),
    ).toEqual(["overdue"]);
    expect(
      (
        await processPaymentAlerts(
          addDaysISO(today, 4),
          "https://app.test",
          send,
        )
      ).sent.map((s) => s.stage),
    ).toEqual(["overdue"]);
    expect(outbox).toHaveLength(4);

    // A failed send leaves the alert for the next run.
    r = await processPaymentAlerts(
      addDaysISO(today, 5),
      "https://app.test",
      async () => false,
    );
    expect(r).toMatchObject({ failed: 1, sent: [] });
    expect(
      (
        await processPaymentAlerts(
          addDaysISO(today, 5),
          "https://app.test",
          send,
        )
      ).sent,
    ).toHaveLength(1);

    // Paid → no more emails, and the row leaves the due list.
    expectOk(
      await payBill({ id, paidOn: addDaysISO(today, 5), paidAmount: 3500 }),
    );
    expect(
      (
        await processPaymentAlerts(
          addDaysISO(today, 6),
          "https://app.test",
          send,
        )
      ).sent,
    ).toHaveLength(0);
    expect(
      await listDuePayables(TEST_USER_ID, addDaysISO(today, 6)),
    ).toHaveLength(0);
  });
});
