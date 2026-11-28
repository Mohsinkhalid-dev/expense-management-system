"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteCardPayment } from "@/lib/actions/credit-cards";
import type { CardDto, CardPaymentDto, StatementDto } from "@/lib/queries/credit-cards";
import { formatDate } from "@/lib/dates";
import { formatMoney, formatPercent } from "@/lib/money";
import { ResponsiveTable, RowCard, type Column } from "@/components/shared/responsive-table";
import { Money } from "@/components/shared/money";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PaymentDialog } from "./payment-dialog";
import { METHOD_SHORT_LABEL, statementLabelShort } from "./format";

export function PaymentsList({ card, payments, statements }: { card: CardDto; payments: CardPaymentDto[]; statements: StatementDto[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<CardPaymentDto | null>(null);
  const [, startTransition] = useTransition();

  async function handleDelete() {
    if (!deleting) return;
    const result = await deleteCardPayment(deleting.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Payment deleted");
    startTransition(() => router.refresh());
  }

  const columns: Column<CardPaymentDto>[] = [
    { key: "date", header: "Date", cell: (p) => formatDate(p.paymentDate), className: "w-28" },
    {
      key: "method",
      header: "Method",
      cell: (p) => <Badge variant="secondary">{METHOD_SHORT_LABEL[p.method]}</Badge>,
    },
    {
      key: "statement",
      header: "Statement",
      cell: (p) => statementLabelShort(p.statementLabel) ?? <span className="text-muted-foreground">—</span>,
    },
    { key: "amount", header: "Amount", align: "right", cell: (p) => <Money value={p.amount} tone="neutral" /> },
    {
      key: "fee",
      header: "Fee",
      align: "right",
      cell: (p) =>
        p.feeAmount > 0 ? (
          <span className="text-muted-foreground">
            <Money value={p.feeAmount} tone="neutral" /> ({formatPercent(p.feePercent)})
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    { key: "totalPaid", header: "Total paid", align: "right", cell: (p) => <Money value={p.totalPaid} tone="neutral" className="font-medium" /> },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      className: "w-12",
      cell: (p) => <RowActions payment={p} onDelete={() => setDeleting(p)} />,
    },
  ];

  const deletingStatement = statementLabelShort(deleting?.statementLabel ?? null);

  return (
    <>
      <ResponsiveTable
        rows={payments}
        columns={columns}
        rowKey={(p) => p.id}
        empty={
          <EmptyState
            icon={ArrowRightLeft}
            title="No payments recorded"
            description="Record a payment to reduce the outstanding balance and settle a statement."
            action={
              <Button onClick={() => setAdding(true)}>
                <Plus className="size-4" aria-hidden />
                Record payment
              </Button>
            }
          />
        }
        renderCard={(p) => (
          <RowCard>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {formatDate(p.paymentDate, "d MMM yyyy")} · {METHOD_SHORT_LABEL[p.method]}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {statementLabelShort(p.statementLabel) ? `Applied to ${statementLabelShort(p.statementLabel)}` : "No statement"}
                  {p.feeAmount > 0 ? (
                    <>
                      {" · fee "}
                      <Money value={p.feeAmount} tone="neutral" /> ({formatPercent(p.feePercent)})
                    </>
                  ) : null}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Money value={p.totalPaid} tone="neutral" className="text-base font-semibold" />
                <RowActions payment={p} onDelete={() => setDeleting(p)} />
              </div>
            </div>
          </RowCard>
        )}
      />

      <PaymentDialog open={adding} onOpenChange={setAdding} card={card} statements={statements} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this payment?"
        description={
          deleting
            ? `This adds ${formatMoney(deleting.amount)} back to the outstanding balance and removes the ${formatMoney(deleting.totalPaid)} expense transaction.${
                deletingStatement ? ` The ${deletingStatement} statement goes back to unpaid if it is no longer covered.` : ""
              }`
            : undefined
        }
        onConfirm={handleDelete}
      />
    </>
  );
}

function RowActions({ payment, onDelete }: { payment: CardPaymentDto; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for payment on ${formatDate(payment.paymentDate)}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 className="size-4" aria-hidden />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
