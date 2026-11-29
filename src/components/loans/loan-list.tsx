import Link from "next/link";
import { CalendarClock, Landmark } from "lucide-react";
import type { LoanDto } from "@/lib/queries/loans";
import { formatDate } from "@/lib/dates";
import { LOAN_TYPE_LABEL } from "@/lib/validations/loans";
import { Card } from "@/components/ui/card";
import { Money } from "@/components/shared/money";
import { BankLogo } from "@/components/shared/bank-logo";
import { ProgressBar } from "@/components/shared/progress-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { AddLoanButton } from "./add-loan-button";
import { LoanActionsMenu } from "./loan-actions-menu";
import { LoanTypeBadge, LoanTypeIcon } from "./loan-type-badge";
import { loanDisplayName } from "./loan-helpers";

export function LoanList({
  loans,
  includeClosed,
}: {
  loans: LoanDto[];
  includeClosed: boolean;
}) {
  const active = loans.filter((l) => l.status === "active");
  const closed = loans.filter((l) => l.status === "closed");

  if (loans.length === 0) {
    return (
      <EmptyState
        icon={Landmark}
        title="No loans"
        description={
          includeClosed
            ? "Track a bank or personal loan and its monthly installments."
            : "Track a bank or personal loan and its monthly installments. Closed loans are hidden — use “Show closed” to see them."
        }
        action={<AddLoanButton />}
      />
    );
  }

  return (
    <div className="space-y-6">
      {active.length > 0 ? (
        <LoanGrid loans={active} />
      ) : (
        <EmptyState
          icon={Landmark}
          title="No active loans"
          description="Every loan is closed. Add a new one to start a schedule."
          action={<AddLoanButton variant="outline" />}
        />
      )}
      {closed.length > 0 ? (
        <section aria-labelledby="closed-loans-heading" className="space-y-3">
          <h2
            id="closed-loans-heading"
            className="text-sm font-semibold text-muted-foreground"
          >
            Closed loans <span className="font-normal">({closed.length})</span>
          </h2>
          <LoanGrid loans={closed} />
        </section>
      ) : null}
    </div>
  );
}

function LoanGrid({ loans }: { loans: LoanDto[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
      {loans.map((loan) => (
        <li key={loan.id} className="min-w-0">
          <LoanCard loan={loan} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Whole card opens the detail page (stretched link); the ⋯ menu sits above the link layer.
 */
function LoanCard({ loan }: { loan: LoanDto }) {
  const isClosed = loan.status === "closed";
  const next = loan.nextInstallment;
  const isPersonal = loan.loanType === "personal";
  return (
    <Card
      className={
        "relative gap-4 px-4 py-4 transition-[box-shadow,color] hover:shadow-sm hover:ring-foreground/20 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:focus-visible]:ring-offset-2 has-[a:focus-visible]:ring-offset-background sm:px-5 sm:py-5"
      }
    >
      <div className="flex items-start gap-3">
        {loan.bankCode ? (
          <BankLogo bankCode={loan.bankCode} size={40} />
        ) : (
          <LoanTypeIcon type={loan.loanType} />
        )}
        <div className="min-w-0 flex-1">
          <Link
            href={`/loans/${loan.id}`}
            className="block truncate text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:ring-0"
          >
            {loan.lenderName}
          </Link>
          <p className="truncate text-xs text-muted-foreground">
            {loan.title ?? LOAN_TYPE_LABEL[loan.loanType]}
            {loan.borrowerName ? ` · ${loan.borrowerName}` : ""}
          </p>
        </div>
        <LoanTypeBadge type={loan.loanType} className="hidden sm:inline-flex" />
        <div className="relative z-10 -mr-2 -mt-1">
          <LoanActionsMenu loan={loan} />
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-muted-foreground">Remaining</p>
        <Money
          value={loan.remainingBalance}
          tone="neutral"
          className="block text-xl font-semibold tracking-tight"
        />
        <p className="text-xs text-muted-foreground">
          of <Money value={loan.totalPayable} tone="neutral" />{" "}
          {isPersonal ? "borrowed" : "payable"}
        </p>
      </div>

      <div className="space-y-1.5">
        <ProgressBar
          value={loan.progressPct}
          color={isClosed ? "var(--status-paid-dot)" : "var(--accent-brand)"}
          label={`${Math.round(loan.progressPct)}% of ${loanDisplayName(loan)} repaid`}
        />
        <p className="text-xs text-muted-foreground tabular-nums">
          {isPersonal ? (
            <>
              <Money value={loan.paidTotal} tone="neutral" /> paid back ·{" "}
              {loan.paidInstallments}{" "}
              {loan.paidInstallments === 1 ? "payment" : "payments"}
            </>
          ) : (
            <>
              {loan.paidInstallments} of {loan.totalInstallments} paid ·{" "}
              <Money value={loan.installmentAmount} tone="neutral" />
              /mo
            </>
          )}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        {isClosed ? (
          <>
            <span className="text-muted-foreground">
              {isPersonal ? "Fully repaid" : "All installments settled"}
            </span>
            <StatusBadge status="closed" />
          </>
        ) : isPersonal ? (
          <>
            <span className="inline-flex min-w-0 items-center gap-1 text-muted-foreground">
              <CalendarClock className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">
                Taken {formatDate(loan.startDate)}
              </span>
            </span>
            <StatusBadge status="active" />
          </>
        ) : next ? (
          <>
            <span className="inline-flex min-w-0 items-center gap-1 text-muted-foreground">
              <CalendarClock className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">Due {formatDate(next.dueDate)}</span>
            </span>
            <StatusBadge status={next.derivedStatus} />
          </>
        ) : (
          <>
            <span className="text-muted-foreground">No installments due</span>
            <StatusBadge status="active" />
          </>
        )}
      </div>
    </Card>
  );
}
