"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, FileText, Files, MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteDocument } from "@/lib/actions/credit-cards";
import type { listCardDocuments } from "@/lib/queries/credit-cards";
import { formatDate } from "@/lib/dates";
import { ResponsiveTable, RowCard, type Column } from "@/components/shared/responsive-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PdfPreviewDialog, type PreviewDocument } from "./pdf-preview-dialog";
import { UploadStatementButton } from "./upload-statement-button";
import { formatBytes, periodShort } from "./format";

export type CardDocumentRow = Awaited<ReturnType<typeof listCardDocuments>>[number];

export function DocumentsList({ documents }: { documents: CardDocumentRow[] }) {
  const router = useRouter();
  const [preview, setPreview] = useState<PreviewDocument | null>(null);
  const [deleting, setDeleting] = useState<CardDocumentRow | null>(null);
  const [, startTransition] = useTransition();

  async function handleDelete() {
    if (!deleting) return;
    const result = await deleteDocument(deleting.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("PDF deleted");
    startTransition(() => router.refresh());
  }

  function openPreview(d: CardDocumentRow) {
    setPreview({ id: d.id, fileName: d.fileName, sizeBytes: d.sizeBytes, periodLabel: periodShort(d.periodMonth, d.periodYear) });
  }

  const columns: Column<CardDocumentRow>[] = [
    { key: "period", header: "Period", cell: (d) => <span className="font-medium">{periodShort(d.periodMonth, d.periodYear)}</span>, className: "w-28" },
    {
      key: "file",
      header: "File",
      cell: (d) => (
        <span className="flex max-w-[24rem] items-center gap-2">
          <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{d.fileName}</span>
        </span>
      ),
    },
    { key: "size", header: "Size", align: "right", cell: (d) => formatBytes(d.sizeBytes) },
    { key: "uploaded", header: "Uploaded", cell: (d) => formatDate(d.createdAt.slice(0, 10)) },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      className: "w-28",
      cell: (d) => <RowActions document={d} onPreview={() => openPreview(d)} onDelete={() => setDeleting(d)} />,
    },
  ];

  return (
    <>
      <ResponsiveTable
        rows={documents}
        columns={columns}
        rowKey={(d) => d.id}
        empty={
          <EmptyState
            icon={Files}
            title="No statement PDFs yet"
            description="Attach a PDF when adding or editing a statement, or use the upload icon on a statement."
          />
        }
        renderCard={(d) => (
          <RowCard>
            <div className="flex items-start gap-3">
              <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{d.fileName}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {periodShort(d.periodMonth, d.periodYear)} · {formatBytes(d.sizeBytes)} · {formatDate(d.createdAt.slice(0, 10), "d MMM")}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-end gap-1">
              <RowActions document={d} onPreview={() => openPreview(d)} onDelete={() => setDeleting(d)} />
            </div>
          </RowCard>
        )}
      />

      <PdfPreviewDialog document={preview} open={Boolean(preview)} onOpenChange={(o) => !o && setPreview(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this PDF?"
        description="The statement stays; only the file is removed."
        onConfirm={handleDelete}
      />
    </>
  );
}

function RowActions({ document, onPreview, onDelete }: { document: CardDocumentRow; onPreview: () => void; onDelete: () => void }) {
  const period = periodShort(document.periodMonth, document.periodYear);
  return (
    <span className="inline-flex items-center gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Preview statement PDF for ${period}`} onClick={onPreview}>
            <Eye className="size-4" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Preview PDF</TooltipContent>
      </Tooltip>
      <UploadStatementButton statementId={document.statementId} periodLabel={period} hasDocument />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8" aria-label={`More actions for ${document.fileName}`}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2 className="size-4" aria-hidden />
            Delete PDF
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
