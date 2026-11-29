"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { HandCoins, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { unpayInstallment } from "@/lib/actions/loans";
import type { InstallmentDto, LoanDto } from "@/lib/queries/loans";
import { formatDate } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Money } from "@/components/shared/money";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PersonalPaymentDialog } from "./personal-payment-dialog";

/** Repayment history of a friend loan (each row is one payment) with the "Record payment" entry point. */
export function PersonalPayments({
  loan,
  payments,
}: {
  loan: LoanDto;
  payments: InstallmentDto[];
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<InstallmentDto | null>(null);
  const [pending, startTransition] = useTransition();

  function handleRemove() {
    if (!removing) return;
    const target = removing;
    startTransition(async () => {
      const result = await unpayInstallment(target.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Payment removed");
      setRemoving(null);
      router.refresh();
    });
  }

  const rows = [...payments].sort(
    (a, b) =>
      (b.paidOn ?? b.dueDate).localeCompare(a.paidOn ?? a.dueDate) ||
      b.installmentNo - a.installmentNo,
  );

  return (
    <section aria-labelledby="payments-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="payments-heading" className="text-base font-semibold">
          Payments made
        </h2>
        {loan.status === "active" ? (
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            Record payment
          </Button>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={HandCoins}
          title="Nothing paid back yet"
          description="Record each amount you return, with its date, and the remaining balance updates."
          action={
            loan.status === "active" ? (
              <Button variant="outline" onClick={() => setAdding(true)}>
                <Plus className="size-4" aria-hidden />
                Record payment
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="gap-0 divide-y py-0">
          {rows.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium tabular-nums">
                  {formatDate(p.paidOn ?? p.dueDate)}
                </p>
                {p.notes ? (
                  <p className="truncate text-xs text-muted-foreground">
                    {p.notes}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Money
                  value={p.paidAmount ?? p.amount}
                  tone="neutral"
                  className="font-medium"
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove payment of ${p.paidAmount ?? p.amount}`}
                  onClick={() => setRemoving(p)}
                  disabled={pending}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <PersonalPaymentDialog
        open={adding}
        onOpenChange={setAdding}
        loan={loan}
      />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove this payment?"
        description={
          removing
            ? `The ${formatDate(removing.paidOn ?? removing.dueDate)} payment and its expense entry will be deleted, and the remaining balance goes back up.`
            : ""
        }
        confirmLabel="Remove payment"
        onConfirm={handleRemove}
      />
    </section>
  );
}
