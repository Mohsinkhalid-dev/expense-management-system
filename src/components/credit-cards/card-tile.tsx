"use client";

import Link from "next/link";
import { CalendarClock } from "lucide-react";
import type { CardDto } from "@/lib/queries/credit-cards";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { BankLogo } from "@/components/shared/bank-logo";
import { CardNetworkIcon } from "@/components/shared/card-network-icon";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { CardActionsMenu } from "./card-actions-menu";
import { UtilisationBar } from "./utilisation-bar";
import { cardTitle, statementBadge, utilisationPercent } from "./format";

/**
 * One card in the grid. The bank name is a stretched link covering the whole tile; the ⋯ menu
 * sits above it so a button is never nested inside the anchor.
 */
export function CardTile({ card, onEdit }: { card: CardDto; onEdit: () => void }) {
  const percent = utilisationPercent(card);
  const latest = card.latestStatement;
  const title = cardTitle(card);

  return (
    <Card
      className={cn(
        "group relative gap-0 px-4 py-4 transition-[box-shadow,opacity] hover:shadow-sm hover:ring-foreground/20 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a:focus-visible]:ring-offset-2 has-[a:focus-visible]:ring-offset-background md:px-5 md:py-5",
        !card.isActive && "opacity-60",
      )}
    >
      <div className="flex items-start gap-3">
        <BankLogo bankCode={card.bankCode} size={40} />
        <div className="min-w-0 flex-1">
          <Link
            href={`/credit-cards/${card.id}`}
            aria-label={`Open ${title}`}
            className="block truncate text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:ring-0"
          >
            {card.bankName}
          </Link>
          <p className="flex items-center gap-2 text-sm tabular-nums text-muted-foreground">
            <CardNetworkIcon network={card.cardNetwork} className="h-4" />
            <span>•••• {card.lastFour}</span>
            {card.expiryMonth && card.expiryYear ? (
              <span className="text-xs">
                Exp {String(card.expiryMonth).padStart(2, "0")}/{String(card.expiryYear).slice(-2)}
              </span>
            ) : null}
          </p>
          <p className="truncate text-xs text-muted-foreground">{card.cardholderName}</p>
        </div>
        <CardActionsMenu card={card} onEdit={onEdit} className="relative z-10 -mt-1 -mr-2" />
      </div>

      <div className="mt-4">
        <p className="text-xs text-muted-foreground">Outstanding</p>
        <Money value={card.outstandingBalance} tone="neutral" owed className="block text-xl font-semibold tracking-tight" />
      </div>

      <div className="mt-3 space-y-1.5">
        <UtilisationBar percent={card.utilisationPct} label={`${title}: ${Math.round(percent)}% of limit used`} />
        <p className="flex items-baseline justify-between gap-2 text-xs tabular-nums text-muted-foreground">
          <span className="truncate">
            {Math.round(percent)}% used · <Money value={card.availableCredit} tone="neutral" /> available
          </span>
          <span className="shrink-0">
            Limit <Money value={card.creditLimit} tone="neutral" />
          </span>
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <CalendarClock className="size-3.5" aria-hidden />
          Due {formatDate(card.nextDueDate, "d MMM")}
        </span>
        {!card.isActive ? (
          <StatusBadge status="inactive" />
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Bill</span>
            {/* With a statement the badge follows it; without one, anything still owed counts as unpaid. */}
            <StatusBadge status={latest ? statementBadge(latest) : card.outstandingBalance > 0 ? "unpaid" : "paid"} />
          </span>
        )}
      </div>
    </Card>
  );
}
