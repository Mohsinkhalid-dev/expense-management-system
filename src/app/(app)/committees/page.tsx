import type { Metadata } from "next";
import { HandCoins, Users, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { ensureCommitteePeriods } from "@/lib/committees/periods";
import { getCommitteesSummary, listCommitteePaymentsForCommittees, listCommittees, type CommitteePaymentDto } from "@/lib/queries/committees";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { AddCommitteeButton } from "@/components/committees/add-committee-button";
import { CommitteeList } from "@/components/committees/committee-list";
import { ShowCompletedToggle } from "@/components/committees/show-completed-toggle";

export const metadata: Metadata = { title: "Committees" };

export default async function CommitteesPage({
  searchParams,
}: {
  searchParams: Promise<{ completed?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const includeCompleted = params.completed === "1";
  const today = todayISO();

  // Open-ended committees get their upcoming rows created lazily (ARCHITECTURE §7.11).
  await ensureCommitteePeriods(user.id);

  const [committees, summary] = await Promise.all([
    listCommittees(user.id, { includeCompleted }, today),
    getCommitteesSummary(user.id),
  ]);
  // Monthly rows are shown in a dialog on this page (no detail route), so load them up front.
  const paymentsById: Record<string, CommitteePaymentDto[]> = await listCommitteePaymentsForCommittees(
    user.id,
    committees.map((c) => c.id),
    today,
  );

  const overdueMonths = committees.filter((c) => c.status === "active").reduce((s, c) => s + c.overdueCount, 0);
  const activeLabel = `${summary.activeCommittees} active ${summary.activeCommittees === 1 ? "committee" : "committees"}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Committees"
        description="Monthly contributions and payouts."
        actions={
          <>
            <ShowCompletedToggle checked={includeCompleted} />
            <AddCommitteeButton />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard
          label="Paid so far"
          value={<Money value={summary.totalPaid} tone="neutral" />}
          icon={HandCoins}
          tone="positive"
          hint="Across all committees"
          className="col-span-2 sm:col-span-1"
        />
        <StatCard label="Monthly commitment" value={<Money value={summary.monthlyCommitment} tone="neutral" />} icon={Wallet} tone="info" hint={activeLabel} />
        <StatCard
          label="Active committees"
          value={summary.activeCommittees}
          icon={Users}
          tone={overdueMonths > 0 ? "warning" : "default"}
          hint={overdueMonths > 0 ? `${overdueMonths} ${overdueMonths === 1 ? "month" : "months"} overdue` : "Nothing overdue"}
        />
      </div>

      <CommitteeList committees={committees} paymentsById={paymentsById} today={today} />
    </div>
  );
}
