import { CreditCard } from "lucide-react";
import { CARD_NETWORK_LABEL, type CardNetwork } from "@/lib/card-network";
import { cn } from "@/lib/utils";

/** Visa / Mastercard marks drawn inline (no external assets); anything else gets a generic card. */
export function CardNetworkIcon({ network, className }: { network: CardNetwork | null | undefined; className?: string }) {
  const label = network ? CARD_NETWORK_LABEL[network] : "Card";
  if (network === "visa") {
    return (
      <svg viewBox="0 0 48 32" className={cn("h-5 w-auto", className)} role="img" aria-label={label}>
        <rect width="48" height="32" rx="4" fill="#1A1F71" />
        <text x="24" y="21" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize="14" fontWeight="700" fontStyle="italic" fill="#FFFFFF">
          VISA
        </text>
      </svg>
    );
  }
  if (network === "mastercard") {
    return (
      <svg viewBox="0 0 48 32" className={cn("h-5 w-auto", className)} role="img" aria-label={label}>
        <rect width="48" height="32" rx="4" fill="#000000" />
        <circle cx="19" cy="16" r="9" fill="#EB001B" />
        <circle cx="29" cy="16" r="9" fill="#F79E1B" fillOpacity="0.9" />
      </svg>
    );
  }
  return <CreditCard className={cn("size-5 text-muted-foreground", className)} aria-label={label} />;
}
