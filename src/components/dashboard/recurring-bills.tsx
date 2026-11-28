import Link from "next/link";
import type { BillDto } from "@/lib/queries/bills";
import type { Period } from "@/lib/dates";
import { formatDate } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

export function RecurringBills({ bills, total, period }: { bills: BillDto[]; total: number; period: Period }) {
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-row items-center justify-between px-4 py-3 sm:px-5">
        <CardTitle className="text-sm font-semibold">Rent & recurring bills</CardTitle>
        <Link href={`/bills?month=${period.month}&year=${period.year}`} className="touch-link text-xs font-medium text-link hover:underline">
          Manage
        </Link>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        {bills.length === 0 ? (
          <div className="px-4 pb-4">
            <EmptyState title="No bills for this month" description="Add rent, internet and mobile bills or copy last month's." className="py-8" />
          </div>
        ) : (
          <>
            <ul className="divide-y border-t">
              {bills.map((b) => (
                <li key={b.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: b.categoryColor ?? undefined }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{b.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {b.categoryName} · due {formatDate(b.dueDate)}
                    </span>
                  </span>
                  <Money value={b.amount} className="text-sm font-semibold" tone="neutral" />
                  <StatusBadge status={b.derivedStatus} size="sm" />
                </li>
              ))}
            </ul>
            <p className="flex items-center justify-between border-t px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
              <span>Total this month</span>
              <Money value={total} className="font-semibold text-foreground" tone="neutral" />
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
