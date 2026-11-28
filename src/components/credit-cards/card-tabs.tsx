"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import type { CardDto, CardPaymentDto, StatementDto } from "@/lib/queries/credit-cards";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatementsList } from "./statements-list";
import { PaymentsList } from "./payments-list";
import { DocumentsList, type CardDocumentRow } from "./documents-list";
import { isCardTab, type CardTab } from "./format";

/**
 * Statements · Payments · Documents. All three datasets are already loaded, so switching is
 * instant; the URL (`?tab=`) is kept in sync through the native History API, which Next.js
 * integrates with the router without a server round trip.
 */
export function CardTabs({
  card,
  statements,
  payments,
  documents,
  today,
  initialTab,
}: {
  card: CardDto;
  statements: StatementDto[];
  payments: CardPaymentDto[];
  documents: CardDocumentRow[];
  today: string;
  initialTab: CardTab;
}) {
  const pathname = usePathname();
  // Follows `initialTab` when the server re-renders with a different URL (derived-state pattern).
  const [state, setState] = useState({ initial: initialTab, tab: initialTab });
  if (state.initial !== initialTab) setState({ initial: initialTab, tab: initialTab });
  const tab = state.initial === initialTab ? state.tab : initialTab;

  function onTabChange(value: string) {
    if (!isCardTab(value)) return;
    setState({ initial: initialTab, tab: value });
    window.history.replaceState(null, "", value === "statements" ? pathname : `${pathname}?tab=${value}`);
  }

  return (
    <Tabs value={tab} onValueChange={onTabChange} className="gap-4">
      <div className="-mx-4 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
        <TabsList variant="line" className="mb-1.5 w-max">
          <TabsTrigger value="statements" className="px-3">
            Statements <TabCount n={statements.length} />
          </TabsTrigger>
          <TabsTrigger value="payments" className="px-3">
            Payments <TabCount n={payments.length} />
          </TabsTrigger>
          <TabsTrigger value="documents" className="px-3">
            Documents <TabCount n={documents.length} />
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="statements">
        <StatementsList card={card} statements={statements} today={today} />
      </TabsContent>
      <TabsContent value="payments">
        <PaymentsList card={card} payments={payments} statements={statements} />
      </TabsContent>
      <TabsContent value="documents">
        <DocumentsList documents={documents} />
      </TabsContent>
    </Tabs>
  );
}

function TabCount({ n }: { n: number }) {
  if (n === 0) return null;
  return <span className="rounded-full bg-muted px-1.5 text-xs font-normal tabular-nums text-muted-foreground">{n}</span>;
}
