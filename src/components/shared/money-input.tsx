"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Amount field. Keeps the form value as a number (NaN when empty) so zod can validate it,
 * while the user sees a plain numeric input with a "Rs" prefix. The prefix and the input share
 * one bordered box, so they always sit on the same line whatever height the input ends up with.
 */
export const MoneyInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.ComponentProps<"input">, "value" | "onChange" | "type"> & {
    value: number | null | undefined;
    onChange: (value: number) => void;
    prefix?: string;
  }
>(function MoneyInput({ value, onChange, prefix = "Rs", className, ...props }, ref) {
  const display = value === null || value === undefined || Number.isNaN(value) ? "" : String(value);
  return (
    <div
      className={cn(
        "flex min-h-8 w-full min-w-0 items-center rounded-lg border border-input bg-transparent transition-colors focus-within:border-ring has-[input[aria-invalid=true]]:border-destructive has-[input:disabled]:opacity-50 dark:bg-input/30",
        className,
      )}
    >
      <span className="shrink-0 pr-1.5 pl-2.5 text-sm text-muted-foreground select-none" aria-hidden>
        {prefix}
      </span>
      <input
        ref={ref}
        type="number"
        inputMode="decimal"
        step="0.01"
        min={0}
        value={display}
        onChange={(e) => onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))}
        className="h-8 min-w-0 flex-1 bg-transparent pr-2.5 text-base tabular-nums outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed md:text-sm"
        {...props}
      />
    </div>
  );
});
