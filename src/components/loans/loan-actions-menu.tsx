"use client";

import { useState, useTransition } from "react";
import { useProgressRouter } from "@/components/layout/navigation-progress";
import {
  Archive,
  BadgeCheck,
  EllipsisVertical,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  countLoanTransactions,
  deleteLoan,
  setLoanStatus,
} from "@/lib/actions/loans";
import type { LoanDto } from "@/lib/queries/loans";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LoanDialog } from "./loan-dialog";
import { SettleLoanDialog } from "./settle-loan-dialog";
import { loanDisplayName } from "./loan-helpers";

type DeleteCounts = { payments: number } | null;

/**
 * ⋯ menu shared by the loan tile and the detail header: Edit, Close loan / Reopen, Delete.
 * `afterDelete="navigate"` sends the user back to /loans (detail page); "refresh" stays put.
 */
export function LoanActionsMenu({
  loan,
  afterDelete = "refresh",
  className,
}: {
  loan: LoanDto;
  afterDelete?: "refresh" | "navigate";
  className?: string;
}) {
  const router = useProgressRouter();
  const [editing, setEditing] = useState(false);
  const [settling, setSettling] = useState(false);
  const [closing, setClosing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [counts, setCounts] = useState<DeleteCounts>(null);
  const [reopenPending, startReopen] = useTransition();

  function openDelete() {
    setCounts(null);
    setDeleting(true);
    countLoanTransactions(loan.id)
      .then((result) => {
        if (!result.ok) {
          toast.error(result.error);
          setDeleting(false);
          return;
        }
        setCounts(result.data);
      })
      .catch(() => {
        toast.error("Couldn't count linked transactions. Try again.");
        setDeleting(false);
      });
  }

  async function handleDelete() {
    const result = await deleteLoan(loan.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Loan deleted");
    if (afterDelete === "navigate") router.push("/loans");
    else router.refresh();
  }

  async function handleClose() {
    const result = await setLoanStatus(loan.id, "closed");
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Loan closed");
    router.refresh();
  }

  function handleReopen() {
    startReopen(async () => {
      const result = await setLoanStatus(loan.id, "active");
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Loan reopened");
      router.refresh();
    });
  }

  const name = loanDisplayName(loan);
  const deleteDescription = counts
    ? `This permanently deletes ${name}, its ${loan.totalInstallments} ${loan.totalInstallments === 1 ? "installment" : "installments"} and ${describePayments(counts.payments)}.` +
      (loan.paidInstallments > 0 && loan.status === "active"
        ? " Prefer to keep the history? Close the loan instead."
        : "")
    : "Counting linked expense transactions…";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={className}
            aria-label={`Actions for ${name}`}
            disabled={reopenPending}
          >
            <EllipsisVertical className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEditing(true)}>
            <Pencil className="size-4" aria-hidden />
            Edit
          </DropdownMenuItem>
          {loan.status === "active" && loan.monthsRemaining > 0 ? (
            <DropdownMenuItem onSelect={() => setSettling(true)}>
              <BadgeCheck className="size-4" aria-hidden />
              Settle early
            </DropdownMenuItem>
          ) : null}
          {loan.status === "active" ? (
            <DropdownMenuItem onSelect={() => setClosing(true)}>
              <Archive className="size-4" aria-hidden />
              Close loan
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={handleReopen}>
              <RotateCcw className="size-4" aria-hidden />
              Reopen
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={openDelete}>
            <Trash2 className="size-4" aria-hidden />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <LoanDialog
        open={editing}
        onOpenChange={setEditing}
        initial={editing ? loan : null}
      />
      <SettleLoanDialog
        open={settling}
        onOpenChange={setSettling}
        loan={loan}
      />

      <ConfirmDialog
        confirmDisabled={counts === null}
        open={closing}
        onOpenChange={setClosing}
        title="Close this loan?"
        description={`${name} will stop appearing in upcoming payments and reminders. Its installments and payment history are kept, and you can reopen it later.`}
        confirmLabel="Close loan"
        destructive={false}
        onConfirm={handleClose}
      />

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this loan?"
        description={deleteDescription}
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </>
  );
}

function describePayments(n: number): string {
  if (n === 0) return "no expense transactions";
  return `${n} expense ${n === 1 ? "transaction" : "transactions"}`;
}
