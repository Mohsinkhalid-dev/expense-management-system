"use client";

import { useState, useTransition } from "react";
import { useProgressRouter } from "@/components/layout/navigation-progress";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { copyBillsToNextMonth } from "@/lib/actions/bills";
import { periodLabel, shiftPeriod, type Period } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

export type CopyBillItem = { id: string; title: string; amount: number };

/**
 * Copies the recurring bills of `from` into the following month (US3.5).
 * `bills` is the recurring list of `from`, used for the preview and the "nothing to copy" case.
 */
export function CopyBillsButton({
  from,
  bills,
  label,
  variant = "outline",
  compact = false,
  showViewAction = false,
  className,
}: {
  from: Period;
  bills: CopyBillItem[];
  /** Defaults to "Copy to <next month>". */
  label?: string;
  variant?: "default" | "outline";
  /** Icon only below `sm` (page header on phones). */
  compact?: boolean;
  /** Offer a "View" toast action that navigates to the target month. */
  showViewAction?: boolean;
  className?: string;
}) {
  const router = useProgressRouter();
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const target = shiftPeriod(from, 1);
  const text = label ?? `Copy to ${periodLabel(target)}`;

  function onClick() {
    if (bills.length === 0) {
      toast.info(
        `Nothing to copy — no bills in ${periodLabel(from)} are marked recurring.`,
      );
      return;
    }
    setOpen(true);
  }

  async function confirm() {
    const result = await copyBillsToNextMonth(from);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    const { created, skipped } = result.data;
    if (created === 0 && skipped === 0) {
      toast.info(
        `Nothing to copy — no bills in ${periodLabel(from)} are marked recurring.`,
      );
      return;
    }
    if (created === 0) {
      toast.info(
        `${skipped === 1 ? "That bill already exists" : `All ${skipped} bills already exist`} in ${periodLabel(target)} — nothing copied.`,
      );
      return;
    }
    const message =
      `${created} ${created === 1 ? "bill" : "bills"} copied to ${periodLabel(target)}` +
      (skipped ? ` · ${skipped} skipped (already there)` : "");
    toast.success(message, {
      action: showViewAction
        ? {
            label: "View",
            onClick: () =>
              router.push(`/bills?month=${target.month}&year=${target.year}`),
          }
        : undefined,
    });
    startTransition(() => router.refresh());
  }

  const n = bills.length;
  return (
    <>
      <Button
        variant={variant}
        onClick={onClick}
        aria-label={text}
        className={className}
      >
        <Copy className="size-4" aria-hidden />
        <span className={cn(compact && "hidden sm:inline")}>{text}</span>
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Copy ${n} ${n === 1 ? "bill" : "bills"} to ${periodLabel(target)}?`}
        description={`${previewList(bills)} Dates move forward one month; the copies start unpaid. Bills that already exist in ${periodLabel(target)} are skipped.`}
        confirmLabel="Copy"
        destructive={false}
        onConfirm={confirm}
      />
    </>
  );
}

/** "Hostel rent (Rs 18,000), PTCL internet (Rs 2,500) and 2 more." */
function previewList(bills: CopyBillItem[]) {
  const shown = bills
    .slice(0, 4)
    .map((b) => `${b.title} (${formatMoney(b.amount)})`);
  const more = bills.length - shown.length;
  if (more > 0) return `${shown.join(", ")} and ${more} more.`;
  if (shown.length === 1) return `${shown[0]}.`;
  return `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}.`;
}
