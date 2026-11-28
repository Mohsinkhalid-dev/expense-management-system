import { Landmark, Tag, User, type LucideIcon } from "lucide-react";
import type { LoanType } from "@/lib/db/schema";
import { LOAN_TYPE_LABEL } from "@/lib/validations/loans";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const ICON: Record<LoanType, LucideIcon> = { bank: Landmark, personal: User, other: Tag };

export function LoanTypeBadge({ type, className }: { type: LoanType; className?: string }) {
  return (
    <Badge variant="secondary" className={cn("font-medium", className)}>
      {LOAN_TYPE_LABEL[type]}
    </Badge>
  );
}

/** 40px muted tile with the loan-type icon (DESIGN §5.9). */
export function LoanTypeIcon({ type, className }: { type: LoanType; className?: string }) {
  const Icon = ICON[type];
  return (
    <span
      className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground", className)}
      aria-hidden
    >
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  );
}
