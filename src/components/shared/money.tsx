import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/money";

export function Money({
  value,
  signed = false,
  compact = false,
  tone = "auto",
  owed = false,
  className,
}: {
  value: number | null | undefined;
  signed?: boolean;
  compact?: boolean;
  /** auto: negative → red, positive with signed → green; neutral: inherit colour. */
  tone?: "auto" | "neutral" | "positive" | "negative";
  /** Money the user owes (card outstanding): shown as a negative, red amount; zero stays plain. */
  owed?: boolean;
  className?: string;
}) {
  const raw = Number(value ?? 0);
  const n = owed && raw > 0 ? -raw : raw;
  if (owed && raw > 0) tone = "negative";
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
