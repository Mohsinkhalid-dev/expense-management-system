"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoanDialog } from "./loan-dialog";

export function AddLoanButton({ variant = "default", defaultBorrowerName }: { variant?: "default" | "outline"; defaultBorrowerName?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden />
        Add loan
      </Button>
      <LoanDialog open={open} onOpenChange={setOpen} defaultBorrowerName={defaultBorrowerName} />
    </>
  );
}
