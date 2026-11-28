"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Input with a leading icon (email, name, code, …) — mirrors MoneyInput's prefix pattern. */
export const IconInput = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<typeof Input> & { icon: LucideIcon }
>(function IconInput({ icon: Icon, className, ...props }, ref) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input ref={ref} className={cn("pl-9", className)} {...props} />
    </div>
  );
});
