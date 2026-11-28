import type { Metadata } from "next";
import { Flag, PiggyBank, Target, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { currentPeriod, parsePeriod, periodLabel, todayISO } from "@/lib/dates";
import { getSavingsSummary, listContributionsForGoals, listGoals, type ContributionDto } from "@/lib/queries/savings";
import { PageHeader } from "@/components/shared/page-header";
import { MonthPicker } from "@/components/shared/month-picker";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { AddGoalButton } from "@/components/savings/add-goal-button";
import { ArchivedToggle } from "@/components/savings/archived-toggle";
import { GoalList } from "@/components/savings/goal-list";

export const metadata: Metadata = { title: "Savings" };

export default async function SavingsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; year?: string; archived?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const period = parsePeriod(params.month, params.year);
  const showArchived = params.archived === "1";

  const [goals, summary] = await Promise.all([
    listGoals(user.id, { includeArchived: showArchived }),
    getSavingsSummary(user.id, period),
  ]);
  // History dialogs open instantly from preloaded rows; goal counts are small.
  const contributionsByGoal: Record<string, ContributionDto[]> = await listContributionsForGoals(
    user.id,
    goals.map((g) => g.id),
  );

  const now = currentPeriod();
  const isCurrentMonth = period.month === now.month && period.year === now.year;
  const active = goals.filter((g) => g.status === "active");
  const completed = goals.filter((g) => g.status === "completed").length;
  const toGo = active.reduce((s, g) => s + g.remaining, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Savings"
        description="Goals and contributions."
        actions={
          <>
            <MonthPicker period={period} />
            <AddGoalButton />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total saved"
          value={<Money value={summary.totalSaved} tone="neutral" />}
          icon={PiggyBank}
          tone="positive"
          hint={summary.activeGoals ? `${summary.activeGoals} active ${summary.activeGoals === 1 ? "goal" : "goals"}` : "No active goals"}
        />
        <StatCard
          label="Total target"
          value={<Money value={summary.totalTarget} tone="neutral" />}
          icon={Target}
          tone="info"
          hint={
            toGo > 0 ? (
              <>
                <Money value={toGo} tone="neutral" /> to go
              </>
            ) : active.length ? (
              "All targets reached"
            ) : undefined
          }
        />
        <StatCard label="Active goals" value={summary.activeGoals} icon={Flag} hint={completed ? `${completed} completed` : undefined} />
        <StatCard
          label={isCurrentMonth ? "Saved this month" : `Saved in ${periodLabel(period)}`}
          value={<Money value={summary.monthDeposits} signed tone="auto" />}
          icon={Wallet}
          tone={summary.monthDeposits < 0 ? "warning" : "default"}
          hint="Deposits minus withdrawals"
        />
      </div>

      <section aria-labelledby="goals-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="goals-heading" className="text-sm font-semibold">
            Goals
          </h2>
          <ArchivedToggle checked={showArchived} />
        </div>
        <GoalList goals={goals} contributionsByGoal={contributionsByGoal} today={todayISO()} showArchived={showArchived} />
      </section>
    </div>
  );
}
