"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, MoreHorizontal, Pencil, Plus, Repeat, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { deleteBill, unpayBill } from "@/lib/actions/bills";
import type { BillDto } from "@/lib/queries/bills";
import { dueLabel, formatDate, periodLabel, type Period } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ResponsiveTable, RowCard, type Column } from "@/components/shared/responsive-table";
import { Money } from "@/components/shared/money";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BillDialog, type BillCategoryOption } from "./bill-dialog";
import { PayBillDialog } from "./pay-bill-dialog";

/** Bills whose category has no parent group (custom top-level categories). */
const OTHER_GROUP = "Other bills";
/** System groups first, in this order; anything else follows in order of appearance. */
const GROUP_ORDER = ["Rent", "Internet & Mobile"];

type Group = { name: string; rows: BillDto[]; categories: BillCategoryOption[] };

export function BillList({
  rows,
  categories,
  period,
  today,
}: {
  rows: BillDto[];
  categories: BillCategoryOption[];
  period: Period;
  today: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<BillDto | null>(null);
  const [addingCategoryId, setAddingCategoryId] = useState<string | null>(null);
  const [paying, setPaying] = useState<BillDto | null>(null);
  const [unpaying, setUnpaying] = useState<BillDto | null>(null);
  const [deleting, setDeleting] = useState<BillDto | null>(null);
  const [pending, startTransition] = useTransition();

  async function handleUnpay() {
    if (!unpaying) return;
    const result = await unpayBill(unpaying.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Bill marked as unpaid");
    startTransition(() => router.refresh());
  }

  async function handleDelete() {
    if (!deleting) return;
    const result = await deleteBill(deleting.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Bill deleted");
    startTransition(() => router.refresh());
  }

  const actions = {
    onPay: setPaying,
    onUnpay: setUnpaying,
    onEdit: setEditing,
    onDelete: setDeleting,
  };

  const columns: Column<BillDto>[] = [
    {
      key: "bill",
      header: "Bill",
      cell: (r) => (
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-1.5">
            <span className="truncate font-medium">{r.title}</span>
            {r.isRecurring ? <RecurringMark /> : null}
          </span>
          <span className="truncate text-xs text-muted-foreground">{r.categoryName}</span>
        </span>
      ),
    },
    {
      key: "provider",
      header: "Provider",
      cell: (r) => <span className="block max-w-[14rem] truncate text-muted-foreground">{r.provider || <span className="italic">—</span>}</span>,
    },
    {
      key: "due",
      header: "Due date",
      className: "w-36",
      cell: (r) => <DueCell row={r} today={today} />,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (r) => <AmountCell row={r} />,
    },
    {
      key: "status",
      header: "Status",
      className: "w-32",
      cell: (r) => (
        <span className="flex flex-col items-start gap-0.5">
          <StatusBadge status={r.derivedStatus} />
          {r.derivedStatus === "paid" && r.paidOn ? <span className="text-xs text-muted-foreground">on {formatDate(r.paidOn)}</span> : null}
        </span>
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      className: "w-40",
      cell: (r) => (
        <span className="flex items-center justify-end gap-1">
          {r.derivedStatus !== "paid" ? (
            <Button variant="outline" size="sm" onClick={() => setPaying(r)}>
              <Check className="size-3.5" aria-hidden />
              Mark paid
            </Button>
          ) : null}
          <RowMenu row={r} {...actions} />
        </span>
      ),
    },
  ];

  const groups = buildGroups(rows, categories);

  return (
    <>
      <div className={cn("space-y-6", pending && "pointer-events-none opacity-60")} aria-busy={pending}>
        {groups.map((g) => (
          <GroupSection key={g.name} group={g}>
            <ResponsiveTable
              rows={g.rows}
              columns={columns}
              rowKey={(r) => r.id}
              empty={
                <EmptyState
                  className="py-8"
                  title={`No ${g.name === OTHER_GROUP ? "other" : g.name.toLowerCase()} bills in ${periodLabel(period)}`}
                  action={
                    g.categories.length ? (
                      <Button variant="outline" size="sm" onClick={() => setAddingCategoryId(g.categories[0].id)}>
                        <Plus className="size-3.5" aria-hidden />
                        Add {g.name === OTHER_GROUP ? "bill" : `${g.name.toLowerCase()} bill`}
                      </Button>
                    ) : undefined
                  }
                />
              }
              renderCard={(r) => (
                <RowCard>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-medium">
                        <span className="truncate">{r.title}</span>
                        {r.isRecurring ? <RecurringMark /> : null}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {r.categoryName}
                        {r.provider ? ` · ${r.provider}` : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Due {formatDate(r.dueDate)}
                        {r.derivedStatus !== "paid" ? (
                          <>
                            {" · "}
                            <span className={cn(r.derivedStatus === "overdue" && "font-medium text-status-overdue-fg")}>{dueLabel(r.dueDate, today)}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Money value={r.amount} className="text-base font-semibold" tone="neutral" />
                      <StatusBadge status={r.derivedStatus} size="sm" />
                    </div>
                  </div>
                  {r.derivedStatus === "paid" && r.paidOn ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Paid <Money value={r.paidAmount ?? r.amount} tone="neutral" /> on {formatDate(r.paidOn)}
                    </p>
                  ) : null}
                  <div className="mt-3 flex gap-2">
                    {r.derivedStatus !== "paid" ? (
                      <Button variant="outline" className="flex-1" onClick={() => setPaying(r)}>
                        <Check className="size-4" aria-hidden />
                        Mark paid
                      </Button>
                    ) : null}
                    <RowMenu row={r} {...actions} className="ml-auto" />
                  </div>
                </RowCard>
              )}
            />
          </GroupSection>
        ))}
      </div>

      <BillDialog
        open={Boolean(editing) || Boolean(addingCategoryId)}
        onOpenChange={(o) => {
          if (o) return;
          setEditing(null);
          setAddingCategoryId(null);
        }}
        categories={categories}
        period={period}
        initial={editing}
        defaultCategoryId={addingCategoryId ?? undefined}
      />
      <PayBillDialog bill={paying} open={Boolean(paying)} onOpenChange={(o) => !o && setPaying(null)} />
      <ConfirmDialog
        open={Boolean(unpaying)}
        onOpenChange={(o) => !o && setUnpaying(null)}
        title="Mark as unpaid?"
        description={
          unpaying
            ? `This removes the ${formatMoney(unpaying.paidAmount ?? unpaying.amount)} expense recorded on ${formatDate(unpaying.paidOn)}. The bill goes back to unpaid or overdue.`
            : undefined
        }
        confirmLabel="Mark as unpaid"
        destructive={false}
        onConfirm={handleUnpay}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this bill?"
        description={
          deleting
            ? `"${deleting.title}" for ${periodLabel({ month: deleting.periodMonth, year: deleting.periodYear })} will be removed permanently.` +
              (deleting.status === "paid"
                ? ` This also deletes its ${formatMoney(deleting.paidAmount ?? deleting.amount)} expense transaction.`
                : "")
            : undefined
        }
        onConfirm={handleDelete}
      />
    </>
  );
}

function GroupSection({ group, children }: { group: Group; children: React.ReactNode }) {
  const subtotal = group.rows.reduce((s, r) => s + r.amount, 0);
  const id = `bills-group-${group.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-sm font-semibold">
          {group.name}
          {group.rows.length ? <span className="ml-2 text-xs font-normal text-muted-foreground">{group.rows.length}</span> : null}
        </h2>
        {group.rows.length ? <Money value={subtotal} className="text-sm font-medium" tone="neutral" /> : null}
      </div>
      {children}
    </section>
  );
}

/** Rows keep the query's order (overdue → unpaid → paid, then due date); only the groups are arranged. */
function buildGroups(rows: BillDto[], categories: BillCategoryOption[]): Group[] {
  const names: string[] = [];
  const add = (n: string) => {
    if (!names.includes(n)) names.push(n);
  };
  categories.forEach((c) => add(c.group ?? OTHER_GROUP));
  rows.forEach((r) => add(r.groupName ?? OTHER_GROUP));
  const rank = (n: string) => {
    const i = GROUP_ORDER.indexOf(n);
    return i === -1 ? GROUP_ORDER.length : i;
  };
  names.sort((a, b) => rank(a) - rank(b) || names.indexOf(a) - names.indexOf(b));
  return names.map((name) => ({
    name,
    rows: rows.filter((r) => (r.groupName ?? OTHER_GROUP) === name),
    categories: categories.filter((c) => (c.group ?? OTHER_GROUP) === name),
  }));
}

function RecurringMark() {
  return (
    <span className="inline-flex shrink-0 text-muted-foreground" title="Recurring">
      <Repeat className="size-3" aria-hidden />
      <span className="sr-only">Recurring</span>
    </span>
  );
}

function DueCell({ row, today }: { row: BillDto; today: string }) {
  return (
    <span className="flex flex-col">
      <span className="whitespace-nowrap">{formatDate(row.dueDate)}</span>
      {row.derivedStatus !== "paid" ? (
        <span className={cn("text-xs whitespace-nowrap", row.derivedStatus === "overdue" ? "font-medium text-status-overdue-fg" : "text-muted-foreground")}>
          {dueLabel(row.dueDate, today)}
        </span>
      ) : null}
    </span>
  );
}

function AmountCell({ row }: { row: BillDto }) {
  const differs = row.derivedStatus === "paid" && row.paidAmount != null && row.paidAmount !== row.amount;
  return (
    <span className="flex flex-col items-end">
      <Money value={row.amount} className="font-medium" tone="neutral" />
      {differs ? (
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          Paid <Money value={row.paidAmount} tone="neutral" />
        </span>
      ) : null}
    </span>
  );
}

function RowMenu({
  row,
  onPay,
  onUnpay,
  onEdit,
  onDelete,
  className,
}: {
  row: BillDto;
  onPay: (row: BillDto) => void;
  onUnpay: (row: BillDto) => void;
  onEdit: (row: BillDto) => void;
  onDelete: (row: BillDto) => void;
  className?: string;
}) {
  const paid = row.derivedStatus === "paid";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={cn("size-8", className)} aria-label={`Actions for ${row.title}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {paid ? (
          <DropdownMenuItem onSelect={() => onUnpay(row)}>
            <Undo2 className="size-4" aria-hidden />
            Mark as unpaid
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => onPay(row)}>
            <Check className="size-4" aria-hidden />
            Mark paid
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => onEdit(row)}>
          <Pencil className="size-4" aria-hidden />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(row)}>
          <Trash2 className="size-4" aria-hidden />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
