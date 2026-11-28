"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { countCardTransactions, deleteCard, setCardActive } from "@/lib/actions/credit-cards";
import type { CardDto } from "@/lib/queries/credit-cards";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { cardTitle } from "./format";

/** The ⋯ menu shared by the card tile and the card detail header: Edit · Deactivate/Activate · Delete. */
export function CardActionsMenu({
  card,
  onEdit,
  afterDelete,
  variant = "ghost",
  className,
}: {
  card: CardDto;
  onEdit: () => void;
  /** Defaults to refreshing the current route. */
  afterDelete?: () => void;
  variant?: "ghost" | "outline";
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  /** `payments` is null while the preview count is loading or if it failed. */
  const [deleting, setDeleting] = useState<{ payments: number | null } | null>(null);
  const title = cardTitle(card);

  function toggleActive() {
    startTransition(async () => {
      const result = await setCardActive(card.id, !card.isActive);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(card.isActive ? "Card deactivated" : "Card activated");
      router.refresh();
    });
  }

  function openDelete() {
    setDeleting({ payments: null });
    startTransition(async () => {
      const result = await countCardTransactions(card.id);
      setDeleting((d) => (d ? { payments: result.ok ? result.data.payments : null } : d));
    });
  }

  async function handleDelete() {
    const result = await deleteCard(card.id);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Card deleted");
    if (afterDelete) afterDelete();
    else router.refresh();
  }

  const n = deleting?.payments;
  const base = `${title} will be removed with all its statements, payments and PDFs.`;
  const description =
    n === null || n === undefined
      ? `${base} Its linked expense transactions are removed too.`
      : `${base} This also deletes ${n} expense ${n === 1 ? "transaction" : "transactions"}.${
          n > 0 ? " Prefer to keep the history? Deactivate the card instead." : ""
        }`;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant={variant} size="icon" className={cn("size-8", className)} aria-label={`Actions for ${title}`}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onEdit}>
            <Pencil className="size-4" aria-hidden />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={toggleActive} disabled={pending}>
            {card.isActive ? (
              <>
                <Archive className="size-4" aria-hidden />
                Deactivate
              </>
            ) : (
              <>
                <ArchiveRestore className="size-4" aria-hidden />
                Activate
              </>
            )}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={openDelete}>
            <Trash2 className="size-4" aria-hidden />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        confirmDisabled={deleting?.payments === null || deleting?.payments === undefined}
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${title}?`}
        description={description}
        onConfirm={handleDelete}
      />
    </>
  );
}
