import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, CalendarDays, CreditCard, Percent, Receipt, Store, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { dueLabel, formatDate, todayISO } from "@/lib/dates";
import { formatPercent, round2 } from "@/lib/money";
import { getCard, listCardDocuments, listPayments, listStatements } from "@/lib/queries/credit-cards";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { BankLogo } from "@/components/shared/bank-logo";
import { CardDetailActions } from "@/components/credit-cards/card-detail-actions";
import { CardTabs } from "@/components/credit-cards/card-tabs";
import { InactiveCardBanner } from "@/components/credit-cards/inactive-card-banner";
import { UtilisationBar } from "@/components/credit-cards/utilisation-bar";
import { cardTitle, isCardTab, ordinal, utilisationPercent, UUID_RE } from "@/components/credit-cards/format";

/** Deliberately generic: card digits never appear in the document title. */
export const metadata: Metadata = { title: "Card details" };

export default async function CardDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireUser();
  const [{ id }, { tab: tabParam }] = await Promise.all([params, searchParams]);
  if (!UUID_RE.test(id)) notFound();

  const today = todayISO();
  const card = await getCard(user.id, id, today);
  if (!card) notFound();

  const [statements, payments, documents] = await Promise.all([
    listStatements(user.id, id, today),
    listPayments(user.id, id),
    listCardDocuments(user.id, id),
  ]);

  const tab = isCardTab(tabParam) ? tabParam : "statements";
  const title = cardTitle(card);
  const percent = utilisationPercent(card);
  const percentRounded = Math.round(percent);
  const nextUnpaid = statements
    .filter((s) => s.derivedStatus !== "paid")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const year = today.slice(0, 4);
  const paidThisYear = payments.filter((p) => p.paymentDate.startsWith(year));
  const paidTotal = round2(paidThisYear.reduce((sum, p) => sum + p.totalPaid, 0));
  const feesTotal = round2(paidThisYear.reduce((sum, p) => sum + p.feeAmount, 0));
  const viaAgent = paidThisYear.filter((p) => p.method === "market");
  const agentPaid = round2(viaAgent.reduce((sum, p) => sum + p.amount, 0));
  const utilisationTone = percent >= 90 ? "negative" : percent >= 70 ? "warning" : "info";

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link href="/credit-cards" className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Credit cards
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <BankLogo bankCode={card.bankCode} size={40} />
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
              <p className="mt-0.5 truncate text-sm text-muted-foreground">
                {card.cardholderName} · Billing {ordinal(card.billingDay)} · Due {ordinal(card.dueDay)} · Market fee {formatPercent(card.marketFeePercent)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <CardDetailActions card={card} statements={statements} />
          </div>
        </div>
      </div>

      {!card.isActive ? <InactiveCardBanner cardId={card.id} /> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Outstanding"
          value={<Money value={card.outstandingBalance} tone="neutral" owed />}
          icon={CreditCard}
          tone="warning"
          hint={
            <>
              of <Money value={card.creditLimit} tone="neutral" /> limit
            </>
          }
        />
        <StatCard
          label="Available credit"
          value={<Money value={card.availableCredit} tone="neutral" />}
          icon={Wallet}
          tone="positive"
          hint={
            <span className="flex items-center gap-2">
              <UtilisationBar percent={card.utilisationPct} label={`${percentRounded}% of limit used`} className="flex-1" />
              <span className="shrink-0 tabular-nums">{percentRounded}% used</span>
            </span>
          }
        />
        <StatCard
          label="Utilisation"
          value={`${percentRounded}%`}
          icon={Percent}
          tone={utilisationTone}
          hint={
            <>
              <Money value={card.outstandingBalance} tone="neutral" /> of <Money value={card.creditLimit} tone="neutral" />
            </>
          }
        />
        <StatCard
          label="Next due date"
          value={formatDate(nextUnpaid?.dueDate ?? card.nextDueDate, "d MMM")}
          icon={CalendarClock}
          tone={nextUnpaid?.derivedStatus === "overdue" ? "negative" : "default"}
          hint={
            nextUnpaid ? (
              <>
                {dueLabel(nextUnpaid.dueDate, today)} · <Money value={nextUnpaid.remaining} tone="neutral" /> remaining
              </>
            ) : (
              "No unpaid statement"
            )
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Next billing date"
          value={formatDate(card.nextBillingDate, "d MMM")}
          icon={CalendarDays}
          hint={`Day ${card.billingDay} of each month`}
        />
        <StatCard
          label="Annual fee"
          value={<Money value={card.annualFee} tone="neutral" />}
          hint={card.annualFee > 0 ? "Per year" : "No annual fee"}
        />
        <StatCard label="Market fee" value={formatPercent(card.marketFeePercent)} hint="Charged on market-agent payments" />
        <StatCard
          label="Reward points"
          value={<span className="tabular-nums">{card.pointsRemaining.toLocaleString("en-PK")}</span>}
          hint={
            card.rewardPoints > 0
              ? `${card.pointsUsed.toLocaleString("en-PK")} of ${card.rewardPoints.toLocaleString("en-PK")} used${card.pointsExpiry ? ` · expire ${formatDate(card.pointsExpiry)}` : ""}`
              : "No points recorded"
          }
        />
        <StatCard
          label={`Paid in ${year}`}
          value={<Money value={paidTotal} tone="neutral" />}
          icon={Receipt}
          hint={
            paidThisYear.length ? (
              <>
                {paidThisYear.length} {paidThisYear.length === 1 ? "payment" : "payments"} · fees <Money value={feesTotal} tone="neutral" />
              </>
            ) : (
              "No payments this year"
            )
          }
        />
        <StatCard
          label={`Via market agent in ${year}`}
          value={<Money value={agentPaid} tone="neutral" />}
          icon={Store}
          tone={viaAgent.length ? "warning" : undefined}
          hint={
            viaAgent.length ? (
              <>
                {viaAgent.length} of {paidThisYear.length} {paidThisYear.length === 1 ? "payment" : "payments"} · agent fees{" "}
                <Money value={feesTotal} tone="neutral" />
              </>
            ) : (
              "No agent payments this year"
            )
          }
        />
      </div>

      <CardTabs card={card} statements={statements} payments={payments} documents={documents} today={today} initialTab={tab} />
    </div>
  );
}
