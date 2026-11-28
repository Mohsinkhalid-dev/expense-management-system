import { eq } from "drizzle-orm";
import type { Tx, Db } from "@/lib/db";
import { categories, profiles } from "@/lib/db/schema";
import { SYSTEM_CATEGORIES } from "@/lib/categories";

/**
 * Idempotently creates the profile row and the system categories for a user.
 * Safe to call repeatedly; does nothing when the profile already exists.
 *
 * Batched into at most 4 round trips (profile upsert, an existence check, one multi-row parent
 * insert, one multi-row child insert) instead of one round trip per category. Sequential
 * per-category inserts are fast enough against a near-zero-latency local database to go
 * unnoticed, but add up to real, user-visible delay — and real risk of a timeout — against a
 * real (non-local) connection.
 */
export async function seedUserData(
  tx: Tx | Db,
  user: { id: string; email: string; displayName?: string | null },
): Promise<void> {
  await tx
    .insert(profiles)
    .values({ id: user.id, email: user.email, displayName: user.displayName ?? null })
    .onConflictDoUpdate({ target: profiles.id, set: user.email ? { email: user.email } : {} });

  const existing = await tx.query.categories.findFirst({ where: eq(categories.userId, user.id), columns: { id: true } });
  if (existing) return;

  const parentRows = await tx
    .insert(categories)
    .values(
      SYSTEM_CATEGORIES.map((parent, i) => ({
        userId: user.id,
        name: parent.name,
        slug: parent.slug,
        kind: parent.kind,
        icon: parent.icon,
        color: parent.color,
        isSystem: true,
        sortOrder: i,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: categories.id, slug: categories.slug });

  // A partial conflict means another request already seeded this user concurrently; the
  // unique constraint on (user_id, slug) protects correctness either way, so just stop here
  // rather than guess which parents are missing their children.
  if (parentRows.length !== SYSTEM_CATEGORIES.length) return;

  const parentIdBySlug = new Map(parentRows.map((r) => [r.slug, r.id]));
  const childRows = SYSTEM_CATEGORIES.flatMap((parent) =>
    (parent.children ?? []).map((child, i) => ({
      userId: user.id,
      parentId: parentIdBySlug.get(parent.slug)!,
      name: child.name,
      slug: child.slug,
      kind: parent.kind,
      icon: child.icon ?? parent.icon,
      color: parent.color,
      isSystem: true,
      sortOrder: i,
    })),
  );
  if (childRows.length) {
    await tx.insert(categories).values(childRows).onConflictDoNothing();
  }
}
