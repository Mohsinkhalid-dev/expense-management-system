import { dateForDay, formatDate, type Period } from "@/lib/dates";
import type { CommitteePaymentDto } from "@/lib/queries/committees";

/** "Nov 2026" for a period. */
export function monthLabel(period: Period): string {
  return formatDate(dateForDay(period, 1), "MMM yyyy");
}

export function paymentPeriod(p: Pick<CommitteePaymentDto, "periodMonth" | "periodYear">): Period {
  return { month: p.periodMonth, year: p.periodYear };
}

/** 1 → "1st", 2 → "2nd", 11 → "11th", 22 → "22nd". */
export function ordinal(n: number): string {
  const suffixes = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${suffixes[(v - 20) % 10] ?? suffixes[v] ?? suffixes[0]}`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
