import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { seedUserData } from "@/lib/db/seed-user";
import { getCategoriesBySlugs } from "@/lib/queries/categories";
import { TEST_USER_ID, OTHER_USER_ID, authState } from "./mocks";

export { TEST_USER_ID, OTHER_USER_ID, authState };

/** Wipes all app data and recreates both test users with system categories. */
export async function resetDatabase() {
  await db.execute(sql`truncate table
    public.savings_contributions, public.savings_goals, public.committee_payments, public.committees,
    public.loan_installments, public.loans, public.credit_card_payments, public.credit_card_statements,
    public.documents, public.credit_cards, public.bills, public.transactions, public.categories, public.activity_logs, public.payment_alerts, public.profiles
    restart identity cascade`);
  for (const id of [TEST_USER_ID, OTHER_USER_ID]) {
    await db.execute(
      sql`insert into auth.users (id, email) values (${id}::uuid, ${`${id.slice(0, 4)}@example.com`}) on conflict do nothing`,
    );
    await seedUserData(db, {
      id,
      email: `${id.slice(0, 4)}@example.com`,
      displayName: "Test User",
    });
  }
  authState.userId = TEST_USER_ID;
}

export async function categoryId(slug: string, userId = TEST_USER_ID) {
  const cats = await getCategoriesBySlugs(userId, [slug]);
  if (!cats[slug]) throw new Error(`missing category ${slug}`);
  return cats[slug].id;
}

export function expectOk<T>(
  result:
    | { ok: true; data: T }
    | { ok: false; error: string; fieldErrors?: unknown },
): T {
  if (!result.ok)
    throw new Error(
      `Expected ok, got: ${result.error} ${JSON.stringify(result.fieldErrors ?? {})}`,
    );
  return result.data;
}
