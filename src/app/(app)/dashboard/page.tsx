import type { Metadata } from "next";
import { CreditCard, Landmark, PiggyBank, Receipt, Scale, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { parsePeriod, periodLabel, todayISO } from "@/lib/dates";
import { getDashboardData } from "@/lib/queries/dashboard";
import { formatMoney } from "@/lib/money";
import { ensureCommitteePeriods } from "@/lib/committees/periods";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { PayableList } from "@/components/dashboard/payable-list";
import { StatusSummary } from "@/components/dashboard/status-summary";
import { ChartsRow } from "@/components/dashboard/charts-row";
import { RecurringBills } from "@/components/dashboard/recurring-bills";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const period = parsePeriod(params.month, params.year);
  // Not awaited here: only the committee-payment query inside getDashboardData waits on it.
  const committeeSync = ensureCommitteePeriods(user.id);
  const d = await getDashboardData(user.id, period, todayISO(), { committeeSync });
  const name = (user.user_metadata?.display_name as string | undefined)?.split(" ")[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title={name ? `Hello, ${name}` : "Dashboard"}
        description={`Your money in ${periodLabel(period)}.`}
        actions={<MonthPicker period={period} />}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-5">
        <StatCard label="Income" value={<Money value={d.totals.income} tone="neutral" />} icon={Wallet} tone="positive" />
        <StatCard label="Expenses" value={<Money value={d.totals.expenses} tone="neutral" />} icon={Receipt} tone="negative" />
        <StatCard
          label="Remaining"
          value={<Money value={d.totals.remaining} tone={d.totals.remaining < 0 ? "negative" : "neutral"} />}
          icon={Scale}
          tone={d.totals.remaining < 0 ? "warning" : "info"}
          hint={d.totals.income > 0 ? `${Math.round((d.totals.expenses / d.totals.income) * 100)}% of income spent` : "No income recorded"}
        />
        <StatCard
          label="Card outstanding (current)"
          value={<Money value={d.cards.totalOutstanding} tone="neutral" owed />}
          icon={CreditCard}
          tone="warning"
          hint={d.cards.activeCards ? `${d.cards.activeCards} active ${d.cards.activeCards === 1 ? "card" : "cards"}` : "No cards yet"}
        />
        <StatCard
          label="Total savings (current)"
          value={<Money value={d.savings.totalSaved} tone="neutral" />}
          icon={PiggyBank}
          tone="positive"
          hint={d.savings.activeGoals ? `${d.savings.activeGoals} active ${d.savings.activeGoals === 1 ? "goal" : "goals"}` : "No goals yet"}
          className="col-span-2 md:col-span-1"
        />
      </div>

      {d.overdue.length > 0 ? (
        <PayableList
          title="Overdue"
          items={d.overdue}
          today={d.today}
          tone="overdue"
          emptyTitle="Nothing overdue"
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <PayableList
            title="Upcoming in the next 30 days"
            items={d.upcoming}
            today={d.today}
            emptyTitle="Nothing due in the next 30 days"
            emptyDescription="Card statements, loan installments, bills and committee payments will appear here."
          />
        </div>
        <StatusSummary summary={d.statusSummary} />
      </div>

      <ChartsRow daily={d.daily} breakdown={d.breakdown} period={period} total={d.totals.expenses} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecurringBills bills={d.bills} total={d.billsTotal} period={period} />
        </div>
        <div className="grid grid-cols-1 gap-3">
          <StatCard
            label="Loans remaining"
            value={<Money value={d.loans.totalRemaining} tone="neutral" />}
            icon={Landmark}
            hint={d.loans.activeLoans ? `${d.loans.activeLoans} active · ${formatMoney(d.loans.monthlyCommitment)} / month` : "No active loans"}
          />
          <StatCard
            label="Committee paid so far"
            value={<Money value={d.committees.totalPaid} tone="neutral" />}
            hint={d.committees.activeCommittees ? `${d.committees.activeCommittees} active · ${formatMoney(d.committees.monthlyCommitment)} / month` : "No active committee"}
          />
          <StatCard
            label="Saved this month"
            value={<Money value={d.savings.monthDeposits} tone="neutral" signed />}
            hint={d.savings.totalTarget ? `Target across goals: ${formatMoney(d.savings.totalTarget)}` : undefined}
          />
        </div>
      </div>
    </div>
  );
}
