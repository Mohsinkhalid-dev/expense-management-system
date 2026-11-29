import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  HandCoins,
  Scale,
  Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getLoan, listInstallments } from "@/lib/queries/loans";
import { LOAN_TYPE_LABEL } from "@/lib/validations/loans";
import { dueLabel, formatDate, todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { ProgressBar } from "@/components/shared/progress-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card } from "@/components/ui/card";
import { LoanActionsMenu } from "@/components/loans/loan-actions-menu";
import { LoanTypeBadge } from "@/components/loans/loan-type-badge";
import { InstallmentTable } from "@/components/loans/installment-table";
import { PersonalPayments } from "@/components/loans/personal-payments";
import { loanDisplayName, ordinalDay } from "@/components/loans/loan-helpers";

export const metadata: Metadata = { title: "Loan" };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function LoanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const today = todayISO();
  const loan = await getLoan(user.id, id, today);
  if (!loan) notFound();
  const installments = await listInstallments(user.id, id, today);

  const next = loan.status === "active" ? loan.nextInstallment : null;
  const isClosed = loan.status === "closed";
  const isPersonal = loan.loanType === "personal";
  const lastPayment = isPersonal
    ? ([...installments].sort((a, b) =>
        (b.paidOn ?? b.dueDate).localeCompare(a.paidOn ?? a.dueDate),
      )[0] ?? null)
    : null;
  const paymentsLabel = `${loan.paidInstallments} ${loan.paidInstallments === 1 ? "payment" : "payments"}`;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/loans"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Loans
        </Link>
        <PageHeader
          title={loanDisplayName(loan)}
          description={
            isPersonal
              ? `${LOAN_TYPE_LABEL[loan.loanType]} · taken on ${formatDate(loan.startDate)}`
              : `${LOAN_TYPE_LABEL[loan.loanType]} · installment on the ${ordinalDay(loan.installmentDay)} of each month · started ${formatDate(loan.startDate)}`
          }
          actions={
            <>
              <LoanTypeBadge type={loan.loanType} />
              <StatusBadge status={loan.status} />
              <LoanActionsMenu loan={loan} afterDelete="navigate" />
            </>
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Remaining balance"
          value={<Money value={loan.remainingBalance} tone="neutral" />}
          icon={Scale}
          tone={isClosed ? "default" : "warning"}
          hint={
            isPersonal ? (
              <>
                of <Money value={loan.totalPayable} tone="neutral" /> borrowed
              </>
            ) : (
              <>
                of <Money value={loan.totalPayable} tone="neutral" /> payable ·
                principal <Money value={loan.principalAmount} tone="neutral" />
                {loan.advanceAmount > 0 ? (
                  <>
                    {" "}
                    · advance{" "}
                    <Money value={loan.advanceAmount} tone="neutral" /> paid up
                    front
                  </>
                ) : null}
              </>
            )
          }
        />
        <StatCard
          label="Paid so far"
          value={<Money value={loan.paidTotal} tone="neutral" />}
          icon={CheckCircle2}
          tone="positive"
          hint={
            isPersonal
              ? paymentsLabel
              : `${loan.paidInstallments} of ${loan.totalInstallments} installments`
          }
        />
        {isPersonal ? (
          <>
            <StatCard
              label="Loan amount"
              value={<Money value={loan.principalAmount} tone="neutral" />}
              icon={Wallet}
              tone="info"
              hint={`Taken on ${formatDate(loan.startDate)}`}
            />
            <StatCard
              label="Last payment"
              value={
                isClosed
                  ? "Closed"
                  : lastPayment
                    ? formatDate(
                        lastPayment.paidOn ?? lastPayment.dueDate,
                        "d MMM",
                      )
                    : "None"
              }
              icon={HandCoins}
              hint={
                isClosed ? (
                  "Fully repaid"
                ) : lastPayment ? (
                  <Money
                    value={lastPayment.paidAmount ?? lastPayment.amount}
                    tone="neutral"
                  />
                ) : (
                  "Nothing paid back yet"
                )
              }
            />
          </>
        ) : null}
        {isPersonal ? null : (
          <>
            <StatCard
              label="Installment"
              value={<Money value={loan.installmentAmount} tone="neutral" />}
              icon={Wallet}
              tone="info"
              hint={`Due on the ${ordinalDay(loan.installmentDay)} of each month`}
            />
            <StatCard
              label="Next due"
              value={
                isClosed
                  ? "Closed"
                  : next
                    ? formatDate(next.dueDate, "d MMM")
                    : "None"
              }
              icon={CalendarClock}
              tone={next?.derivedStatus === "overdue" ? "negative" : "default"}
              hint={
                isClosed ? (
                  "All installments settled"
                ) : next ? (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span>
                      {dueLabel(next.dueDate, today)} ·{" "}
                      <Money value={next.amount} tone="neutral" />
                    </span>
                    <StatusBadge status={next.derivedStatus} size="sm" />
                  </span>
                ) : (
                  "Nothing scheduled"
                )
              }
            />
          </>
        )}
      </div>

      <Card className="gap-2 px-4 py-4 sm:px-5">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium">Progress</span>
          <span className="text-muted-foreground tabular-nums">
            {Math.round(loan.progressPct)}%
          </span>
        </div>
        <ProgressBar
          value={loan.progressPct}
          color={isClosed ? "var(--status-paid-dot)" : "var(--accent-brand)"}
          label={`${Math.round(loan.progressPct)}% of ${loanDisplayName(loan)} repaid`}
        />
        <p className="text-xs text-muted-foreground tabular-nums">
          <Money value={loan.paidTotal} tone="neutral" /> of{" "}
          <Money value={loan.totalPayable} tone="neutral" /> repaid ·{" "}
          {isPersonal
            ? `${paymentsLabel} · taken ${formatDate(loan.startDate)}`
            : `${loan.paidInstallments} of ${loan.totalInstallments} installments · started ${formatDate(loan.startDate)}`}
        </p>
        {loan.notes ? (
          <p className="mt-1 text-sm text-muted-foreground whitespace-pre-line">
            {loan.notes}
          </p>
        ) : null}
      </Card>

      {isPersonal ? (
        <PersonalPayments loan={loan} payments={installments} />
      ) : (
        <section aria-labelledby="schedule-heading" className="space-y-3">
          <h2 id="schedule-heading" className="text-base font-semibold">
            Installment schedule
          </h2>
          <InstallmentTable rows={installments} today={today} />
        </section>
      )}
    </div>
  );
}
