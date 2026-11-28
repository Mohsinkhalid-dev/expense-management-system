"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { toast } from "sonner";
import { countCommitteeTransactions, deleteCommittee, setCommitteeStatus } from "@/lib/actions/committees";
import type { CommitteeDto, CommitteePaymentDto } from "@/lib/queries/committees";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { AddCommitteeButton } from "./add-committee-button";
import { CommitteeCard } from "./committee-card";
import { CommitteeDialog } from "./committee-dialog";
import { CommitteePaymentsDialog } from "./committee-payments-dialog";
import { pluralize } from "./format";

export function CommitteeList({
  committees,
  paymentsById,
  today,
}: {
  committees: CommitteeDto[];
  /** Monthly rows per committee, in the query's order. */
  paymentsById: Record<string, CommitteePaymentDto[]>;
  today: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<CommitteeDto | null>(null);
  const [deleting, setDeleting] = useState<{ committee: CommitteeDto; transactions: number } | null>(null);
  const [paymentsForId, setPaymentsForId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const paymentsFor = paymentsForId ? (committees.find((c) => c.id === paymentsForId) ?? null) : null;
  const active = committees.filter((c) => c.status === "active");
  const completed = committees.filter((c) => c.status === "completed");

  /** CC6 AC3: the confirmation must state what else goes, so count linked transactions first. */
  function prepareDelete(c: CommitteeDto) {
    setBusyId(c.id);
    startTransition(async () => {
      const result = await countCommitteeTransactions(c.id);
      setBusyId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setDeleting({ committee: c, transactions: result.data.payments });
    });
  }

  async function handleDelete() {
    if (!deleting) return;
    const result = await deleteCommittee(deleting.committee.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Committee deleted");
    startTransition(() => router.refresh());
  }

  function toggleStatus(c: CommitteeDto) {
    const next = c.status === "active" ? "completed" : "active";
    setBusyId(c.id);
    startTransition(async () => {
      const result = await setCommitteeStatus(c.id, next);
      setBusyId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(next === "completed" ? "Committee marked as completed" : "Committee reopened");
      router.refresh();
    });
  }

  const renderCard = (c: CommitteeDto) => (
    <CommitteeCard
      key={c.id}
      committee={c}
      today={today}
      busy={busyId === c.id}
      onEdit={() => setEditing(c)}
      onDelete={() => prepareDelete(c)}
      onToggleStatus={() => toggleStatus(c)}
      onOpenPayments={() => setPaymentsForId(c.id)}
    />
  );

  return (
    <>
      <div className="space-y-6">
        {active.length > 0 ? (
          <div className="space-y-4">{active.map(renderCard)}</div>
        ) : (
          <EmptyState
            icon={Users}
            title={completed.length > 0 ? "No active committees" : "No committees"}
            description="Track your monthly committee contributions and payout month."
            action={<AddCommitteeButton />}
          />
        )}
        {completed.length > 0 ? (
          <section className="space-y-4" aria-labelledby="completed-committees">
            <h2 id="completed-committees" className="text-sm font-semibold text-muted-foreground">
              Completed ({completed.length})
            </h2>
            {completed.map(renderCard)}
          </section>
        ) : null}
      </div>

      <CommitteeDialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)} initial={editing} />
      <CommitteePaymentsDialog
        open={Boolean(paymentsFor)}
        onOpenChange={(o) => !o && setPaymentsForId(null)}
        committee={paymentsFor}
        payments={paymentsFor ? (paymentsById[paymentsFor.id] ?? []) : []}
        today={today}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting ? `Delete "${deleting.committee.name}"?` : "Delete committee?"}
        description={deleting ? deleteDescription(deleting.transactions) : undefined}
        onConfirm={handleDelete}
      />
    </>
  );
}

function deleteDescription(transactions: number): string {
  const base = "The committee and all its monthly rows will be removed permanently.";
  if (transactions === 0) return `${base} No expense transactions are linked to it.`;
  return `${base} This also deletes ${pluralize(transactions, "expense transaction")} recorded for its payments. Prefer to keep the history? Mark it completed instead.`;
}
