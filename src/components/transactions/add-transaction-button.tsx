"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TransactionDialog, type CategoryOption } from "./transaction-dialog";

export function AddTransactionButton({
  type,
  options,
  defaultCategoryId,
  label,
}: {
  type: "income" | "expense";
  options: CategoryOption[];
  defaultCategoryId?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={options.length === 0}>
        <Plus className="size-4" aria-hidden />
        {label ?? (type === "income" ? "Add income" : "Add expense")}
      </Button>
      <TransactionDialog open={open} onOpenChange={setOpen} type={type} options={options} defaultCategoryId={defaultCategoryId} />
    </>
  );
}
