"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

/** Integer/decimal input whose form value is a number (NaN when empty). */
export const NumberInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
    value: number | null | undefined;
    onChange: (value: number) => void;
  }
>(function NumberInput({ value, onChange, ...props }, ref) {
  const display = value === null || value === undefined || Number.isNaN(value) ? "" : String(value);
  return (
    <Input
      ref={ref}
      type="number"
      inputMode="numeric"
      value={display}
      onChange={(e) => onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))}
      {...props}
    />
  );
});
