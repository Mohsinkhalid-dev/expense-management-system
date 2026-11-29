import type { Metadata } from "next";
import { CreditCard, Landmark, Percent, Store, Wallet, WalletCards } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { currentPeriod, formatDate, periodLabel } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { getCardsSummary, listCards } from "@/lib/queries/credit-cards";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Money } from "@/components/shared/money";
import { EmptyState } from "@/components/shared/empty-state";
import { AddCardButton } from "@/components/credit-cards/add-card-button";
import { CardGrid } from "@/components/credit-cards/card-grid";
import { ShowInactiveToggle } from "@/components/credit-cards/show-inactive-toggle";

export const metadata: Metadata = { title: "Credit Cards" };

export default async function CreditCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ inactive?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const showInactive = params.inactive === "1";

  const [cards, summary] = await Promise.all([
    listCards(user.id, { includeInactive: showInactive }),
    getCardsSummary(user.id),
  ]);

  const available = Math.max(0, round2(summary.totalLimit - summary.totalOutstanding));
  const utilisation = summary.totalLimit > 0 ? Math.round((summary.totalOutstanding / summary.totalLimit) * 100) : 0;
  const nextDue = cards
    .filter((c) => c.isActive)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];
  const defaultCardholderName = (user.user_metadata?.display_name as string | undefined) || undefined;
  const cardWord = summary.activeCards === 1 ? "card" : "cards";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Credit cards"
        description="Statements, payments and limits."
        actions={
          <>
            <ShowInactiveToggle checked={showInactive} />
            <AddCardButton defaultCardholderName={defaultCardholderName} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          label="Total outstanding"
          value={<Money value={summary.totalOutstanding} tone="neutral" owed />}
          icon={CreditCard}
          tone="warning"
          hint={summary.totalLimit > 0 ? `${utilisation}% of total limit used` : "No active cards"}
        />
        <StatCard
          label="Total limit"
          value={<Money value={summary.totalLimit} tone="neutral" />}
          icon={Landmark}
          tone="info"
          hint={nextDue ? `Next due ${formatDate(nextDue.nextDueDate, "d MMM")} · ${nextDue.bankShortName}` : "No due dates yet"}
        />
        <StatCard
          label="Available credit"
          value={<Money value={available} tone="neutral" />}
          icon={Wallet}
          tone="positive"
          hint={`Across ${summary.activeCards} active ${cardWord}`}
        />
        <StatCard
          label="Active cards"
          value={summary.activeCards}
          icon={WalletCards}
          hint={
            summary.totalAnnualFees > 0 ? (
              <>
                Annual fees <Money value={summary.totalAnnualFees} tone="neutral" /> / year
              </>
            ) : (
              "No annual fees"
            )
          }
        />
        <StatCard
          label={`Paid via agents · ${periodLabel(currentPeriod())}`}
          value={<Money value={summary.agentPaidMonth} tone="neutral" />}
          icon={Store}
          tone="info"
          hint={
            <>
              Card bills settled through market agents · <Money value={summary.agentPaidYear} tone="neutral" /> this year
            </>
          }
        />
        <StatCard
          label={`Agent fees · ${periodLabel(currentPeriod())}`}
          value={<Money value={summary.agentFeesMonth} tone="neutral" />}
          icon={Percent}
          tone="warning"
          hint={
            <>
              Paid via market agents, all cards · <Money value={summary.agentFeesYear} tone="neutral" /> this year
            </>
          }
        />
      </div>

      {cards.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No credit cards yet"
          description="Add a card to track statements, due dates and market-fee payments."
          action={<AddCardButton defaultCardholderName={defaultCardholderName} />}
        />
      ) : (
        <CardGrid cards={cards} defaultCardholderName={defaultCardholderName} />
      )}
    </div>
  );
}
