"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, FileText, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteStatement } from "@/lib/actions/credit-cards";
import type { CardDto, StatementDto } from "@/lib/queries/credit-cards";
import { dueLabel, formatDate } from "@/lib/dates";
import { ResponsiveTable, RowCard, type Column } from "@/components/shared/responsive-table";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StatementDialog } from "./statement-dialog";
import { PdfPreviewDialog, type PreviewDocument } from "./pdf-preview-dialog";
import { UploadStatementButton } from "./upload-statement-button";
import { periodShort, statementBadge } from "./format";

export function StatementsList({ card, statements, today }: { card: CardDto; statements: StatementDto[]; today: string }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<StatementDto | null>(null);
  const [deleting, setDeleting] = useState<StatementDto | null>(null);
  const [preview, setPreview] = useState<PreviewDocument | null>(null);
  const [, startTransition] = useTransition();

  async function handleDelete() {
    if (!deleting) return;
    const result = await deleteStatement(deleting.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Statement deleted");
    startTransition(() => router.refresh());
  }

  function openPreview(s: StatementDto) {
    if (!s.document) return;
    setPreview({ ...s.document, periodLabel: periodShort(s.periodMonth, s.periodYear) });
  }

  const columns: Column<StatementDto>[] = [
    {
      key: "period",
      header: "Period",
      cell: (s) => <span className="font-medium">{periodShort(s.periodMonth, s.periodYear)}</span>,
    },
    { key: "statementDate", header: "Statement date", cell: (s) => formatDate(s.statementDate) },
    {
      key: "dueDate",
      header: "Due date",
      cell: (s) => (
        <span className="block">
          {formatDate(s.dueDate)}
          <span className="block text-xs text-muted-foreground">
            {s.derivedStatus === "paid" ? (s.paidOn ? `Paid ${formatDate(s.paidOn)}` : "Paid") : dueLabel(s.dueDate, today)}
          </span>
        </span>
      ),
    },
    { key: "totalDue", header: "Total due", align: "right", cell: (s) => <Money value={s.totalDue} tone="neutral" /> },
    {
      key: "paid",
      header: "Paid",
      align: "right",
      cell: (s) => <Money value={s.paidTotal} tone="neutral" className="text-muted-foreground" />,
    },
    {
      key: "remaining",
      header: "Remaining",
      align: "right",
      cell: (s) => (
        <Money value={s.remaining} tone={s.derivedStatus === "overdue" && s.remaining > 0 ? "negative" : "neutral"} className="font-medium" />
      ),
    },
    { key: "status", header: "Status", cell: (s) => <StatusBadge status={statementBadge(s)} /> },
    {
      key: "pdf",
      header: "PDF",
      align: "right",
      className: "w-24",
      cell: (s) => <PdfActions statement={s} onPreview={() => openPreview(s)} />,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      className: "w-12",
      cell: (s) => <RowActions statement={s} onEdit={() => setEditing(s)} onDelete={() => setDeleting(s)} />,
    },
  ];

  return (
    <>
      <ResponsiveTable
        rows={statements}
        columns={columns}
        rowKey={(s) => s.id}
        empty={
          <EmptyState
            icon={FileText}
            title="No statements yet"
            description="Add this month's statement and attach the PDF."
            action={
              <Button onClick={() => setAdding(true)}>
                <Plus className="size-4" aria-hidden />
                Add statement
              </Button>
            }
          />
        }
        renderCard={(s) => (
          <RowCard>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{periodShort(s.periodMonth, s.periodYear)}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Statement {formatDate(s.statementDate, "d MMM")} · Due {formatDate(s.dueDate, "d MMM")}
                  {s.derivedStatus === "paid" ? "" : ` · ${dueLabel(s.dueDate, today)}`}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Money value={s.totalDue} tone="neutral" className="text-base font-semibold" />
                <StatusBadge status={statementBadge(s)} size="sm" />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Paid <Money value={s.paidTotal} tone="neutral" /> · Remaining{" "}
              <Money value={s.remaining} tone={s.derivedStatus === "overdue" && s.remaining > 0 ? "negative" : "neutral"} className="font-medium" />
            </p>
            <div className="mt-3 flex items-center justify-end gap-1">
              <PdfActions statement={s} onPreview={() => openPreview(s)} />
              <RowActions statement={s} onEdit={() => setEditing(s)} onDelete={() => setDeleting(s)} />
            </div>
          </RowCard>
        )}
      />

      <StatementDialog
        open={adding || Boolean(editing)}
        onOpenChange={(o) => {
          if (!o) {
            setAdding(false);
            setEditing(null);
          }
        }}
        card={card}
        initial={editing}
      />
      <PdfPreviewDialog document={preview} open={Boolean(preview)} onOpenChange={(o) => !o && setPreview(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting ? `Delete the ${periodShort(deleting.periodMonth, deleting.periodYear)} statement?` : "Delete this statement?"}
        description={
          deleting?.document
            ? "Its PDF is removed too. Payments applied to it stay recorded but are no longer linked to a statement. The card's outstanding balance is not changed."
            : "Payments applied to it stay recorded but are no longer linked to a statement. The card's outstanding balance is not changed."
        }
        onConfirm={handleDelete}
      />
    </>
  );
}

/** Eye (when a PDF exists) + upload / replace. */
function PdfActions({ statement, onPreview }: { statement: StatementDto; onPreview: () => void }) {
  const period = periodShort(statement.periodMonth, statement.periodYear);
  return (
    <span className="inline-flex items-center gap-1">
      {statement.document ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Preview statement PDF for ${period}`} onClick={onPreview}>
              <Eye className="size-4" aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Preview PDF</TooltipContent>
        </Tooltip>
      ) : null}
      <UploadStatementButton statementId={statement.id} periodLabel={period} hasDocument={Boolean(statement.document)} />
    </span>
  );
}

function RowActions({ statement, onEdit, onDelete }: { statement: StatementDto; onEdit: () => void; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${periodShort(statement.periodMonth, statement.periodYear)}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil className="size-4" aria-hidden />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2 className="size-4" aria-hidden />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
