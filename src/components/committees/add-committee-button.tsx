"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CommitteeDialog } from "./committee-dialog";

export function AddCommitteeButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden />
        Add committee
      </Button>
      <CommitteeDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
