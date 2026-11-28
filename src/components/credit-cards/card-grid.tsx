"use client";

import { useState } from "react";
import type { CardDto } from "@/lib/queries/credit-cards";
import { CardTile } from "./card-tile";
import { CardDialog } from "./card-dialog";

/** Active cards in a grid, inactive ones (when requested) in a labelled group below. */
export function CardGrid({ cards, defaultCardholderName }: { cards: CardDto[]; defaultCardholderName?: string }) {
  const [editing, setEditing] = useState<CardDto | null>(null);
  const active = cards.filter((c) => c.isActive);
  const inactive = cards.filter((c) => !c.isActive);

  return (
    <>
      {active.length > 0 ? (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3" aria-label="Active cards">
          {active.map((card) => (
            <li key={card.id}>
              <CardTile card={card} onEdit={() => setEditing(card)} />
            </li>
          ))}
        </ul>
      ) : null}

      {inactive.length > 0 ? (
        <section aria-labelledby="inactive-cards-heading" className="space-y-3">
          <h2 id="inactive-cards-heading" className="text-sm font-medium text-muted-foreground">
            Inactive cards ({inactive.length})
          </h2>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
            {inactive.map((card) => (
              <li key={card.id}>
                <CardTile card={card} onEdit={() => setEditing(card)} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <CardDialog
        open={Boolean(editing)}
        onOpenChange={(o) => !o && setEditing(null)}
        initial={editing}
        defaultCardholderName={defaultCardholderName}
      />
    </>
  );
}
