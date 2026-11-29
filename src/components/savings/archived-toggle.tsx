"use client";

import { useId, useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useProgressRouter } from "@/components/layout/navigation-progress";
import { Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** "Show archived" switch bound to ?archived=1; keeps the month/year params intact. */
export function ArchivedToggle({ checked }: { checked: boolean }) {
  const id = useId();
  const router = useProgressRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function onChange(next: boolean) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set("archived", "1");
    else params.delete("archived");
    const query = params.toString();
    startTransition(() =>
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }),
    );
  }

  return (
    <div className={cn("flex items-center gap-2", pending && "opacity-70")}>
      {pending ? (
        <Loader2
          className="size-4 animate-spin text-muted-foreground"
          aria-hidden
        />
      ) : null}
      <Label htmlFor={id} className="text-sm font-normal text-muted-foreground">
        Show archived
      </Label>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={pending}
      />
    </div>
  );
}
