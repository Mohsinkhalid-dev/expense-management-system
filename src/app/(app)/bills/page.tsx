import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, Check, Clock, FileText } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { parsePeriod, periodLabel, shiftPeriod, todayISO } from "@/lib/dates";
import { getBillsSummary, getLatestBillPeriod, listBillCategories, listBills, type BillDto } from "@/lib/queries/bills";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { AddBillButton } from "@/components/bills/add-bill-button";
import { CopyBillsButton, type CopyBillItem } from "@/components/bills/copy-bills-button";
import { BillList } from "@/components/bills/bill-list";

export const metadata: Metadata = { title: "Bills" };

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const period = parsePeriod(params.month, params.year);
  const previous = shiftPeriod(period, -1);
  const today = todayISO();

  // The previous month's recurring bills power the "Copy from <previous month>" shortcut (US3.5).
  const [rows, summary, categories, latest, previousRows] = await Promise.all([
    listBills(user.id, { period }, today),
    getBillsSummary(user.id, period, today),
    listBillCategories(user.id),
    getLatestBillPeriod(user.id),
    listBills(user.id, { period: previous }, today),
  ]);

  const recurring = toCopyItems(rows);
  const previousRecurring = toCopyItems(previousRows);
  const counts = {
    paid: rows.filter((r) => r.derivedStatus === "paid").length,
    unpaid: rows.filter((r) => r.derivedStatus === "unpaid").length,
    overdue: rows.filter((r) => r.derivedStatus === "overdue").length,
  };
  const isEmpty = rows.length === 0;
  const showLatestHint =
    isEmpty && previousRecurring.length === 0 && latest !== null && (latest.month !== period.month || latest.year !== period.year);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bills"
        description={`Rent, internet and mobile bills for ${periodLabel(period)}.`}
        actions={
          <>
            <MonthPicker period={period} />
            {!isEmpty ? <CopyBillsButton from={period} bills={recurring} compact showViewAction /> : null}
            <AddBillButton categories={categories} period={period} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total this month"
          value={<Money value={summary.total} tone="neutral" />}
          icon={FileText}
          tone="info"
          hint={`${summary.count} ${summary.count === 1 ? "bill" : "bills"}`}
        />
        <StatCard label="Paid" value={<Money value={summary.paid} tone="neutral" />} icon={Check} tone="positive" hint={countHint(counts.paid, "paid")} />
        <StatCard label="Unpaid" value={<Money value={summary.unpaid} tone="neutral" />} icon={Clock} tone="warning" hint={countHint(counts.unpaid, "unpaid")} />
        <StatCard
          label="Overdue"
          value={<Money value={summary.overdue} tone={summary.overdue > 0 ? "negative" : "neutral"} />}
          icon={AlertCircle}
          tone="negative"
          hint={countHint(counts.overdue, "overdue")}
        />
      </div>

      {isEmpty ? (
        <EmptyState
          icon={FileText}
          title={`No bills for ${periodLabel(period)}`}
          description={
            previousRecurring.length
              ? `Copy the ${previousRecurring.length} recurring ${previousRecurring.length === 1 ? "bill" : "bills"} from ${periodLabel(previous)} or add one manually.`
              : "Add rent, internet and mobile bills to see what is due this month."
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {previousRecurring.length ? (
                <CopyBillsButton from={previous} bills={previousRecurring} label={`Copy from ${periodLabel(previous)}`} variant="default" />
              ) : null}
              <AddBillButton categories={categories} period={period} variant={previousRecurring.length ? "outline" : "default"} />
              {showLatestHint ? (
                <Button variant="ghost" asChild>
                  <Link href={`/bills?month=${latest.month}&year=${latest.year}`}>View {periodLabel(latest)}</Link>
                </Button>
              ) : null}
            </div>
          }
        />
      ) : (
        <BillList rows={rows} categories={categories} period={period} today={today} />
      )}
    </div>
  );
}

function toCopyItems(bills: BillDto[]): CopyBillItem[] {
  return bills.filter((b) => b.isRecurring).map((b) => ({ id: b.id, title: b.title, amount: b.amount }));
}

function countHint(n: number, label: string) {
  return `${n} ${n === 1 ? "bill" : "bills"} ${label}`;
}
