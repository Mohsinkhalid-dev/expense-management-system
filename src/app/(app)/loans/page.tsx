import type { Metadata } from "next";
import { CalendarClock, Landmark, Scale } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getLoansSummary, listLoans } from "@/lib/queries/loans";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { AddLoanButton } from "@/components/loans/add-loan-button";
import { ShowClosedToggle } from "@/components/loans/show-closed-toggle";
import { LoanList } from "@/components/loans/loan-list";

export const metadata: Metadata = { title: "Loans" };

export default async function LoansPage({ searchParams }: { searchParams: Promise<{ closed?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const includeClosed = params.closed === "1";

  const [loans, summary] = await Promise.all([listLoans(user.id, { includeClosed }), getLoansSummary(user.id)]);
  const closedCount = loans.filter((l) => l.status === "closed").length;
  const defaultBorrowerName = (user.user_metadata?.display_name as string | undefined) || undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Loans"
        description="Bank and personal loans with their EMI schedules."
        actions={
          <>
            <ShowClosedToggle checked={includeClosed} />
            <AddLoanButton defaultBorrowerName={defaultBorrowerName} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard
          label="Total remaining"
          value={<Money value={summary.totalRemaining} tone="neutral" />}
          icon={Scale}
          tone="warning"
          hint="Across active loans"
          className="col-span-2 sm:col-span-1"
        />
        <StatCard
          label="Monthly commitment"
          value={<Money value={summary.monthlyCommitment} tone="neutral" />}
          icon={CalendarClock}
          tone="info"
          hint="Sum of active installments"
        />
        <StatCard
          label="Active loans"
          value={summary.activeLoans}
          icon={Landmark}
          hint={includeClosed ? `${closedCount} closed ${closedCount === 1 ? "loan" : "loans"} shown` : "Closed loans hidden"}
        />
      </div>

      <LoanList loans={loans} includeClosed={includeClosed} />
    </div>
  );
}
