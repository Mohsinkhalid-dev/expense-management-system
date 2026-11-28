"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { Period } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { BillDialog, type BillCategoryOption } from "./bill-dialog";

export function AddBillButton({
  categories,
  period,
  variant = "default",
}: {
  categories: BillCategoryOption[];
  period: Period;
  variant?: "default" | "outline";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)} disabled={categories.length === 0}>
        <Plus className="size-4" aria-hidden />
        Add bill
      </Button>
      <BillDialog open={open} onOpenChange={setOpen} categories={categories} period={period} />
    </>
  );
}
