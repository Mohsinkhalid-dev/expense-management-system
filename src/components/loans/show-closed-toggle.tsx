"use client";

import { useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useProgressRouter } from "@/components/layout/navigation-progress";
import { Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** "Show closed" switch bound to `?closed=1` so the server re-queries with closed loans included. */
export function ShowClosedToggle({
  checked,
  className,
}: {
  checked: boolean;
  className?: string;
}) {
  const router = useProgressRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function toggle(next: boolean) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set("closed", "1");
    else params.delete("closed");
    const query = params.toString();
    startTransition(() =>
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      }),
    );
  }

  return (
    <div
      className={cn(
        "flex h-8 items-center gap-2",
        pending && "opacity-70",
        className,
      )}
    >
      <Switch
        id="show-closed-loans"
        checked={checked}
        onCheckedChange={toggle}
        disabled={pending}
      />
      <Label
        htmlFor="show-closed-loans"
        className="text-sm font-normal text-muted-foreground"
      >
        Show closed
      </Label>
      {pending ? (
        <Loader2
          className="size-4 animate-spin text-muted-foreground"
          aria-hidden
        />
      ) : null}
    </div>
  );
}
