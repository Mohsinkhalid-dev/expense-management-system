import { cn } from "@/lib/utils";

/** Thin progress bar with an optional colour; value is 0–100. */
export function ProgressBar({
  value,
  color,
  className,
  trackClassName,
  label,
}: {
  value: number;
  color?: string;
  className?: string;
  trackClassName?: string;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", trackClassName, className)}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none"
        style={{ width: `${pct}%`, backgroundColor: color }}
      />
    </div>
  );
}
