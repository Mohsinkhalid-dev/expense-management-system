import "server-only";

import { and, asc, desc, eq, gte, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/lib/db";
import { categories, transactions } from "@/lib/db/schema";
import type { TransactionSourceType, TransactionType } from "@/lib/db/schema";
import { monthRange, type Period } from "@/lib/dates";
import { round2 } from "@/lib/money";

export type TransactionDto = {
  id: string;
  type: TransactionType;
  amount: number;
  date: string;
  description: string | null;
  notes: string | null;
  sourceType: TransactionSourceType | null;
  sourceId: string | null;
  category: {
    id: string;
    name: string;
    slug: string;
    color: string | null;
    icon: string | null;
    parentId: string | null;
    parentName: string | null;
    parentSlug: string | null;
  } | null;
};

export type TransactionFilters = {
  type?: TransactionType;
  period?: Period;
  /** Restrict to these category ids (children or parents, both accepted). */
  categoryIds?: string[];
  /** Restrict to children of this parent slug (e.g. "food"). */
  parentSlug?: string;
  /** true = only payment-created rows (source_type set); false = only manual rows. */
  sourced?: boolean;
  limit?: number;
  offset?: number;
};

const parentCategories = alias(categories, "parent_categories");

function baseSelect() {
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      date: transactions.date,
      description: transactions.description,
      notes: transactions.notes,
      sourceType: transactions.sourceType,
      sourceId: transactions.sourceId,
      categoryId: categories.id,
      categoryName: categories.name,
      categorySlug: categories.slug,
      categoryColor: categories.color,
      categoryIcon: categories.icon,
      parentId: parentCategories.id,
      parentName: parentCategories.name,
      parentSlug: parentCategories.slug,
      parentColor: parentCategories.color,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(parentCategories, eq(categories.parentId, parentCategories.id));
}

type Row = Awaited<ReturnType<ReturnType<typeof baseSelect>["execute"]>>[number];

function toDto(r: Row): TransactionDto {
  return {
    id: r.id,
    type: r.type,
    amount: r.amount,
    date: r.date,
    description: r.description,
    notes: r.notes,
    sourceType: r.sourceType,
    sourceId: r.sourceId,
    category: r.categoryId
      ? {
          id: r.categoryId,
          name: r.categoryName!,
          slug: r.categorySlug!,
          color: r.categoryColor ?? r.parentColor,
          icon: r.categoryIcon,
          parentId: r.parentId,
          parentName: r.parentName,
          parentSlug: r.parentSlug,
        }
      : null,
  };
}

function buildWhere(userId: string, f: TransactionFilters) {
  const conditions = [eq(transactions.userId, userId)];
  if (f.type) conditions.push(eq(transactions.type, f.type));
  if (f.period) {
    const { start, end } = monthRange(f.period);
    conditions.push(gte(transactions.date, start), lte(transactions.date, end));
  }
  if (f.categoryIds?.length) {
    conditions.push(
      sql`(${transactions.categoryId} in ${f.categoryIds} or ${categories.parentId} in ${f.categoryIds})`,
    );
  }
  // Entries filed directly under the group (a tab with no sub-categories) belong to the tab too.
  if (f.parentSlug) conditions.push(or(eq(parentCategories.slug, f.parentSlug), eq(categories.slug, f.parentSlug))!);
  if (f.sourced === true) conditions.push(isNotNull(transactions.sourceType));
  if (f.sourced === false) conditions.push(isNull(transactions.sourceType));
  return and(...conditions);
}

export async function listTransactions(userId: string, filters: TransactionFilters = {}) {
  const rows = await baseSelect()
    .where(buildWhere(userId, filters))
    .orderBy(desc(transactions.date), desc(transactions.createdAt))
    .limit(filters.limit ?? 500)
    .offset(filters.offset ?? 0);
  return rows.map(toDto);
}

export async function getTransaction(userId: string, id: string): Promise<TransactionDto | null> {
  const rows = await baseSelect().where(and(eq(transactions.userId, userId), eq(transactions.id, id)));
  return rows[0] ? toDto(rows[0]) : null;
}

export type MonthlyTotals = { income: number; expenses: number; remaining: number };

export async function getMonthlyTotals(userId: string, period: Period): Promise<MonthlyTotals> {
  const { start, end } = monthRange(period);
  const [row] = await db
    .select({
      income: sql<number>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} else 0 end), 0)`.mapWith(Number),
      expenses: sql<number>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amount} else 0 end), 0)`.mapWith(Number),
    })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), gte(transactions.date, start), lte(transactions.date, end)));
  const income = row?.income ?? 0;
  const expenses = row?.expenses ?? 0;
  return { income, expenses, remaining: round2(income - expenses) };
}

