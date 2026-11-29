import type { Metadata } from "next";
import Link from "next/link";
import { Lock, Receipt } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { parsePeriod, periodLabel } from "@/lib/dates";
import { EXPENSE_TAB_SLUGS } from "@/lib/categories";
import { listCategoryTree } from "@/lib/queries/categories";
import { getChildBreakdown, getMonthlyTotals, listTransactions } from "@/lib/queries/transactions";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { Card } from "@/components/ui/card";
import { AddTransactionButton } from "@/components/transactions/add-transaction-button";
import { TransactionList } from "@/components/transactions/transaction-list";
import type { CategoryOption } from "@/components/transactions/transaction-dialog";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Expenses" };

type CategoryTab = (typeof EXPENSE_TAB_SLUGS)[number];
type Tab = CategoryTab | "payments";
const PAYMENTS_TAB = "payments" as const;

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string; tab?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const period = parsePeriod(params.month, params.year);
  const tab: Tab =
    params.tab === PAYMENTS_TAB
      ? PAYMENTS_TAB
      : (EXPENSE_TAB_SLUGS as readonly string[]).includes(params.tab ?? "")
        ? (params.tab as Tab)
        : EXPENSE_TAB_SLUGS[0];
  const isPayments = tab === PAYMENTS_TAB;

  const tree = await listCategoryTree(user.id, "expense");
  const parent = isPayments ? undefined : tree.find((p) => p.slug === tab);

  const [rows, children, totals] = await Promise.all([
    isPayments
      ? listTransactions(user.id, { type: "expense", period, sourced: true })
      : listTransactions(user.id, { type: "expense", period, parentSlug: tab }),
    isPayments ? Promise.resolve([]) : getChildBreakdown(user.id, tab, period),
    getMonthlyTotals(user.id, period),
  ]);

  // A tab with no sub-categories still accepts entries: they are filed under the group itself.
  const options: CategoryOption[] = parent
    ? parent.children.length
      ? parent.children.map((c) => ({ id: c.id, name: c.name }))
      : [{ id: parent.id, name: parent.name }]
    : [];
  const tabTotal = rows.reduce((s, r) => s + r.amount, 0);
  const tabName = isPayments ? "Payments" : (parent?.name ?? "Category");

  const query = (t: string) => {
    const q = new URLSearchParams({ tab: t, month: String(period.month), year: String(period.year) });
    return `/expenses?${q.toString()}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description={`Daily spending for ${periodLabel(period)}.`}
        actions={
          <>
            <MonthPicker period={period} />
            {!isPayments ? <AddTransactionButton type="expense" options={options} label={`Add ${parent?.name.toLowerCase() ?? "expense"}`} /> : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="All expenses this month" value={<Money value={totals.expenses} tone="neutral" />} icon={Receipt} tone="negative" className="col-span-2 sm:col-span-1" />
        <StatCard label={`${tabName} total`} value={<Money value={tabTotal} tone="neutral" />} hint={`${rows.length} ${rows.length === 1 ? "entry" : "entries"}`} />
        <StatCard label="Share of expenses" value={totals.expenses > 0 ? `${Math.round((tabTotal / totals.expenses) * 100)}%` : "0%"} />
      </div>

      {/* Category tabs — horizontally scrollable on small screens */}
      <nav aria-label="Expense categories" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-1 rounded-lg bg-muted p-1 sm:w-auto">
          {tree
            .filter((p) => (EXPENSE_TAB_SLUGS as readonly string[]).includes(p.slug))
            .sort((a, b) => EXPENSE_TAB_SLUGS.indexOf(a.slug as CategoryTab) - EXPENSE_TAB_SLUGS.indexOf(b.slug as CategoryTab))
            .map((p) => (
              <li key={p.id}>
                <Link
                  href={query(p.slug)}
                  aria-current={p.slug === tab ? "page" : undefined}
                  className={cn(
                    "touch-link inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors",
                    p.slug === tab ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: p.color ?? undefined }} aria-hidden />
                  {p.name}
                </Link>
              </li>
            ))}
          <li>
            <Link
              href={query(PAYMENTS_TAB)}
              aria-current={isPayments ? "page" : undefined}
              className={cn(
                "touch-link inline-flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors",
                isPayments ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Lock className="size-3.5" aria-hidden />
              Payments
            </Link>
          </li>
        </ul>
      </nav>

      {children.length > 0 ? (
        <Card className="gap-0 py-0">
          <ul className="divide-y">
            {children.map((c) => (
              <li key={c.categoryId} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="truncate">{c.name}</span>
                <span className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground">{c.count}×</span>
                  <Money value={c.total} className="font-medium" tone="neutral" />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {isPayments ? (
        <p className="text-sm text-muted-foreground">
          Expenses created by paying bills, card statements, loan installments, committee months and savings deposits. They are
          managed from their source pages.
        </p>
      ) : null}

      <TransactionList
        rows={rows}
        type="expense"
        options={options}
        groupByDate={!isPayments}
        emptyTitle={isPayments ? `No payments recorded in ${periodLabel(period)}` : `No ${parent?.name.toLowerCase() ?? ""} expenses in ${periodLabel(period)}`}
        emptyDescription={
          isPayments
            ? "Mark a bill, statement, installment or committee month as paid and it will show up here."
            : "Use the add button to record a daily expense. It will appear here and in the dashboard breakdown."
        }
      />
    </div>
  );
}
