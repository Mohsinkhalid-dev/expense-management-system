"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { bills, categories, profiles, transactions } from "@/lib/db/schema";
import { requireUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { categoryInputSchema, profileSettingsSchema, type ProfileSettingsInput } from "@/lib/validations/settings";
import { ActionError, fail, fromZodError, NOT_FOUND, ok, run, UNAUTHENTICATED, type ActionResult } from "./_shared";

export async function updateProfileSettings(input: ProfileSettingsInput): Promise<ActionResult> {
  return run("updateProfileSettings", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = profileSettingsSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    const updated = await db
      .update(profiles)
      .set({
        displayName: v.displayName,
        settings: { reminderDays: v.reminderDays, emailReminders: v.emailReminders },
      })
      .where(eq(profiles.id, userId))
      .returning({ id: profiles.id });
    if (updated.length === 0) return fail(NOT_FOUND);
    // Keep the auth display name in sync so the shell greeting matches.
    try {
      const supabase = await createClient();
      await supabase.auth.updateUser({ data: { display_name: v.displayName ?? "" } });
    } catch (e) {
      console.error("[settings:updateUser]", e instanceof Error ? e.message : e);
    }
    ["/settings", "/dashboard"].forEach((p) => revalidatePath(p));
    return ok(undefined);
  });
}

function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export async function createCategory(input: { name: string; kind: "income" | "expense"; parentId?: string | null }): Promise<ActionResult<{ id: string }>> {
  return run("createCategory", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    const parsed = categoryInputSchema.safeParse(input);
    if (!parsed.success) return fromZodError(parsed.error);
    const v = parsed.data;
    if (v.parentId) {
      const parent = await db.query.categories.findFirst({
        where: and(eq(categories.id, v.parentId), eq(categories.userId, userId), eq(categories.kind, v.kind)),
        columns: { id: true, parentId: true },
      });
      if (!parent || parent.parentId) return fail("Select a valid parent category.", { parentId: ["Invalid parent"] });
    }
    const base = slugify(v.name) || "category";
    let slug = base;
    for (let i = 2; i < 50; i++) {
      const exists = await db.query.categories.findFirst({ where: and(eq(categories.userId, userId), eq(categories.slug, slug)), columns: { id: true } });
      if (!exists) break;
      slug = `${base}-${i}`;
    }
    const [row] = await db
      .insert(categories)
      .values({ userId, name: v.name, slug, kind: v.kind, parentId: v.parentId, isSystem: false, sortOrder: 100 })
      .returning({ id: categories.id });
    ["/settings", "/expenses", "/income", "/bills"].forEach((p) => revalidatePath(p));
    return ok({ id: row.id });
  });
}

/** Custom categories only; system categories are permanent. Fails if any transaction uses it. */
export async function deleteCategory(id: string): Promise<ActionResult> {
  return run("deleteCategory", async () => {
    const userId = await requireUserId();
    if (!userId) return fail(UNAUTHENTICATED);
    await db.transaction(async (tx) => {
      const [cat] = await tx.select().from(categories).where(and(eq(categories.id, id), eq(categories.userId, userId))).for("update");
      if (!cat) throw new ActionError(NOT_FOUND);
      if (cat.isSystem) throw new ActionError("System categories cannot be deleted.");
      const [used] = await tx.select({ n: sql<number>`count(*)::int` }).from(transactions).where(eq(transactions.categoryId, id));
      if ((used?.n ?? 0) > 0) throw new ActionError(`This category is used by ${used!.n} ${used!.n === 1 ? "entry" : "entries"}. Reassign them first.`);
      const [inBills] = await tx.select({ n: sql<number>`count(*)::int` }).from(bills).where(eq(bills.categoryId, id));
      if ((inBills?.n ?? 0) > 0) throw new ActionError(`This category is used by ${inBills!.n} ${inBills!.n === 1 ? "bill" : "bills"}. Delete or re-categorise them first.`);
      const [children] = await tx.select({ n: sql<number>`count(*)::int` }).from(categories).where(eq(categories.parentId, id));
      if ((children?.n ?? 0) > 0) throw new ActionError(`This category has ${children!.n} sub-${children!.n === 1 ? "category" : "categories"}. Delete those first.`);
      await tx.delete(categories).where(eq(categories.id, id));
    });
    ["/settings", "/expenses", "/income", "/bills"].forEach((p) => revalidatePath(p));
    return ok(undefined);
  });
}
