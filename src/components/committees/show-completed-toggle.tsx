"use client";

import { useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useProgressRouter } from "@/components/layout/navigation-progress";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** "Show completed" switch bound to ?completed=1 in the URL. */
export function ShowCompletedToggle({ checked }: { checked: boolean }) {
  const router = useProgressRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function onCheckedChange(next: boolean) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set("completed", "1");
    else params.delete("completed");
    const query = params.toString();
    startTransition(() =>
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }),
    );
  }

  return (
    <div
      className={cn("flex h-8 items-center gap-2", pending && "opacity-70")}
      aria-busy={pending}
    >
      <Switch
        id="show-completed"
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
      <Label
        htmlFor="show-completed"
        className="text-sm font-normal text-muted-foreground"
      >
        Show completed
      </Label>
    </div>
  );
}
