"use client";

import { useState } from "react";
import { CircleCheck, Undo2 } from "lucide-react";
import type { CommitteeDto, CommitteePaymentDto } from "@/lib/queries/committees";
import { dueLabel, formatDate } from "@/lib/dates";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { ResponsiveTable, RowCard, type Column } from "@/components/shared/responsive-table";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { PayCommitteeForm, UnpayCommitteeConfirm } from "./pay-committee-form";
import { monthLabel, ordinal, paymentPeriod, pluralize } from "./format";

type View = { kind: "list" } | { kind: "pay"; paymentId: string } | { kind: "unpay"; paymentId: string };
const LIST: View = { kind: "list" };

/**
 * Monthly rows of one committee. "Mark paid" and "Mark as unpaid" swap the dialog body instead of
 * stacking a second dialog, so the flow works the same in the desktop modal and the mobile sheet.
 */
export function CommitteePaymentsDialog({
  open,
  onOpenChange,
  committee,
  payments,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  committee: CommitteeDto | null;
  payments: CommitteePaymentDto[];
  today: string;
}) {
  const [view, setView] = useState<View>(LIST);
  const selected = view.kind === "list" ? null : (payments.find((p) => p.id === view.paymentId) ?? null);
  // If the selected row disappeared (e.g. months were removed by an edit), fall back to the list.
  const mode = view.kind !== "list" && selected && committee ? view.kind : "list";

  function handleOpenChange(next: boolean) {
    if (!next) setView(LIST);
    onOpenChange(next);
  }

  const paidCount = payments.filter((p) => p.status === "paid").length;
  const overdueCount = payments.filter((p) => p.derivedStatus === "overdue").length;

  const columns: Column<CommitteePaymentDto>[] = [
    { key: "month", header: "Month", cell: (p) => <span className="font-medium whitespace-nowrap">{monthLabel(paymentPeriod(p))}</span> },
    { key: "due", header: "Due date", cell: (p) => <span className="whitespace-nowrap">{formatDate(p.dueDate)}</span> },
    { key: "amount", header: "Amount", align: "right", cell: (p) => <Money value={p.amount} tone="neutral" className="font-medium" /> },
    { key: "status", header: "Status", cell: (p) => <StatusBadge status={p.derivedStatus} /> },
    {
      key: "paidOn",
      header: "Paid on",
      cell: (p) => <span className="whitespace-nowrap text-muted-foreground">{p.paidOn ? formatDate(p.paidOn) : "—"}</span>,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      className: "w-40",
      cell: (p) => <RowAction payment={p} size="sm" onPay={() => setView({ kind: "pay", paymentId: p.id })} onUnpay={() => setView({ kind: "unpay", paymentId: p.id })} />,
    },
  ];

  const title =
    mode === "pay" && selected
      ? `Pay ${monthLabel(paymentPeriod(selected))} contribution`
      : mode === "unpay" && selected
        ? `Mark ${monthLabel(paymentPeriod(selected))} as unpaid?`
        : committee
          ? `${committee.name} · payments`
          : "Payments";

  const description =
    mode === "list" && committee ? (
      <>
        <Money value={committee.monthlyContribution} tone="neutral" /> due on the {ordinal(committee.dueDay)} of every month.
      </>
    ) : undefined;

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      description={description}
      className={mode === "list" ? "sm:max-w-2xl" : "sm:max-w-md"}
      footer={
        mode === "list" ? (
          <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => handleOpenChange(false)}>
            Close
          </Button>
        ) : undefined
      }
    >
      {mode === "pay" && committee && selected ? (
        <PayCommitteeForm committee={committee} payment={selected} today={today} onBack={() => setView(LIST)} onDone={() => setView(LIST)} />
      ) : mode === "unpay" && committee && selected ? (
        <UnpayCommitteeConfirm committee={committee} payment={selected} onBack={() => setView(LIST)} onDone={() => setView(LIST)} />
      ) : (
        <div className="space-y-3">
          {payments.length > 0 ? (
            <p className="text-xs text-muted-foreground">
              {committee?.totalMonths ? `${paidCount} of ${committee.totalMonths} months paid` : `${pluralize(paidCount, "month")} paid`}
              {overdueCount > 0 ? (
                <>
                  {" · "}
                  <span className="font-semibold text-status-overdue-fg">{overdueCount} overdue</span>
                </>
              ) : null}
            </p>
          ) : null}
          <ResponsiveTable
            rows={payments}
            columns={columns}
            rowKey={(p) => p.id}
            empty={<EmptyState title="No monthly rows yet" description="Rows are created from the start month onward." className="py-8" />}
            renderCard={(p) => (
              <RowCard>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{monthLabel(paymentPeriod(p))}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {p.status === "paid" && p.paidOn ? `Paid ${formatDate(p.paidOn)}` : `Due ${formatDate(p.dueDate)} · ${dueLabel(p.dueDate, today)}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Money value={p.amount} tone="neutral" className="text-sm font-semibold" />
                    <StatusBadge status={p.derivedStatus} size="sm" />
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <RowAction payment={p} className="flex-1" onPay={() => setView({ kind: "pay", paymentId: p.id })} onUnpay={() => setView({ kind: "unpay", paymentId: p.id })} />
                </div>
              </RowCard>
            )}
          />
        </div>
      )}
    </ResponsiveDialog>
  );
}

function RowAction({
  payment,
  size = "default",
  className,
  onPay,
  onUnpay,
}: {
  payment: CommitteePaymentDto;
  size?: "default" | "sm";
  className?: string;
  onPay: () => void;
  onUnpay: () => void;
}) {
  const period = monthLabel(paymentPeriod(payment));
  if (payment.status === "paid") {
    return (
      <Button type="button" variant="ghost" size={size} className={className} onClick={onUnpay} aria-label={`Mark ${period} as unpaid`}>
        <Undo2 className="size-3.5" aria-hidden />
        Mark as unpaid
      </Button>
    );
  }
  return (
    <Button type="button" variant="outline" size={size} className={className} onClick={onPay} aria-label={`Mark ${period} paid`}>
      <CircleCheck className="size-3.5" aria-hidden />
      Mark paid
    </Button>
  );
}
