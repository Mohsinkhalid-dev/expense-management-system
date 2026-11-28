import type { Metadata } from "next";
import { Briefcase, Coins, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { parsePeriod, periodLabel } from "@/lib/dates";
import { listCategories } from "@/lib/queries/categories";
import { getIncomeBreakdown, listTransactions } from "@/lib/queries/transactions";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { AddTransactionButton } from "@/components/transactions/add-transaction-button";
import { TransactionList } from "@/components/transactions/transaction-list";
import { toCategoryOptions } from "@/lib/category-options";

export const metadata: Metadata = { title: "Income" };

export default async function IncomePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const period = parsePeriod(params.month, params.year);

  const [rows, breakdown, categories] = await Promise.all([
    listTransactions(user.id, { type: "income", period }),
    getIncomeBreakdown(user.id, period),
    listCategories(user.id, "income"),
  ]);

  const options = toCategoryOptions(categories);
  const total = breakdown.reduce((s, b) => s + b.total, 0);
  const salary = breakdown.find((b) => b.slug === "salary")?.total ?? 0;
  const other = total - salary;
  const salaryCategoryId = categories.find((c) => c.slug === "salary")?.id;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Income"
        description={`Salary and other income for ${periodLabel(period)}.`}
        actions={
          <>
            <MonthPicker period={period} />
            <AddTransactionButton type="income" options={options} defaultCategoryId={salaryCategoryId} />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Total income" value={<Money value={total} tone="neutral" />} icon={Wallet} tone="positive" hint={`${rows.length} ${rows.length === 1 ? "entry" : "entries"}`} />
        <StatCard label="Salary" value={<Money value={salary} tone="neutral" />} icon={Briefcase} tone="info" />
        <StatCard label="Other income" value={<Money value={other} tone="neutral" />} icon={Coins} tone="default" />
      </div>

      <TransactionList
        rows={rows}
        type="income"
        options={options}
        emptyTitle={`No income recorded in ${periodLabel(period)}`}
        emptyDescription="Add your salary or any other income to see it here and on the dashboard."
      />
    </div>
  );
}
