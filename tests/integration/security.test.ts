import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBill } from "@/lib/actions/bills";
import { confirmDocument, createCard, createStatement } from "@/lib/actions/credit-cards";
import { deleteCategory, createCategory } from "@/lib/actions/settings";
import { GET as cronGet } from "@/app/api/cron/reminders/route";
import { GET as documentGet } from "@/app/api/documents/[id]/route";
import { safeRedirectPath } from "@/lib/redirect";
import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { currentPeriod, dateForDay } from "@/lib/dates";
import { authState, categoryId, expectOk, OTHER_USER_ID, resetDatabase, TEST_USER_ID } from "../setup/helpers";

const period = currentPeriod();

describe("security contract", () => {
  beforeEach(resetDatabase);

  it("cron route fails closed without the secret and accepts the bearer token", async () => {
    const saved = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    expect((await cronGet(new Request("http://localhost/api/cron/reminders"))).status).toBe(401);
    process.env.CRON_SECRET = "s3cret";
    expect((await cronGet(new Request("http://localhost/api/cron/reminders", { headers: { authorization: "Bearer wrong" } }))).status).toBe(401);
    const ok = await cronGet(new Request("http://localhost/api/cron/reminders", { headers: { authorization: "Bearer s3cret" } }));
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { ok: boolean; users: number };
    expect(body.ok).toBe(true);
    expect(body.users).toBeGreaterThanOrEqual(2);
    if (saved === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = saved;
  });

  it("documents route hides other users' documents and unauthenticated callers", async () => {
    const [doc] = await db
      .insert(documents)
      .values({
        userId: OTHER_USER_ID,
        entityType: "credit_card_statement",
        entityId: "00000000-0000-4000-8000-000000000123",
        storagePath: `${OTHER_USER_ID}/credit_card_statement/x/y.pdf`,
        fileName: "statement.pdf",
        mimeType: "application/pdf",
        sizeBytes: 10,
      })
      .returning({ id: documents.id });
    const call = (id: string) => documentGet(new Request(`http://localhost/api/documents/${id}`), { params: Promise.resolve({ id }) });
    expect((await call(doc.id)).status).toBe(404); // belongs to the other user
    expect((await call("not-a-uuid")).status).toBe(404);
    authState.userId = null;
    expect((await call(doc.id)).status).toBe(401);
  });

  it("confirmDocument rejects paths outside the caller's statement folder", async () => {
    const { id: cardId } = expectOk(
      await createCard({ bankCode: "hbl", lastFour: "1234", cardholderName: "T", creditLimit: 1000, outstandingBalance: 0, billingDay: 1, dueDay: 20, annualFee: 0, marketFeePercent: 1, isActive: true }),
    );
    const { id: statementId } = expectOk(
      await createStatement({ cardId, periodMonth: period.month, periodYear: period.year, statementDate: dateForDay(period, 1), dueDate: dateForDay(period, 20), totalDue: 100, minimumDue: null, syncOutstanding: false }),
    );
    const bad = [
      `${OTHER_USER_ID}/credit_card_statement/${statementId}/11111111-1111-4111-8111-111111111111.pdf`,
      `${TEST_USER_ID}/credit_card_statement/${statementId}/../../x.pdf`,
      `${TEST_USER_ID}/credit_card_statement/${statementId}/evil.pdf`,
    ];
    for (const storagePath of bad) {
      const r = await confirmDocument({ statementId, storagePath, fileName: "a.pdf", sizeBytes: 10 });
      expect(r.ok).toBe(false);
    }
    authState.userId = OTHER_USER_ID;
    const r = await confirmDocument({ statementId, storagePath: `${OTHER_USER_ID}/credit_card_statement/${statementId}/11111111-1111-4111-8111-111111111111.pdf`, fileName: "a.pdf", sizeBytes: 10 });
    expect(r.ok).toBe(false); // statement is not theirs
  });

  it("local dev bypass is disabled in production", async () => {
    // The auth module is mocked for the suite; test the real implementation here.
    const { localDevUser } = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
    const env = process.env as Record<string, string | undefined>;
    const saved = { NODE_ENV: env.NODE_ENV, LOCAL_DEV_USER_ID: env.LOCAL_DEV_USER_ID };
    env.LOCAL_DEV_USER_ID = TEST_USER_ID;
    env.NODE_ENV = "production";
    expect(localDevUser()).toBeNull();
    env.NODE_ENV = "development";
    expect(localDevUser()?.id).toBe(TEST_USER_ID);
    env.NODE_ENV = saved.NODE_ENV;
    env.LOCAL_DEV_USER_ID = saved.LOCAL_DEV_USER_ID;
  });

  it("only same-origin paths are accepted as post-login redirects", () => {
    expect(safeRedirectPath("/bills?month=1")).toBe("/bills?month=1");
    expect(safeRedirectPath("//evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("https://evil.example")).toBe("/dashboard");
    expect(safeRedirectPath("/\\evil.example")).toBe("/dashboard");
    expect(safeRedirectPath(null)).toBe("/dashboard");
  });

  it("deleting a category used by a bill or with children gives a specific error", async () => {
    const rent = await categoryId("rent");
    const { id: custom } = expectOk(await createCategory({ name: "Office rent", kind: "expense", parentId: rent }));
    expectOk(await createBill({ categoryId: custom, title: "Office", amount: 10, dueDate: dateForDay(period, 5), periodMonth: period.month, periodYear: period.year, isRecurring: false }));
    const r = await deleteCategory(custom);
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/bill/) });
    const { id: parent } = expectOk(await createCategory({ name: "Hobby", kind: "expense", parentId: null }));
    expectOk(await createCategory({ name: "Guitar", kind: "expense", parentId: parent }));
    const r2 = await deleteCategory(parent);
    expect(r2).toMatchObject({ ok: false, error: expect.stringMatching(/sub-categor/) });
    expect((await deleteCategory(rent)).ok).toBe(false); // system
  });
});
