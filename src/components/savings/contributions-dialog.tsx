"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteContribution } from "@/lib/actions/savings";
import type { ContributionDto, GoalDto } from "@/lib/queries/savings";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { ResponsiveDialog } from "@/components/shared/responsive-dialog";
import { ResponsiveTable, RowCard, type Column } from "@/components/shared/responsive-table";
import { Money } from "@/components/shared/money";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

/** Contribution history for one goal: newest first, with per-row delete. */
export function ContributionsDialog({
  open,
  onOpenChange,
  goal,
  rows,
  onAddMoney,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: GoalDto | null;
  rows: ContributionDto[];
  /** Shown in the empty state; omitted for archived goals. */
  onAddMoney?: () => void;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<ContributionDto | null>(null);
  const [, startTransition] = useTransition();

  async function handleDelete() {
    if (!deleting) return;
    const result = await deleteContribution(deleting.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success(deleting.kind === "deposit" ? "Deposit deleted" : "Withdrawal deleted");
    startTransition(() => router.refresh());
  }

  const columns: Column<ContributionDto>[] = [
    { key: "date", header: "Date", cell: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span>, className: "w-32" },
    { key: "kind", header: "Type", cell: (r) => <KindBadge kind={r.kind} /> },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (r) => <ContributionAmount row={r} className="font-medium" />,
    },
    {
      key: "notes",
      header: "Notes",
      cell: (r) => (
        <span className="block max-w-[16rem] truncate text-muted-foreground">{r.notes || <span className="italic">—</span>}</span>
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      className: "w-12",
      cell: (r) => <DeleteButton row={r} onClick={() => setDeleting(r)} />,
    },
  ];

  return (
    <>
      <ResponsiveDialog
        open={open}
        onOpenChange={onOpenChange}
        title={goal ? `History · ${goal.name}` : "History"}
        description="Deposits and withdrawals, newest first."
        className="sm:max-w-2xl"
      >
        <ResponsiveTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          empty={
            <EmptyState
              title="No contributions yet"
              description="Add money to this goal to start tracking progress."
              action={
                onAddMoney ? (
                  <Button variant="outline" onClick={onAddMoney}>
                    Add money
                  </Button>
                ) : undefined
              }
            />
          }
          renderCard={(r) => (
            <RowCard>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <KindBadge kind={r.kind} />
                  <p className="mt-1 text-xs text-muted-foreground">{formatDate(r.date)}</p>
                  {r.notes ? <p className="mt-1 truncate text-sm text-muted-foreground">{r.notes}</p> : null}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <ContributionAmount row={r} className="text-base font-semibold" />
                  <DeleteButton row={r} onClick={() => setDeleting(r)} />
                </div>
              </div>
            </RowCard>
          )}
        />
      </ResponsiveDialog>
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting?.kind === "withdrawal" ? "Delete this withdrawal?" : "Delete this deposit?"}
        description={deleting ? deleteDescription(deleting) : undefined}
        onConfirm={handleDelete}
      />
    </>
  );
}

function deleteDescription(c: ContributionDto): string {
  const amount = formatMoney(c.amount);
  const date = formatDate(c.date);
  return c.kind === "deposit"
    ? `${amount} deposited on ${date} will be removed along with its expense transaction. The saved amount will go down.`
    : `${amount} withdrawn on ${date} will be removed. The saved amount will go back up.`;
}

function KindBadge({ kind }: { kind: ContributionDto["kind"] }) {
  return <Badge variant="secondary">{kind === "deposit" ? "Deposit" : "Withdrawal"}</Badge>;
}

/** Deposits read "+Rs 10,000"; withdrawals "-Rs 5,000" in the negative money colour. */
function ContributionAmount({ row, className }: { row: ContributionDto; className?: string }) {
  return row.kind === "withdrawal" ? (
    <Money value={-row.amount} tone="negative" className={className} />
  ) : (
    <Money value={row.amount} signed tone="neutral" className={className} />
  );
}

function DeleteButton({ row, onClick }: { row: ContributionDto; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-8 text-muted-foreground hover:text-destructive"
      aria-label={`Delete ${row.kind} of ${formatMoney(row.amount)} on ${formatDate(row.date)}`}
      onClick={onClick}
    >
      <Trash2 className="size-4" />
    </Button>
  );
}
