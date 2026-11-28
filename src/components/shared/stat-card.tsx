import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: "default" | "positive" | "negative" | "warning" | "info";
  className?: string;
}) {
  const iconTone = {
    default: "bg-muted text-muted-foreground",
    positive: "bg-status-paid-bg text-status-paid-fg",
    negative: "bg-status-overdue-bg text-status-overdue-fg",
    warning: "bg-status-unpaid-bg text-status-unpaid-fg",
    info: "bg-brand/10 text-brand",
  }[tone];

  return (
    <Card className={cn("gap-2 px-4 py-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium leading-snug text-muted-foreground">{label}</p>
        {Icon ? (
          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", iconTone)}>
            <Icon className="size-4" aria-hidden />
          </span>
        ) : null}
      </div>
      <div className="truncate text-xl font-semibold tabular-nums tracking-tight md:text-2xl">{value}</div>
      {hint ? <div className="text-xs text-muted-foreground">{hint}</div> : null}
    </Card>
  );
}
