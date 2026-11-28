import { ProgressBar } from "@/components/shared/progress-bar";

/** Fill colour by percentage (DESIGN §4.7): ≤ 69 brand · 70–89 warning · ≥ 90 overdue. Tokens only. */
export function utilisationColor(percent: number): string {
  if (percent >= 90) return "var(--destructive)";
  if (percent >= 70) return "var(--warning)";
  return "var(--accent-brand)";
}

export function UtilisationBar({
  percent,
  label,
  className,
}: {
  percent: number;
  label?: string;
  className?: string;
}) {
  return (
    <ProgressBar
      value={percent}
      color={utilisationColor(percent)}
      label={label ?? `${Math.round(percent)}% of credit limit used`}
      className={className}
    />
  );
}
