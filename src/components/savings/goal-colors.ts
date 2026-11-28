/**
 * Goal colours are the validated chart tokens (DESIGN §2.2, §5.12) so they flip with the theme.
 * The stored value is the CSS variable reference itself, e.g. "var(--chart-6)".
 */
export const GOAL_COLORS = [
  { value: "var(--chart-1)", label: "Blue" },
  { value: "var(--chart-2)", label: "Orange" },
  { value: "var(--chart-3)", label: "Teal" },
  { value: "var(--chart-4)", label: "Amber" },
  { value: "var(--chart-5)", label: "Pink" },
  { value: "var(--chart-6)", label: "Green" },
  { value: "var(--chart-7)", label: "Purple" },
  { value: "var(--chart-8)", label: "Red" },
] as const;

export const DEFAULT_GOAL_COLOR = "var(--chart-6)";

export function goalColor(color: string | null | undefined): string {
  return color || DEFAULT_GOAL_COLOR;
}
