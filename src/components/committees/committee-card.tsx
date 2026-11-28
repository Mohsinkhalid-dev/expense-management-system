"use client";

import { AlertCircle, CircleCheck, HandCoins, ListChecks, MoreHorizontal, Pencil, RotateCcw, Trash2, Users } from "lucide-react";
import type { CommitteeDto } from "@/lib/queries/committees";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProgressBar } from "@/components/shared/progress-bar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { pluralize } from "./format";

export function CommitteeCard({
  committee: c,
  today,
  busy = false,
  onEdit,
  onDelete,
  onToggleStatus,
  onOpenPayments,
}: {
  committee: CommitteeDto;
  today: string;
  /** Dims the card while an action for it is in flight. */
  busy?: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onToggleStatus: () => void;
  onOpenPayments: () => void;
}) {
  const openEnded = c.totalMonths === null;
  const payoutThisMonth = c.payoutDate ? c.payoutDate.slice(0, 7) === today.slice(0, 7) : false;

  const payoutChip = c.payoutDate ? (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap",
        payoutThisMonth ? "bg-status-paid-bg text-status-paid-fg" : "bg-muted text-muted-foreground",
      )}
    >
      <HandCoins className="size-3.5" aria-hidden />
      Payout {formatDate(c.payoutDate, "MMM yyyy")}
    </span>
  ) : null;

  return (
    <Card className={cn("gap-0 px-4 py-4 md:px-5 md:py-5", busy && "pointer-events-none opacity-60")} aria-busy={busy}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground" aria-hidden>
          <Users className="size-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 truncate text-sm font-medium">{c.name}</h2>
            <StatusBadge status={c.status} size="sm" />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            <Money value={c.monthlyContribution} tone="neutral" /> / month · {openEnded ? "Open-ended" : pluralize(c.totalMonths ?? 0, "month")}
            {c.membersCount ? ` · ${pluralize(c.membersCount, "member")}` : null}
          </p>
          {payoutChip ? <div className="mt-2 sm:hidden">{payoutChip}</div> : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="hidden sm:inline-flex">{payoutChip}</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${c.name}`}>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil className="size-4" aria-hidden />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onToggleStatus}>
                {c.status === "active" ? (
                  <>
                    <CircleCheck className="size-4" aria-hidden />
                    Mark completed
                  </>
                ) : (
                  <>
                    <RotateCcw className="size-4" aria-hidden />
                    Reopen
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                <Trash2 className="size-4" aria-hidden />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat
          label="Total paid"
          value={<Money value={c.totalPaid} tone="neutral" />}
          sub={openEnded ? `${pluralize(c.monthsPaid, "month")} paid` : `${c.monthsPaid} of ${c.totalMonths} months`}
        />
        <Stat
          label="Committed"
          value={c.totalCommitment === null ? "—" : <Money value={c.totalCommitment} tone="neutral" />}
          sub={openEnded ? "Open-ended" : undefined}
        />
        <Stat
          label="Remaining"
          value={c.remaining === null ? "—" : <Money value={c.remaining} tone="neutral" />}
          sub={openEnded ? "Set total months to track progress" : `${pluralize(c.monthsRemaining ?? 0, "month")} left`}
        />
        <Stat
          label="Next due"
          value={c.nextPayment ? formatDate(c.nextPayment.dueDate, "d MMM") : "—"}
          sub={
            c.nextPayment ? (
              <StatusBadge status={c.nextPayment.derivedStatus} size="sm" />
            ) : c.status === "completed" ? (
              "Completed"
            ) : (
              "All months paid"
            )
          }
        />
      </dl>

      {!openEnded && c.progressPct !== null ? (
        <div className="mt-4 flex items-center gap-3">
          <ProgressBar value={c.progressPct} color="var(--status-paid-dot)" label={`${c.name}: ${Math.round(c.progressPct)}% paid`} className="flex-1" />
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{Math.round(c.progressPct)}% paid</span>
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {c.overdueCount > 0 ? (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-status-overdue-fg">
            <AlertCircle className="size-3.5" aria-hidden />
            {pluralize(c.overdueCount, "month")} overdue
          </p>
        ) : (
          <span />
        )}
        <Button variant="outline" onClick={onOpenPayments} className="w-full sm:w-auto">
          <ListChecks className="size-4" aria-hidden />
          Payments
        </Button>
      </div>
    </Card>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-base font-semibold tabular-nums">{value}</dd>
      {sub ? <dd className="mt-0.5 text-xs text-muted-foreground">{sub}</dd> : null}
    </div>
  );
}
