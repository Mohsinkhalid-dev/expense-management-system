"use client";

import { useId, useState, useTransition } from "react";

type AlertState = {
  enabled: boolean;
  daysBefore: number;
  remindWhenOverdue: boolean;
};
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, CalendarCheck } from "lucide-react";
import { toast } from "sonner";
import { savePaymentAlert } from "@/lib/actions/payment-alerts";
import type { DuePayableDto } from "@/lib/queries/payment-alerts";
import {
  ALERT_KIND_LABEL,
  daysBeforeLabel,
  MAX_DAYS_BEFORE,
  type AlertKind,
} from "@/lib/payment-alerts";
import { dueLabel, formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  ResponsiveTable,
  RowCard,
  type Column,
} from "@/components/shared/responsive-table";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { SearchableSelect } from "@/components/shared/searchable-select";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";

const DAY_OPTIONS = Array.from({ length: MAX_DAYS_BEFORE + 1 }, (_, d) => ({
  value: String(d),
  label: daysBeforeLabel(d),
}));

/**
 * Every unpaid payable due within 30 days (or overdue) with an inline email-alert control.
 * Changes save immediately; the row re-renders from the server after each save.
 */
export function PaymentAlertsList({
  rows,
  defaultDaysBefore,
  emailConfigured,
  today,
  filter,
}: {
  rows: DuePayableDto[];
  defaultDaysBefore: number;
  emailConfigured: boolean;
  today: string;
  filter: "all" | "overdue" | "week";
}) {
  const columns: Column<DuePayableDto>[] = [
    {
      key: "due",
      header: "Due",
      className: "w-32 whitespace-normal",
      cell: (r) => (
        <div>
          <p className="tabular-nums">{formatDate(r.dueDate)}</p>
          <p
            className={cn(
              "text-xs",
              r.daysLeft < 0
                ? "text-status-overdue-fg"
                : "text-muted-foreground",
            )}
          >
            {dueLabel(r.dueDate, today)}
          </p>
        </div>
      ),
    },
    {
      key: "payment",
      header: "Payment",
      className: "min-w-44 whitespace-normal",
      cell: (r) => (
        <div className="min-w-0">
          <Link href={r.href} className="font-medium hover:underline">
            {r.title}
          </Link>
          <p className="text-xs text-muted-foreground">{r.subtitle}</p>
        </div>
      ),
    },
    {
      key: "kind",
      header: "Type",
      className: "w-36",
      hideBelowLg: true,
      cell: (r) => (
        <Badge variant="secondary">{ALERT_KIND_LABEL[r.kind]}</Badge>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      className: "w-32",
      cell: (r) => <Money value={r.amount} tone="neutral" />,
    },
    {
      key: "status",
      header: "Status",
      className: "w-28",
      cell: (r) => <StatusBadge status={r.derivedStatus} />,
    },
    {
      key: "alert",
      header: "Email alert",
      className: "w-72 whitespace-normal",
      cell: (r) => (
        <AlertControl
          row={r}
          defaultDaysBefore={defaultDaysBefore}
          emailConfigured={emailConfigured}
        />
      ),
    },
  ];

  const emptyCopy = {
    all: [
      "Nothing due in the next 30 days",
      "Unpaid bills, card statements, loan installments and committee payments show up here as their due dates approach.",
    ],
    overdue: [
      "Nothing overdue",
      "Every payment with a past due date is paid. Switch to “All” to see what is coming up.",
    ],
    week: [
      "Nothing due this week",
      "No unpaid payment is due in the next 7 days.",
    ],
  }[filter];

  return (
    <ResponsiveTable
      rows={rows}
      columns={columns}
      rowKey={(r) => `${r.kind}:${r.id}`}
      empty={
        <EmptyState
          icon={CalendarCheck}
          title={emptyCopy[0]}
          description={emptyCopy[1]}
        />
      }
      renderCard={(r) => (
        <RowCard className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                href={r.href}
                className="text-sm font-medium hover:underline"
              >
                {r.title}
              </Link>
              <p className="text-xs text-muted-foreground">{r.subtitle}</p>
              <p
                className={cn(
                  "mt-1 text-xs tabular-nums",
                  r.daysLeft < 0
                    ? "text-status-overdue-fg"
                    : "text-muted-foreground",
                )}
              >
                Due {formatDate(r.dueDate)} · {dueLabel(r.dueDate, today)}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Money
                value={r.amount}
                tone="neutral"
                className="text-sm font-semibold"
              />
              <StatusBadge status={r.derivedStatus} size="sm" />
            </div>
          </div>
          <AlertControl
            row={r}
            defaultDaysBefore={defaultDaysBefore}
            emailConfigured={emailConfigured}
          />
        </RowCard>
      )}
    />
  );
}

function AlertControl({
  row,
  defaultDaysBefore,
  emailConfigured,
}: {
  row: DuePayableDto;
  defaultDaysBefore: number;
  emailConfigured: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const saved = row.alert;
  // The server value is the source of truth (this control is rendered twice per row: table and
  // mobile card). A local override exists only while a save is in flight, then the refreshed row
  // takes over, so neither copy can ever go stale.
  const [override, setOverride] = useState<AlertState | null>(null);
  const state: AlertState = override ?? {
    enabled: saved?.enabled ?? false,
    daysBefore:
      saved?.daysBefore ??
      Math.min(MAX_DAYS_BEFORE, Math.max(0, defaultDaysBefore)),
    remindWhenOverdue: saved?.remindWhenOverdue ?? true,
  };
  const ids = useId();

  function save(next: AlertState) {
    setOverride(next);
    startTransition(async () => {
      const result = await savePaymentAlert({
        kind: row.kind as AlertKind,
        sourceId: row.id,
        ...next,
      });
      if (!result.ok) {
        toast.error(result.error);
        setOverride(null);
        return;
      }
      toast.success(next.enabled ? "Email alert on" : "Email alert off");
      router.refresh();
      setOverride(null);
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 md:justify-start">
        <div className="inline-flex items-center gap-2 text-sm">
          <Switch
            id={`${ids}-switch`}
            checked={state.enabled}
            onCheckedChange={(enabled) => save({ ...state, enabled })}
            disabled={pending}
            aria-label={`Email alert for ${row.title}`}
          />
          <label htmlFor={`${ids}-switch`} className="md:sr-only">
            Email alert
          </label>
        </div>
        {state.enabled ? (
          <span className="inline-flex items-center gap-1 text-xs text-status-paid-fg">
            <BellRing className="size-3.5" aria-hidden />
            {saved?.lastSentOn
              ? `Last sent ${formatDate(saved.lastSentOn)}`
              : "On"}
          </span>
        ) : null}
      </div>
      {state.enabled ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,11rem)_auto] sm:items-center">
          <SearchableSelect
            value={String(state.daysBefore)}
            onValueChange={(v) => save({ ...state, daysBefore: Number(v) })}
            options={DAY_OPTIONS}
            searchable={false}
            aria-label={`When to email about ${row.title}`}
            disabled={pending}
          />
          <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <Checkbox
              id={`${ids}-overdue`}
              checked={state.remindWhenOverdue}
              onCheckedChange={(c) =>
                save({ ...state, remindWhenOverdue: c === true })
              }
              disabled={pending}
            />
            <label htmlFor={`${ids}-overdue`}>Daily while overdue</label>
          </div>
        </div>
      ) : null}
      {state.enabled && !emailConfigured ? (
        <p className="text-xs text-status-unpaid-fg">
          Saved, but email is not configured on the server yet (RESEND_API_KEY).
        </p>
      ) : null}
    </div>
  );
}
