"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, MoreHorizontal, Pencil, Trash2, Lock } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { deleteTransaction } from "@/lib/actions/transactions";
import type { TransactionDto } from "@/lib/queries/transactions";
import { formatDate, periodFromISO } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ResponsiveTable, RowCard, type Column } from "@/components/shared/responsive-table";
import { Money } from "@/components/shared/money";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TransactionDialog, type CategoryOption } from "./transaction-dialog";

const SOURCE_LABEL: Record<string, string> = {
  bill: "Bill payment",
  credit_card_payment: "Card payment",
  loan_installment: "Loan installment",
  committee_payment: "Committee",
  savings_contribution: "Savings",
};

/** Where a payment-created expense is managed. */
function sourceHref(row: TransactionDto): string {
  const p = periodFromISO(row.date);
  switch (row.sourceType) {
    case "bill":
      return `/bills?month=${p.month}&year=${p.year}`;
    case "credit_card_payment":
      return "/credit-cards";
    case "loan_installment":
      return "/loans";
    case "committee_payment":
      return "/committees";
    case "savings_contribution":
      return "/savings";
    default:
      return "/expenses";
  }
}

export function TransactionList({
  rows,
  type,
  options,
  emptyTitle,
  emptyDescription,
  groupByDate = false,
}: {
  rows: TransactionDto[];
  type: "income" | "expense";
  options: CategoryOption[];
  emptyTitle: string;
  emptyDescription?: string;
  /** Group rows by day with a daily subtotal (US2.1 AC2). Rows must already be sorted by date desc. */
  groupByDate?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<TransactionDto | null>(null);
  const [deleting, setDeleting] = useState<TransactionDto | null>(null);
  const [, startTransition] = useTransition();

  async function handleDelete() {
    if (!deleting) return;
    const result = await deleteTransaction(deleting.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Entry deleted");
    startTransition(() => router.refresh());
  }

  const columns: Column<TransactionDto>[] = [
    { key: "date", header: "Date", cell: (r) => <span className="whitespace-nowrap">{formatDate(r.date)}</span>, className: "w-28" },
    {
      key: "category",
      header: "Category",
      cell: (r) => <CategoryChip row={r} />,
    },
    {
      key: "description",
      header: "Description",
      cell: (r) => (
        <span className="block max-w-[28rem] truncate text-muted-foreground">
          {r.description || <span className="italic">—</span>}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (r) => <Money value={r.amount} className="font-medium" tone="neutral" />,
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      className: "w-12",
      cell: (r) => <RowActions row={r} onEdit={() => setEditing(r)} onDelete={() => setDeleting(r)} />,
    },
  ];

  const renderCard = (r: TransactionDto) => (
    <RowCard>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <CategoryChip row={r} />
          <p className="mt-1 truncate text-sm">{r.description || <span className="text-muted-foreground">No description</span>}</p>
          {!groupByDate ? <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(r.date)}</p> : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Money value={r.amount} className="text-base font-semibold" tone="neutral" />
          <RowActions row={r} onEdit={() => setEditing(r)} onDelete={() => setDeleting(r)} />
        </div>
      </div>
    </RowCard>
  );

  const dialogs = (
    <>
      <TransactionDialog
        open={Boolean(editing)}
        onOpenChange={(o) => !o && setEditing(null)}
        type={type}
        options={options}
        initial={editing}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this entry?"
        description={
          deleting
            ? `${deleting.description || deleting.category?.name || "This entry"} on ${formatDate(deleting.date)} will be removed permanently.`
            : undefined
        }
        onConfirm={handleDelete}
      />
    </>
  );

  if (groupByDate) {
    if (rows.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />;
    const groups: { date: string; rows: TransactionDto[]; total: number }[] = [];
    for (const r of rows) {
      const g = groups[groups.length - 1];
      if (g && g.date === r.date) {
        g.rows.push(r);
        g.total = round2(g.total + r.amount);
      } else groups.push({ date: r.date, rows: [r], total: r.amount });
    }
    const dayColumns = columns.filter((c) => c.key !== "date");
    return (
      <>
        {/* Mobile: date headings with daily subtotal */}
        <div className="flex flex-col gap-5 md:hidden">
          {groups.map((g) => (
            <section key={g.date} aria-label={formatDate(g.date, "EEEE d MMMM")}>
              <h3 className="mb-2 flex items-baseline justify-between px-1 text-xs font-medium text-muted-foreground">
                <span>{formatDate(g.date, "EEE, d MMM")}</span>
                <Money value={g.total} className="text-foreground" tone="neutral" />
              </h3>
              <ul className="flex flex-col gap-3">
                {g.rows.map((r) => (
                  <li key={r.id}>{renderCard(r)}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {/* Desktop: one table with a subtotal row per day */}
        <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
          <Table>
            <TableHeader>
              <TableRow>
                {dayColumns.map((c) => (
                  <TableHead key={c.key} className={cn(c.align === "right" && "text-right", c.className)}>
                    {c.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((g) => (
                <Fragment key={g.date}>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableCell colSpan={dayColumns.length - 2} className="py-2 text-xs font-medium text-muted-foreground">
                      {formatDate(g.date, "EEEE, d MMMM")}
                    </TableCell>
                    <TableCell className="py-2 text-right text-xs font-semibold tabular-nums" colSpan={2}>
                      <Money value={g.total} tone="neutral" />
                    </TableCell>
                  </TableRow>
                  {g.rows.map((r) => (
                    <TableRow key={r.id}>
                      {dayColumns.map((c) => (
                        <TableCell key={c.key} className={cn(c.align === "right" && "text-right tabular-nums", c.className)}>
                          {c.cell(r)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
        {dialogs}
      </>
    );
  }

  return (
    <>
      <ResponsiveTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        empty={<EmptyState title={emptyTitle} description={emptyDescription} />}
        renderCard={(r) => (
          <RowCard>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <CategoryChip row={r} />
                <p className="mt-1 truncate text-sm">{r.description || <span className="text-muted-foreground">No description</span>}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(r.date)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Money value={r.amount} className="text-base font-semibold" tone="neutral" />
                <RowActions row={r} onEdit={() => setEditing(r)} onDelete={() => setDeleting(r)} />
              </div>
            </div>
          </RowCard>
        )}
      />
      {dialogs}
    </>
  );
}

function CategoryChip({ row }: { row: TransactionDto }) {
  const color = row.category?.color ?? "var(--chart-other)";
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 text-sm">
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      <span className="truncate font-medium">{row.category?.name ?? "Uncategorised"}</span>
      {row.category?.parentName ? <span className="hidden truncate text-xs text-muted-foreground lg:inline">· {row.category.parentName}</span> : null}
    </span>
  );
}

function RowActions({ row, onEdit, onDelete }: { row: TransactionDto; onEdit: () => void; onDelete: () => void }) {
  if (row.sourceType) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <Badge variant="outline" className="gap-1 font-normal text-muted-foreground">
          <Lock className="size-3" aria-hidden />
          {SOURCE_LABEL[row.sourceType] ?? "Linked"}
        </Badge>
        <Link href={sourceHref(row)} className="touch-link inline-flex items-center gap-0.5 text-xs font-medium text-link hover:underline" aria-label="Open source record">
          Open
          <ExternalLink className="size-3" aria-hidden />
        </Link>
      </span>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label="Actions">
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