export type CategoryTotal = {
  categoryId: string;
  name: string;
  slug: string;
  color: string | null;
  icon: string | null;
  total: number;
  count: number;
};

/** Expense totals for a month grouped by PARENT category (children roll up). */
export async function getExpenseBreakdown(userId: string, period: Period): Promise<CategoryTotal[]> {
  const { start, end } = monthRange(period);
  const rows = await db
    .select({
      categoryId: sql<string>`coalesce(${parentCategories.id}, ${categories.id})`,
      name: sql<string>`coalesce(${parentCategories.name}, ${categories.name}, 'Uncategorised')`,
      slug: sql<string>`coalesce(${parentCategories.slug}, ${categories.slug}, 'uncategorised')`,
      color: sql<string | null>`coalesce(${parentCategories.color}, ${categories.color})`,
      icon: sql<string | null>`coalesce(${parentCategories.icon}, ${categories.icon})`,
      total: sql<number>`sum(${transactions.amount})`.mapWith(Number),
      count: sql<number>`count(*)::int`,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(parentCategories, eq(categories.parentId, parentCategories.id))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, "expense"),
        gte(transactions.date, start),
        lte(transactions.date, end),
      ),
    )
    .groupBy(sql`1, 2, 3, 4, 5`)
    .orderBy(desc(sql`sum(${transactions.amount})`));
  return rows.map((r) => ({ ...r, categoryId: r.categoryId ?? "uncategorised" }));
}

/** Expense totals grouped by CHILD category within one parent (e.g. breakfast/lunch/dinner). */
export async function getChildBreakdown(userId: string, parentSlug: string, period: Period): Promise<CategoryTotal[]> {
  const { start, end } = monthRange(period);
  const rows = await db
    .select({
      categoryId: categories.id,
      name: categories.name,
      slug: categories.slug,
      color: categories.color,
      icon: categories.icon,
      total: sql<number>`sum(${transactions.amount})`.mapWith(Number),
      count: sql<number>`count(*)::int`,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .innerJoin(parentCategories, eq(categories.parentId, parentCategories.id))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(parentCategories.slug, parentSlug),
        gte(transactions.date, start),
        lte(transactions.date, end),
      ),
    )
    .groupBy(categories.id, categories.name, categories.slug, categories.color, categories.icon)
    .orderBy(desc(sql`sum(${transactions.amount})`));
  return rows;
}

export type DailyTotal = { date: string; income: number; expenses: number };

/** Per-day totals for the month (days with no activity are omitted; the chart fills them). */
export async function getDailyTotals(userId: string, period: Period): Promise<DailyTotal[]> {
  const { start, end } = monthRange(period);
  const rows = await db
    .select({
      date: transactions.date,
      income: sql<number>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} else 0 end), 0)`.mapWith(Number),
      expenses: sql<number>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amount} else 0 end), 0)`.mapWith(Number),
    })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), gte(transactions.date, start), lte(transactions.date, end)))
    .groupBy(transactions.date)
    .orderBy(asc(transactions.date));
  return rows;
}

/** Income totals by category for a month (salary vs other). */
export async function getIncomeBreakdown(userId: string, period: Period): Promise<CategoryTotal[]> {
  const { start, end } = monthRange(period);
  const rows = await db
    .select({
      categoryId: sql<string>`coalesce(${categories.id}::text, 'uncategorised')`,
      name: sql<string>`coalesce(${categories.name}, 'Uncategorised')`,
      slug: sql<string>`coalesce(${categories.slug}, 'uncategorised')`,
      color: categories.color,
      icon: categories.icon,
      total: sql<number>`sum(${transactions.amount})`.mapWith(Number),
      count: sql<number>`count(*)::int`,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, "income"),
        gte(transactions.date, start),
        lte(transactions.date, end),
      ),
    )
    .groupBy(categories.id, categories.name, categories.slug, categories.color, categories.icon)
    .orderBy(desc(sql`sum(${transactions.amount})`));
  return rows;
}

/** Months (year, month) that have any transaction — for the history picker. */
export async function listActivePeriods(userId: string): Promise<Period[]> {
  const rows = await db
    .select({
      year: sql<number>`extract(year from ${transactions.date})::int`,
      month: sql<number>`extract(month from ${transactions.date})::int`,
    })
    .from(transactions)
    .where(eq(transactions.userId, userId))
    .groupBy(sql`1, 2`)
    .orderBy(desc(sql`1`), desc(sql`2`));
  return rows;
}
