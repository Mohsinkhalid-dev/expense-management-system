import "server-only";

import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/lib/db";
import { bills, categories } from "@/lib/db/schema";
import { overdueWhere, statusRankSql, sumMoney, upcomingWhere } from "@/lib/db/filters";
import { addDaysISO, todayISO, type Period } from "@/lib/dates";
import { deriveStatus, type DerivedStatus, type StatusSummary, emptySummary, addToSummary } from "@/lib/status";

export type BillDto = {
  id: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  categoryColor: string | null;
  /** Parent group: "Rent" or "Internet & Mobile". */
  groupName: string | null;
  title: string;
  provider: string | null;
  amount: number;
  billingDate: string | null;
  dueDate: string;
  periodMonth: number;
  periodYear: number;
  status: "paid" | "unpaid";
  derivedStatus: DerivedStatus;
  paidOn: string | null;
  paidAmount: number | null;
  transactionId: string | null;
  isRecurring: boolean;
  notes: string | null;
};

const parentCategories = alias(categories, "parent_categories");

function baseSelect() {
  return db
    .select({
      bill: bills,
      categoryName: categories.name,
      categorySlug: categories.slug,
      categoryColor: categories.color,
      groupName: parentCategories.name,
    })
    .from(bills)
    .innerJoin(categories, eq(bills.categoryId, categories.id))
    .leftJoin(parentCategories, eq(categories.parentId, parentCategories.id));
}

type Row = Awaited<ReturnType<ReturnType<typeof baseSelect>["execute"]>>[number];

function toDtos(rows: Row[], today: string): BillDto[] {
  return rows.map(({ bill: b, categoryName, categorySlug, categoryColor, groupName }) => ({
    id: b.id,
    categoryId: b.categoryId,
    categoryName,
    categorySlug,
    categoryColor,
    // A bill filed directly under Rent / Internet & Mobile belongs to that group.
    groupName: groupName ?? categoryName,
    title: b.title,
    provider: b.provider,
    amount: b.amount,
    billingDate: b.billingDate,
    dueDate: b.dueDate,
    periodMonth: b.periodMonth,
    periodYear: b.periodYear,
    status: b.status,
    derivedStatus: deriveStatus(b.status, b.dueDate, today),
    paidOn: b.paidOn,
    paidAmount: b.paidAmount,
    transactionId: b.transactionId,
    isRecurring: b.isRecurring,
    notes: b.notes,
  }));
}

export type BillFilters = { period?: Period; categorySlugs?: string[] };

/** Bills for a month, overdue first, then unpaid, then paid; within a group by due date. */
export async function listBills(userId: string, filters: BillFilters = {}, today = todayISO()): Promise<BillDto[]> {
  const conditions = [eq(bills.userId, userId)];
  if (filters.period) {
    conditions.push(eq(bills.periodYear, filters.period.year), eq(bills.periodMonth, filters.period.month));
  }
  if (filters.categorySlugs?.length) conditions.push(inArray(categories.slug, filters.categorySlugs));
  const rows = await baseSelect()
    .where(and(...conditions))
    .orderBy(statusRankSql(bills, today), asc(bills.dueDate), asc(bills.title));
  return toDtos(rows, today);
}

export async function getBill(userId: string, id: string, today = todayISO()): Promise<BillDto | null> {
  const rows = await baseSelect().where(and(eq(bills.userId, userId), eq(bills.id, id)));
  const [dto] = toDtos(rows, today);
  return dto ?? null;
}

/** Paid / unpaid / overdue amounts for the month. */
export async function getBillsSummary(userId: string, period: Period, today = todayISO()): Promise<StatusSummary & { count: number }> {
  const rows = await db
    .select({ status: bills.status, dueDate: bills.dueDate, amount: bills.amount })
    .from(bills)
    .where(and(eq(bills.userId, userId), eq(bills.periodYear, period.year), eq(bills.periodMonth, period.month)));
  const summary = emptySummary();
  for (const r of rows) addToSummary(summary, deriveStatus(r.status, r.dueDate, today), r.amount);
  return { ...summary, count: rows.length };
}

