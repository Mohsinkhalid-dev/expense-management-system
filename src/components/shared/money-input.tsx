"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Amount field. Keeps the form value as a number (NaN when empty) so zod can validate it,
 * while the user sees a plain numeric input with a "Rs" prefix.
 */
export const MoneyInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
    value: number | null | undefined;
    onChange: (value: number) => void;
    prefix?: string;
  }
>(function MoneyInput({ value, onChange, prefix = "Rs", className, ...props }, ref) {
  const display = value === null || value === undefined || Number.isNaN(value) ? "" : String(value);
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
        {prefix}
      </span>
      <Input
        ref={ref}
        type="number"
        inputMode="decimal"
        step="0.01"
        min={0}
        value={display}
        onChange={(e) => onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))}
        className={cn("pl-10 tabular-nums", className)}
        {...props}
      />
    </div>
  );
});
