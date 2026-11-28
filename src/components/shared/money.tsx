import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/money";

export function Money({
  value,
  signed = false,
  compact = false,
  tone = "auto",
  className,
}: {
  value: number | null | undefined;
  signed?: boolean;
  compact?: boolean;
  /** auto: negative → red, positive with signed → green; neutral: inherit colour. */
  tone?: "auto" | "neutral" | "positive" | "negative";
  className?: string;
}) {
  const n = Number(value ?? 0);
  const toneClass =
    tone === "neutral"
      ? ""
      : tone === "positive" || (tone === "auto" && signed && n > 0)
        ? "text-money-positive"
        : tone === "negative" || (tone === "auto" && n < 0)
          ? "text-money-negative"
          : "";
  return (
    <span className={cn("tabular-nums", toneClass, className)}>
      {formatMoney(n, { signed, compact })}
    </span>
  );
}
