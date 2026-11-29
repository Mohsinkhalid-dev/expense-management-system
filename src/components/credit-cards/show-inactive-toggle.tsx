"use client";

import { useId, useTransition } from "react";
import { usePathname } from "next/navigation";
import { useProgressRouter } from "@/components/layout/navigation-progress";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** Bound to `?inactive=1`; the page decides what to query. */
export function ShowInactiveToggle({
  checked,
  className,
}: {
  checked: boolean;
  className?: string;
}) {
  const router = useProgressRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const id = useId();

  return (
    <div
      className={cn(
        "flex h-8 items-center gap-2",
        pending && "opacity-70",
        className,
      )}
    >
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={(next) =>
          startTransition(() =>
            router.replace(next ? `${pathname}?inactive=1` : pathname, {
              scroll: false,
            }),
          )
        }
      />
      <Label htmlFor={id} className="text-sm font-normal text-muted-foreground">
        Show inactive
      </Label>
    </div>
  );
}
