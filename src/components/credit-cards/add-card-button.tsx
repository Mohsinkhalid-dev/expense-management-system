"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardDialog } from "./card-dialog";

export function AddCardButton({ defaultCardholderName, className }: { defaultCardholderName?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} className={className}>
        <Plus className="size-4" aria-hidden />
        Add card
      </Button>
      <CardDialog open={open} onOpenChange={setOpen} defaultCardholderName={defaultCardholderName} />
    </>
  );
}
