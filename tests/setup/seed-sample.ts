/**
 * Synthetic sample data for local QA. Nothing here is real: names, banks, amounts and
 * card digits are made up. Requires process.env.DATABASE_URL to point at the local DB.
 */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { seedUserData } from "@/lib/db/seed-user";
import { categories } from "@/lib/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { bills, committees, creditCards, loans, savingsGoals, transactions } from "@/lib/db/schema";
import { currentPeriod, dateForDay, shiftPeriod, todayISO, addDaysISO } from "@/lib/dates";

export const SAMPLE_USER_ID = process.env.LOCAL_DEV_USER_ID ?? "00000000-0000-4000-8000-000000000001";

export async function seedSampleData(userId = SAMPLE_USER_ID): Promise<string> {
  await db.execute(sql`insert into auth.users (id, email) values (${userId}::uuid, 'dev@example.com') on conflict do nothing`);
  await seedUserData(db, { id: userId, email: "dev@example.com", displayName: "Test User" });

  const slugs = [
    "salary", "other-income", "breakfast", "lunch", "dinner", "snacks", "bus-tickets", "indrive", "local-transport",
    "bike-fuel", "car-fuel", "hostel-rent", "home-internet", "mobile-package", "other-expense",
  ];
  const catRows = await db
    .select({ id: categories.id, slug: categories.slug })
    .from(categories)
    .where(and(eq(categories.userId, userId), inArray(categories.slug, slugs)));
  const cats = Object.fromEntries(catRows.map((c) => [c.slug, c])) as Record<string, { id: string; slug: string }>;
  const today = todayISO();
  const period = currentPeriod();
  const prev = shiftPeriod(period, -1);
  const day = (d: number, p = period) => dateForDay(p, d);

  const existing = await db.select({ id: transactions.id }).from(transactions).where(sql`${transactions.userId} = ${userId}`).limit(1);
  if (existing.length) return userId; // already seeded

  await db.insert(transactions).values([
    { userId, type: "income", categoryId: cats.salary.id, amount: 150000, date: day(1), description: "Monthly salary" },
    { userId, type: "income", categoryId: cats["other-income"].id, amount: 12000, date: day(10), description: "Freelance work" },
    { userId, type: "income", categoryId: cats.salary.id, amount: 150000, date: day(1, prev), description: "Monthly salary" },
    { userId, type: "expense", categoryId: cats.breakfast.id, amount: 350, date: day(2), description: "Paratha & chai" },
    { userId, type: "expense", categoryId: cats.lunch.id, amount: 650, date: day(2), description: "Office lunch" },
    { userId, type: "expense", categoryId: cats.dinner.id, amount: 900, date: day(3), description: "Dinner with friends" },
    { userId, type: "expense", categoryId: cats.snacks.id, amount: 200, date: day(4) },
    { userId, type: "expense", categoryId: cats.lunch.id, amount: 550, date: day(5) },
    { userId, type: "expense", categoryId: cats["bus-tickets"].id, amount: 2500, date: day(6), description: "Lahore trip" },
    { userId, type: "expense", categoryId: cats.indrive.id, amount: 480, date: day(7), description: "Office ride" },
    { userId, type: "expense", categoryId: cats["local-transport"].id, amount: 150, date: day(8) },
    { userId, type: "expense", categoryId: cats["bike-fuel"].id, amount: 1500, date: day(9), notes: "Full tank" },
    { userId, type: "expense", categoryId: cats["car-fuel"].id, amount: 6000, date: day(12) },
    { userId, type: "expense", categoryId: cats["other-expense"].id, amount: 3200, date: day(14), description: "Gift" },
    { userId, type: "expense", categoryId: cats.lunch.id, amount: 600, date: day(15, prev) },
    { userId, type: "expense", categoryId: cats["car-fuel"].id, amount: 5500, date: day(20, prev) },
  ]);

  await db.insert(bills).values([
    { userId, categoryId: cats["hostel-rent"].id, title: "Hostel rent", provider: "Al-Falah Hostel", amount: 18000, dueDate: day(5), periodMonth: period.month, periodYear: period.year },
    { userId, categoryId: cats["home-internet"].id, title: "Home internet", provider: "Nayatel", amount: 3500, billingDate: day(1), dueDate: day(10), periodMonth: period.month, periodYear: period.year },
    { userId, categoryId: cats["mobile-package"].id, title: "Mobile package", provider: "Jazz", amount: 1200, dueDate: addDaysISO(today, 2), periodMonth: period.month, periodYear: period.year },
    { userId, categoryId: cats["hostel-rent"].id, title: "Hostel rent", provider: "Al-Falah Hostel", amount: 18000, dueDate: day(5, prev), periodMonth: prev.month, periodYear: prev.year, status: "paid", paidOn: day(4, prev), paidAmount: 18000 },
  ]);

  await db.insert(creditCards).values([
    { userId, bankCode: "hbl", lastFour: "1234", cardholderName: "Test User", creditLimit: 300000, outstandingBalance: 45000, billingDay: 5, dueDay: 25, annualFee: 5000, marketFeePercent: 2 },
    { userId, bankCode: "meezan", lastFour: "9876", cardholderName: "Test User", creditLimit: 150000, outstandingBalance: 120000, billingDay: 15, dueDay: 5, annualFee: 0, marketFeePercent: 3 },
  ]);

  await db.insert(loans).values([
    { userId, lenderName: "Sample Bank", loanType: "bank", title: "Bike loan", principalAmount: 200000, totalPayable: 240000, remainingBalance: 240000, installmentAmount: 20000, installmentDay: 15, startDate: day(15), totalInstallments: 12 },
  ]);
  const [loan] = await db.select({ id: loans.id }).from(loans).where(sql`${loans.userId} = ${userId}`).limit(1);
  const { loanInstallments } = await import("@/lib/db/schema");
  const { addMonthsClamped } = await import("@/lib/dates");
  await db.insert(loanInstallments).values(
    Array.from({ length: 12 }, (_, i) => ({ userId, loanId: loan.id, installmentNo: i + 1, dueDate: addMonthsClamped(day(15), i, 15), amount: 20000 })),
  );

  await db.insert(committees).values([
    { userId, name: "Office committee", monthlyContribution: 30000, totalMonths: 12, membersCount: 12, startDate: day(1, prev), dueDay: 10 },
  ]);
  const [committee] = await db.select({ id: committees.id }).from(committees).where(sql`${committees.userId} = ${userId}`).limit(1);
  const { committeePayments } = await import("@/lib/db/schema");
  await db.insert(committeePayments).values(
    Array.from({ length: 12 }, (_, i) => {
      const p = shiftPeriod(prev, i);
      return { userId, committeeId: committee.id, periodMonth: p.month, periodYear: p.year, dueDate: dateForDay(p, 10), amount: 30000, status: i === 0 ? ("paid" as const) : ("unpaid" as const), paidOn: i === 0 ? dateForDay(p, 9) : null };
    }),
  );

  await db.insert(savingsGoals).values([
    { userId, name: "Emergency fund", targetAmount: 500000, color: "var(--chart-6)" },
    { userId, name: "New laptop", targetAmount: 250000, color: "var(--chart-1)", deadline: addDaysISO(today, 120) },
  ]);
  void randomUUID;
  return userId;
}
