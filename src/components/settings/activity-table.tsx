import { AlertCircle, Check, History } from "lucide-react";
import type { ActivityDto } from "@/lib/queries/activity";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  ResponsiveTable,
  RowCard,
  type Column,
} from "@/components/shared/responsive-table";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";

/** Newest-first list of what the user did and what failed; a table on desktop, cards on mobile. */
export function ActivityTable({
  rows,
  errorsOnly,
}: {
  rows: ActivityDto[];
  errorsOnly: boolean;
}) {
  const columns: Column<ActivityDto>[] = [
    {
      key: "when",
      header: "When",
      cell: (r) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatDateTime(r.createdAt)}
        </span>
      ),
      className: "w-44",
    },
    {
      key: "activity",
      header: "Activity",
      className: "whitespace-normal",
      cell: (r) => (
        <div className="min-w-0">
          <p className="font-medium">{r.label}</p>
          {r.message ? (
            <p className="text-xs text-muted-foreground lg:hidden">
              {r.message}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "module",
      header: "Module",
      cell: (r) => <Badge variant="secondary">{r.module}</Badge>,
      className: "w-32",
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => <OutcomeBadge status={r.status} />,
      className: "w-28",
    },
    {
      key: "details",
      header: "Details",
      hideBelowLg: true,
      // Table cells default to nowrap; error messages are sentences and must wrap, not scroll.
      className: "min-w-64 whitespace-normal",
      cell: (r) =>
        r.message ? (
          <span className="text-muted-foreground">{r.message}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(r) => r.id}
      empty={
        <EmptyState
          icon={History}
          title={errorsOnly ? "No errors recorded" : "No activity yet"}
          description={
            errorsOnly
              ? "Nothing has failed in the last 90 days. Switch to “All” to see everything you did."
              : "Everything you add, edit, pay or delete shows up here, along with anything that fails."
          }
        />
      }
      renderCard={(r) => (
        <RowCard className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">{r.label}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {formatDateTime(r.createdAt)}
              </p>
            </div>
            <OutcomeBadge status={r.status} />
          </div>
          {r.message ? (
            <p className="text-xs text-muted-foreground">{r.message}</p>
          ) : null}
          <Badge variant="secondary">{r.module}</Badge>
        </RowCard>
      )}
    />
  );
}

function OutcomeBadge({ status }: { status: ActivityDto["status"] }) {
  const ok = status === "ok";
  const Icon = ok ? Check : AlertCircle;
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap",
        ok
          ? "bg-status-paid-bg text-status-paid-fg"
          : "bg-status-overdue-bg text-status-overdue-fg font-semibold",
      )}
    >
      <Icon className="size-3" aria-hidden strokeWidth={2.5} />
      {ok ? "Success" : "Error"}
    </span>
  );
}
