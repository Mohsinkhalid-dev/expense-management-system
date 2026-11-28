"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { EllipsisVertical, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { unpayInstallment } from "@/lib/actions/loans";
import type { InstallmentDto } from "@/lib/queries/loans";
import { dueLabel, formatDate } from "@/lib/dates";
import type { DerivedStatus } from "@/lib/status";
import { cn } from "@/lib/utils";
import { ResponsiveTable, RowCard, type Column } from "@/components/shared/responsive-table";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PayInstallmentDialog } from "./pay-installment-dialog";
import { installmentNo } from "./loan-helpers";

type Filter = "all" | DerivedStatus;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unpaid", label: "Unpaid" },
  { key: "overdue", label: "Overdue" },
  { key: "paid", label: "Paid" },
];

export function InstallmentTable({ rows, today }: { rows: InstallmentDto[]; today: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [paying, setPaying] = useState<InstallmentDto | null>(null);
  const [unpaying, setUnpaying] = useState<InstallmentDto | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, startTransition] = useTransition();
  // Row stays dimmed from the un-pay confirm until the server re-renders with fresh data.
  const isBusy = (r: InstallmentDto) => refreshing && busyId === r.id;

  const counts = rows.reduce<Record<Filter, number>>(
    (acc, r) => {
      acc[r.derivedStatus] += 1;
      acc.all += 1;
      return acc;
    },
    { all: 0, paid: 0, unpaid: 0, overdue: 0 },
  );
  const visible = filter === "all" ? rows : rows.filter((r) => r.derivedStatus === filter);
  const unpaidLeft = rows.filter((r) => r.status === "unpaid").length;

  async function handleUnpay() {
    if (!unpaying) return;
    const target = unpaying;
    const result = await unpayInstallment(target.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(`Installment #${target.installmentNo} marked as unpaid`);
    setBusyId(target.id);
    startTransition(() => router.refresh());
  }

  function handlePaid(inst: InstallmentDto) {
    if (unpaidLeft === 1 && inst.status === "unpaid") toast.success("Loan closed — all installments paid");
  }

  const dim = (r: InstallmentDto, node: ReactNode) =>
    isBusy(r) ? <span className="pointer-events-none opacity-60">{node}</span> : node;

  const baseColumns: Column<InstallmentDto>[] = [
    {
      key: "no",
      header: "#",
      className: "w-12",
      cell: (r) => <span className="tabular-nums text-muted-foreground">{installmentNo(r.installmentNo)}</span>,
    },
    {
      key: "due",
      header: "Due date",
      cell: (r) => (
        <span className="flex flex-col">
          <span className="whitespace-nowrap tabular-nums">{formatDate(r.dueDate)}</span>
          {r.status === "unpaid" ? <DueHint row={r} today={today} /> : null}
        </span>
      ),
    },
    { key: "amount", header: "Amount", align: "right", cell: (r) => <Money value={r.amount} tone="neutral" className="font-medium" /> },
    { key: "status", header: "Status", cell: (r) => <StatusBadge status={r.derivedStatus} /> },
    {
      key: "paidOn",
      header: "Paid on",
      cell: (r) => <span className="whitespace-nowrap text-muted-foreground tabular-nums">{r.paidOn ? formatDate(r.paidOn) : "—"}</span>,
    },
    {
      key: "paidAmount",
      header: "Paid amount",
      align: "right",
      cell: (r) => (r.paidAmount !== null ? <Money value={r.paidAmount} tone="neutral" className="text-muted-foreground" /> : <span className="text-muted-foreground">—</span>),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      className: "w-28",
      cell: (r) => <RowActions row={r} onPay={() => setPaying(r)} onUnpay={() => setUnpaying(r)} />,
    },
  ];
  const columns = baseColumns.map((c) => ({ ...c, cell: (r: InstallmentDto) => dim(r, c.cell(r)) }));

  return (
    <div className="space-y-3">
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Filter installments by status">
        <div className="flex w-max gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors",
                filter === f.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
              <span className={cn("tabular-nums", filter === f.key ? "opacity-80" : "")}>{counts[f.key]}</span>
            </button>
          ))}
        </div>
      </div>

      <ResponsiveTable
        rows={visible}
        columns={columns}
        rowKey={(r) => r.id}
        empty={
          <EmptyState
            title={filter === "all" ? "No installments" : `No ${filter} installments`}
            description={filter === "all" ? "This loan has no schedule yet." : "Try another status filter."}
          />
        }
        renderCard={(r) => (
          <RowCard className={cn(isBusy(r) && "pointer-events-none opacity-60")}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium tabular-nums">
                  #{installmentNo(r.installmentNo)} · Due {formatDate(r.dueDate)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {r.status === "paid" ? (
                    <>
                      Paid {formatDate(r.paidOn)} · <Money value={r.paidAmount} tone="neutral" />
                    </>
                  ) : (
                    <DueHint row={r} today={today} />
                  )}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Money value={r.amount} tone="neutral" className="text-sm font-semibold" />
                <StatusBadge status={r.derivedStatus} size="sm" />
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <RowActions row={r} onPay={() => setPaying(r)} onUnpay={() => setUnpaying(r)} mobile />
            </div>
          </RowCard>
        )}
      />

      <PayInstallmentDialog installment={paying} open={Boolean(paying)} onOpenChange={(o) => !o && setPaying(null)} onPaid={handlePaid} />

      <ConfirmDialog
        open={Boolean(unpaying)}
        onOpenChange={(o) => !o && setUnpaying(null)}
        title={unpaying ? `Mark installment #${unpaying.installmentNo} as unpaid?` : "Mark as unpaid?"}
        description="Its expense transaction will be removed and the paid amount added back to the remaining balance."
        confirmLabel="Mark as unpaid"
        destructive={false}
        onConfirm={handleUnpay}
      />
    </div>
  );
}

function DueHint({ row, today }: { row: InstallmentDto; today: string }) {
  return (
    <span className={cn("text-xs", row.derivedStatus === "overdue" ? "text-status-overdue-fg" : "text-muted-foreground")}>
      {dueLabel(row.dueDate, today)}
    </span>
  );
}

function RowActions({ row, onPay, onUnpay, mobile = false }: { row: InstallmentDto; onPay: () => void; onUnpay: () => void; mobile?: boolean }) {
  if (row.status === "paid") {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for installment ${row.installmentNo}`}>
            <EllipsisVertical className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onUnpay}>
            <RotateCcw className="size-4" aria-hidden />
            Mark as unpaid
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  return (
    <Button variant="outline" size={mobile ? "default" : "sm"} onClick={onPay} aria-label={`Pay installment ${row.installmentNo}`}>
      Pay
    </Button>
  );
}
