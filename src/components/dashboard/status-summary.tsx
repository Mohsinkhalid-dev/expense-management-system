import type { DashboardData } from "@/lib/queries/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Money } from "@/components/shared/money";
import { cn } from "@/lib/utils";

const ROWS = [
  { key: "paid", label: "Paid", bar: "bg-status-paid-dot", chip: "bg-status-paid-bg text-status-paid-fg" },
  { key: "unpaid", label: "Unpaid", bar: "bg-status-unpaid-dot", chip: "bg-status-unpaid-bg text-status-unpaid-fg" },
  { key: "overdue", label: "Overdue", bar: "bg-status-overdue-dot", chip: "bg-status-overdue-bg text-status-overdue-fg" },
] as const;

/** Paid / unpaid / overdue amounts for all payables due in the selected month. */
export function StatusSummary({ summary }: { summary: DashboardData["statusSummary"] }) {
  const total = summary.total || 1;
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="px-4 py-3 sm:px-5">
        <CardTitle className="text-sm font-semibold">Payment status this month</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 px-4 pb-4 sm:px-5">
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
          {ROWS.map((r) => (
            <div key={r.key} className={cn("h-full", r.bar)} style={{ width: `${(summary[r.key] / total) * 100}%` }} />
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-3">
          {ROWS.map((r) => (
            <li key={r.key} className="min-w-[6.5rem] flex-1">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium", r.chip)}>
                {r.label}
                <span className="font-normal opacity-80">{summary.counts[r.key]}</span>
              </span>
              <Money value={summary[r.key]} className="mt-1 block text-sm font-semibold" tone="neutral" />
            </li>
          ))}
        </ul>
        {summary.total === 0 ? (
          <p className="text-xs text-muted-foreground">No bills, card statements, installments or committee payments fall in this month.</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
