import { AlertCircle, Check, Clock, Store } from "lucide-react";
import { cn } from "@/lib/utils";

export type BadgeStatus =
  | "paid"
  | "agent_paid"
  | "unpaid"
  | "overdue"
  | "active"
  | "inactive"
  | "closed"
  | "completed"
  | "archived";

const LABEL: Record<BadgeStatus, string> = {
  paid: "Paid",
  agent_paid: "Agent paid",
  unpaid: "Unpaid",
  overdue: "Overdue",
  active: "Active",
  inactive: "Inactive",
  closed: "Closed",
  completed: "Completed",
  archived: "Archived",
};

const STYLE: Record<BadgeStatus, string> = {
  paid: "bg-status-paid-bg text-status-paid-fg",
  agent_paid: "bg-status-paid-bg text-status-paid-fg",
  unpaid: "bg-status-unpaid-bg text-status-unpaid-fg",
  overdue: "bg-status-overdue-bg text-status-overdue-fg font-semibold",
  active: "bg-status-paid-bg text-status-paid-fg",
  inactive: "bg-status-neutral-bg text-status-neutral-fg",
  closed: "bg-status-neutral-bg text-status-neutral-fg",
  completed: "bg-status-paid-bg text-status-paid-fg",
  archived: "bg-status-neutral-bg text-status-neutral-fg",
};

const ICON = { paid: Check, agent_paid: Store, unpaid: Clock, overdue: AlertCircle } as const;

export function StatusBadge({
  status,
  className,
  size = "md",
}: {
  status: BadgeStatus;
  className?: string;
  size?: "sm" | "md";
}) {
  const Icon = (ICON as Partial<Record<BadgeStatus, typeof Check>>)[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full font-medium whitespace-nowrap",
        size === "sm" ? "h-5 px-1.5 text-[11px]" : "h-6 px-2 text-xs",
        STYLE[status],
        className,
      )}
    >
      {Icon ? <Icon className="size-3" aria-hidden strokeWidth={2.5} /> : null}
      {LABEL[status]}
    </span>
  );
}
