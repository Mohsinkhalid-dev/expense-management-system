"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";
import { fetchReminders } from "@/lib/actions/reminders";
import type { PayableItem } from "@/lib/queries/dashboard";
import { dueLabel, formatDate, todayISO } from "@/lib/dates";
import { loadDismissedToday, saveDismissed } from "@/lib/reminders/dismissal";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";

function keyOf(item: PayableItem) {
  return `${item.kind}-${item.id}`;
}

export function RemindersBell({
  overdue,
  dueSoon,
  className,
}: {
  overdue: number;
  dueSoon: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{
    overdue: PayableItem[];
    dueSoon: PayableItem[];
    days: number;
  } | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const today = todayISO();

  function onOpenChange(next: boolean) {
    setOpen(next);
    // Refetch on every open: the bell lives in the persistent layout, so a cached list would keep
    // showing an item that was paid on another page (found in production QA, 2026-11-29).
    if (next) {
      startTransition(async () => {
        const result = await fetchReminders();
        if (result.ok) {
          setData(result.data);
          setDismissed(loadDismissedToday(today));
        }
      });
    }
  }

  function dismiss(keys: string[]) {
    setDismissed((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => next.add(k));
      saveDismissed(today, next);
      return next;
    });
  }

  // Before the popover has ever been opened we only have the server-computed counts (props);
  // once `data` loads, the badge switches to the live, dismiss-aware count so "Clear all" is
  // reflected immediately without a page reload.
  const visibleOverdue = data
    ? data.overdue.filter((i) => !dismissed.has(keyOf(i)))
    : [];
  const visibleDueSoon = data
    ? data.dueSoon.filter((i) => !dismissed.has(keyOf(i)))
    : [];
  const count = data
    ? visibleOverdue.length + visibleDueSoon.length
    : overdue + dueSoon;
  const hasOverdue = data ? visibleOverdue.length > 0 : overdue > 0;
  const totalFetched = data ? data.overdue.length + data.dueSoon.length : 0;
  const allDismissed = data !== null && totalFetched > 0 && count === 0;

  const Row = ({ item }: { item: PayableItem }) => (
    <li className="flex items-stretch">
      <Link
        href={item.href}
        onClick={() => setOpen(false)}
        className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 hover:bg-accent/60"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {item.title}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {formatDate(item.dueDate)} · {dueLabel(item.dueDate, today)}
          </span>
        </span>
        <Money
          value={item.amount}
          className="text-sm font-semibold"
          tone="neutral"
        />
        <StatusBadge status={item.derivedStatus} size="sm" />
      </Link>
      <button
        type="button"
        onClick={() => dismiss([keyOf(item)])}
        aria-label={`Dismiss reminder: ${item.title}`}
        className="flex w-9 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
      >
        <X className="size-4" aria-hidden />
      </button>
    </li>
  );

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative size-9", className)}
          aria-label={`Reminders: ${count} items`}
        >
          <Bell className="size-5" strokeWidth={1.75} />
          {count > 0 ? (
            <span
              className={cn(
                "absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white",
                hasOverdue ? "bg-status-overdue-dot" : "bg-status-unpaid-dot",
              )}
            >
              {count > 99 ? "99+" : count}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(22rem,calc(100vw-2rem))] p-0"
      >
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-sm font-semibold">Reminders</span>
          {count > 0 ? (
            <button
              type="button"
              onClick={() =>
                dismiss([...visibleOverdue, ...visibleDueSoon].map(keyOf))
              }
              className="rounded px-1.5 py-1 text-xs font-medium text-link hover:underline"
            >
              Clear all
            </button>
          ) : null}
        </div>
        {pending || !data ? (
          <div className="space-y-2 p-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : count === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            {allDismissed
              ? "Dismissed for today. They'll be back if still unpaid tomorrow."
              : `Nothing overdue or due in the next ${data.days} days.`}
          </p>
        ) : (
          <div className="max-h-[60vh] overflow-y-auto">
            {visibleOverdue.length ? (
              <>
                <p className="px-3 pt-2 text-[11px] font-semibold text-status-overdue-fg uppercase">
                  Overdue
                </p>
                <ul className="divide-y">
                  {visibleOverdue.map((i) => (
                    <Row key={keyOf(i)} item={i} />
                  ))}
                </ul>
              </>
            ) : null}
            {visibleDueSoon.length ? (
              <>
                <p className="px-3 pt-2 text-[11px] font-semibold text-status-unpaid-fg uppercase">
                  Due within {data.days} days
                </p>
                <ul className="divide-y">
                  {visibleDueSoon.map((i) => (
                    <Row key={keyOf(i)} item={i} />
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
