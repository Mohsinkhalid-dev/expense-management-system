"use client";

import { useState } from "react";
import { useProgressRouter } from "@/components/layout/navigation-progress";
import { FileText, HandCoins } from "lucide-react";
import type { CardDto, StatementDto } from "@/lib/queries/credit-cards";
import { Button } from "@/components/ui/button";
import { CardActionsMenu } from "./card-actions-menu";
import { CardDialog } from "./card-dialog";
import { StatementDialog } from "./statement-dialog";
import { PaymentDialog } from "./payment-dialog";

/** Header buttons of the card detail page: Add statement · Record payment · ⋯ (Edit / Deactivate / Delete). */
export function CardDetailActions({
  card,
  statements,
}: {
  card: CardDto;
  statements: StatementDto[];
}) {
  const router = useProgressRouter();
  const [statementOpen, setStatementOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  return (
    <>
      <Button variant="outline" onClick={() => setStatementOpen(true)}>
        <FileText className="size-4" aria-hidden />
        Add statement
      </Button>
      <Button onClick={() => setPaymentOpen(true)}>
        <HandCoins className="size-4" aria-hidden />
        Record payment
      </Button>
      <CardActionsMenu
        card={card}
        onEdit={() => setEditOpen(true)}
        afterDelete={() => router.push("/credit-cards")}
        variant="outline"
      />

      <StatementDialog
        open={statementOpen}
        onOpenChange={setStatementOpen}
        card={card}
      />
      <PaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        card={card}
        statements={statements}
      />
      <CardDialog open={editOpen} onOpenChange={setEditOpen} initial={card} />
    </>
  );
}
