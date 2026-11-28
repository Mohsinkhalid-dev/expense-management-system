import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { PayableItem } from "@/lib/queries/dashboard";
import { dueLabel, formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { BankLogo } from "@/components/shared/bank-logo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

export function PayableList({
  title,
  items,
  today,
  emptyTitle,
  emptyDescription,
  tone = "default",
  limit = 8,
}: {
  title: string;
  items: PayableItem[];
  today: string;
  emptyTitle: string;
  emptyDescription?: string;
  tone?: "default" | "overdue";
  limit?: number;
}) {
  const shown = items.slice(0, limit);
  const more = items.length - shown.length;
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-row items-center justify-between px-4 py-3 sm:px-5">
        <CardTitle className="text-sm font-semibold">
          {title}
          {items.length ? <span className="ml-2 text-xs font-normal text-muted-foreground">{items.length}</span> : null}
        </CardTitle>
        {items.length ? (
          <span className="text-xs text-muted-foreground">
            <Money value={items.reduce((s, i) => s + i.amount, 0)} tone={tone === "overdue" ? "negative" : "neutral"} />
          </span>
        ) : null}
      </CardHeader>
      <CardContent className="px-0 pb-0">
        {shown.length === 0 ? (
          <div className="px-4 pb-4">
            <EmptyState title={emptyTitle} description={emptyDescription} className="py-8" />
          </div>
        ) : (
          <ul className="divide-y border-t">
            {shown.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <Link
                  href={item.href}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/60 sm:px-5"
                >
                  {item.bankCode ? (
                    <BankLogo bankCode={item.bankCode} size={32} />
                  ) : (
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold uppercase",
                        item.derivedStatus === "overdue"
                          ? "bg-status-overdue-bg text-status-overdue-fg"
                          : "bg-muted text-muted-foreground",
                      )}
                      aria-hidden
                    >
                      {formatDate(item.dueDate, "d")}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {item.subtitle} · {formatDate(item.dueDate)} · {dueLabel(item.dueDate, today)}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <Money value={item.amount} className="text-sm font-semibold" tone="neutral" />
                    <StatusBadge status={item.derivedStatus} size="sm" />
                  </span>
                  <ChevronRight className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {more > 0 ? <p className="border-t px-4 py-2 text-xs text-muted-foreground sm:px-5">+{more} more</p> : null}
      </CardContent>
    </Card>
  );
}
