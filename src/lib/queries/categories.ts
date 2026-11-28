import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import type { TransactionType } from "@/lib/db/schema";

export type CategoryDto = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  kind: TransactionType;
  icon: string | null;
  color: string | null;
  isSystem: boolean;
  sortOrder: number;
};

export type CategoryTree = CategoryDto & { children: CategoryDto[] };

function toDto(row: typeof categories.$inferSelect): CategoryDto {
  return {
    id: row.id,
    parentId: row.parentId,
    name: row.name,
    slug: row.slug,
    kind: row.kind,
    icon: row.icon,
    color: row.color,
    isSystem: row.isSystem,
    sortOrder: row.sortOrder,
  };
}

export async function listCategories(userId: string, kind?: TransactionType): Promise<CategoryDto[]> {
  const rows = await db
    .select()
    .from(categories)
    .where(kind ? and(eq(categories.userId, userId), eq(categories.kind, kind)) : eq(categories.userId, userId))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
  return rows.map(toDto);
}

/** Parents with their children nested, ordered by sort order. */
export async function listCategoryTree(userId: string, kind?: TransactionType): Promise<CategoryTree[]> {
  const all = await listCategories(userId, kind);
  const parents = all.filter((c) => !c.parentId);
  return parents.map((p) => ({ ...p, children: all.filter((c) => c.parentId === p.id) }));
}

/** Map of slug → category for the given slugs (system slugs are stable per user). */
export async function getCategoriesBySlugs(
  userId: string,
  slugs: readonly string[],
): Promise<Record<string, CategoryDto>> {
  if (slugs.length === 0) return {};
  const rows = await db
    .select()
    .from(categories)
    .where(and(eq(categories.userId, userId), inArray(categories.slug, [...slugs])));
  return Object.fromEntries(rows.map((r) => [r.slug, toDto(r)]));
}

export async function getCategoryBySlug(userId: string, slug: string): Promise<CategoryDto | null> {
  const row = await db.query.categories.findFirst({
    where: and(eq(categories.userId, userId), eq(categories.slug, slug)),
  });
  return row ? toDto(row) : null;
}

/** Resolve the id of a category by slug, or throw (system slugs always exist after seeding). */
export async function requireCategoryId(userId: string, slug: string): Promise<string> {
  const cat = await getCategoryBySlug(userId, slug);
  if (!cat) throw new Error(`Category "${slug}" is missing for user`);
  return cat.id;
}
