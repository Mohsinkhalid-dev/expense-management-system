"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { setCardActive } from "@/lib/actions/credit-cards";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function InactiveCardBanner({ cardId }: { cardId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function activate() {
    startTransition(async () => {
      const result = await setCardActive(cardId, true);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Card activated");
      router.refresh();
    });
  }

  return (
    <Alert>
      <Archive aria-hidden />
      <AlertTitle>This card is inactive</AlertTitle>
      <AlertDescription>It is excluded from totals and the dashboard. Statements and payments can still be viewed and recorded.</AlertDescription>
      <AlertAction>
        <Button size="sm" variant="outline" onClick={activate} disabled={pending} aria-busy={pending}>
          {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
          Activate
        </Button>
      </AlertAction>
    </Alert>
  );
}
