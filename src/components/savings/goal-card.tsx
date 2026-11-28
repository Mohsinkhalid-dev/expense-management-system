"use client";

import type { CSSProperties } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  EllipsisVertical,
  History,
  Pencil,
  PiggyBank,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { GoalDto } from "@/lib/queries/savings";
import { daysUntil, formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Money } from "@/components/shared/money";
import { ProgressBar } from "@/components/shared/progress-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { goalColor } from "./goal-colors";

export type GoalAction =
  | "edit"
  | "deposit"
  | "withdraw"
  | "history"
  | "complete"
  | "reactivate"
  | "archive"
  | "restore"
  | "delete";

export function GoalCard({
  goal,
  today,
  busy,
  onAction,
}: {
  goal: GoalDto;
  /** ISO date from the server so "days left" matches Asia/Karachi. */
  today: string;
  /** Dims the tile while a status change or count is in flight. */
  busy?: boolean;
  onAction: (action: GoalAction, goal: GoalDto) => void;
}) {
  const color = goalColor(goal.color);
  const act = (action: GoalAction) => () => onAction(action, goal);
  const isActive = goal.status === "active";
  const isCompleted = goal.status === "completed";
  const isArchived = goal.status === "archived";
  const pct = Math.round(goal.progressPct);
  const deadline = goal.deadline ? deadlineInfo(goal.deadline, today, isActive) : null;

  return (
    <Card
      aria-busy={busy || undefined}
      className={cn("gap-4 px-4 md:px-5 md:py-5", busy && "pointer-events-none opacity-60")}
      style={{ "--goal": color } as CSSProperties}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: "color-mix(in oklab, var(--goal) 15%, transparent)", color: "var(--goal)" }}
          aria-hidden
        >
          <PiggyBank className="size-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-medium">{goal.name}</h3>
            {!isActive ? <StatusBadge status={goal.status} size="sm" /> : null}
          </div>
          <p className={cn("mt-0.5 truncate text-xs text-muted-foreground", deadline?.toneClass)}>
            {deadline ? deadline.label : "No deadline"}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Actions for ${goal.name}`}>
              <EllipsisVertical className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <DropdownMenuItem onSelect={act("edit")}>
              <Pencil className="size-4" aria-hidden />
              Edit
            </DropdownMenuItem>
            {isActive ? (
              <DropdownMenuItem onSelect={act("complete")}>
                <Check className="size-4" aria-hidden />
                Mark completed
              </DropdownMenuItem>
            ) : null}
            {isCompleted ? (
              <DropdownMenuItem onSelect={act("reactivate")}>
                <RotateCcw className="size-4" aria-hidden />
                Reactivate
              </DropdownMenuItem>
            ) : null}
            {isArchived ? (
              <DropdownMenuItem onSelect={act("restore")}>
                <ArchiveRestore className="size-4" aria-hidden />
                Restore
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={act("archive")}>
                <Archive className="size-4" aria-hidden />
                Archive
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={act("delete")}>
              <Trash2 className="size-4" aria-hidden />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div>
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          <Money value={goal.currentAmount} className="text-xl font-semibold tracking-tight" tone="neutral" />
          <span className="text-sm text-muted-foreground">
            of <Money value={goal.targetAmount} tone="neutral" />
          </span>
        </div>
        <ProgressBar value={goal.progressPct} color={color} label={`${goal.name}: ${pct}% saved`} className="mt-2" />
        <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
          {pct}% ·{" "}
          {goal.remaining > 0 ? (
            <>
              <Money value={goal.remaining} tone="neutral" /> to go
            </>
          ) : (
            "Target reached"
          )}
        </p>
      </div>

      <p className="text-xs text-muted-foreground">
        {goal.contributionsCount > 0 ? (
          <>
            Last contribution {formatDate(goal.lastContributionDate)} · {goal.contributionsCount}{" "}
            {goal.contributionsCount === 1 ? "entry" : "entries"}
          </>
        ) : (
          "No contributions yet"
        )}
      </p>

      <div className="flex flex-wrap gap-2">
        {isArchived ? (
          <Button variant="outline" size="sm" onClick={act("restore")}>
            <ArchiveRestore aria-hidden />
            Restore
          </Button>
        ) : (
          <>
            {!isCompleted ? (
              <Button variant="outline" size="sm" onClick={act("deposit")}>
                <ArrowDownToLine aria-hidden />
                Add money
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={act("withdraw")}
              disabled={goal.currentAmount <= 0}
              title={goal.currentAmount <= 0 ? "Nothing saved yet" : undefined}
            >
              <ArrowUpFromLine aria-hidden />
              Withdraw
            </Button>
          </>
        )}
        <Button variant="ghost" size="sm" onClick={act("history")}>
          <History aria-hidden />
          History
        </Button>
      </div>
    </Card>
  );
}

function deadlineInfo(deadline: string, today: string, active: boolean): { label: string; toneClass?: string } {
  const date = formatDate(deadline);
  if (!active) return { label: `Deadline ${date}` };
  const d = daysUntil(deadline, today);
  if (d < 0) return { label: `${date} · ${-d} ${-d === 1 ? "day" : "days"} past deadline`, toneClass: "text-status-overdue-fg" };
  if (d === 0) return { label: `${date} · Due today`, toneClass: "text-warning" };
  return { label: `${date} · ${d} ${d === 1 ? "day" : "days"} left`, toneClass: d <= 30 ? "text-warning" : undefined };
}