export async function listUpcomingBills(userId: string, today = todayISO(), days = 30): Promise<BillDto[]> {
  const rows = await baseSelect()
    .where(and(eq(bills.userId, userId), upcomingWhere(bills, today, days)))
    .orderBy(asc(bills.dueDate));
  return toDtos(rows, today);
}

export async function listOverdueBills(userId: string, today = todayISO()): Promise<BillDto[]> {
  const rows = await baseSelect()
    .where(and(eq(bills.userId, userId), overdueWhere(bills, today)))
    .orderBy(asc(bills.dueDate));
  return toDtos(rows, today);
}

export type BillsWindow = { period: BillDto[]; upcoming: BillDto[]; overdue: BillDto[] };

const STATUS_RANK: Record<DerivedStatus, number> = { overdue: 0, unpaid: 1, paid: 2 };

/**
 * listBills({ period }) + listUpcomingBills + listOverdueBills in ONE statement, for the dashboard.
 * Rows come back ordered by due date and title; the month list is then stably re-ranked
 * overdue → unpaid → paid exactly like listBills.
 */
export async function listBillsWindow(userId: string, period: Period, today = todayISO(), days = 30): Promise<BillsWindow> {
  const rows = await baseSelect()
    .where(
      and(
        eq(bills.userId, userId),
        or(
          and(eq(bills.periodYear, period.year), eq(bills.periodMonth, period.month)),
          overdueWhere(bills, today),
          upcomingWhere(bills, today, days),
        ),
      ),
    )
    .orderBy(asc(bills.dueDate), asc(bills.title));
  const all = toDtos(rows, today);
  const horizon = addDaysISO(today, days);
  return {
    period: all
      .filter((b) => b.periodYear === period.year && b.periodMonth === period.month)
      .sort((a, b) => STATUS_RANK[a.derivedStatus] - STATUS_RANK[b.derivedStatus]),
    upcoming: all.filter((b) => b.status === "unpaid" && b.dueDate >= today && b.dueDate <= horizon),
    overdue: all.filter((b) => b.status === "unpaid" && b.dueDate < today),
  };
}

/** Σ amount of bills in the month (what the dashboard shows as "rent & recurring"). */
export async function getMonthlyBillsTotal(userId: string, period: Period): Promise<number> {
  const [row] = await db
    .select({ total: sumMoney(bills.amount) })
    .from(bills)
    .where(and(eq(bills.userId, userId), eq(bills.periodYear, period.year), eq(bills.periodMonth, period.month)));
  return row?.total ?? 0;
}

/** Most recent period that has any bill (used to suggest "copy from"). */
export async function getLatestBillPeriod(userId: string): Promise<Period | null> {
  const [row] = await db
    .select({ year: bills.periodYear, month: bills.periodMonth })
    .from(bills)
    .where(eq(bills.userId, userId))
    .orderBy(desc(bills.periodYear), desc(bills.periodMonth))
    .limit(1);
  return row ?? null;
}

const BILL_GROUP_SLUGS = ["rent", "utilities"] as const;

/**
 * Categories the Bills page can use: every sub-category of Rent / Internet & Mobile (system ones
 * like Hostel Rent and custom ones alike), and a group itself when it has no sub-categories.
 */
export async function listBillCategories(userId: string) {
  const rows = await db
    .select({ id: categories.id, name: categories.name, slug: categories.slug, parentId: categories.parentId, color: categories.color })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.kind, "expense")))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
  const groups = rows.filter((r) => (BILL_GROUP_SLUGS as readonly string[]).includes(r.slug));
  const options: { id: string; name: string; slug: string; color: string | null; group?: string }[] = [];
  for (const g of groups) {
    const children = rows.filter((r) => r.parentId === g.id);
    if (children.length === 0) options.push({ id: g.id, name: g.name, slug: g.slug, color: g.color });
    else for (const c of children) options.push({ id: c.id, name: c.name, slug: c.slug, color: c.color, group: g.name });
  }
  return options;
}
