import {
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  format,
  getDaysInMonth,
  parseISO,
} from "date-fns";

/** All "today" logic in the app is anchored to Pakistan time. */
export const APP_TIMEZONE = "Asia/Karachi";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** ISO date (YYYY-MM-DD) for today in Asia/Karachi. Safe on UTC servers (Vercel). */
export function todayISO(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: APP_TIMEZONE });
}

export type Period = { month: number; year: number };

export function currentPeriod(): Period {
  const [year, month] = todayISO().split("-").map(Number);
  return { month, year };
}

/** Parse ?month=&year= style params with safe fallbacks to the current period. */
export function parsePeriod(
  monthParam: string | string[] | undefined,
  yearParam: string | string[] | undefined,
): Period {
  const now = currentPeriod();
  const m = Number(Array.isArray(monthParam) ? monthParam[0] : monthParam);
  const y = Number(Array.isArray(yearParam) ? yearParam[0] : yearParam);
  const month = Number.isInteger(m) && m >= 1 && m <= 12 ? m : now.month;
  const year = Number.isInteger(y) && y >= 2000 && y <= 2100 ? y : now.year;
  return { month, year };
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** First and last ISO dates of a month. */
export function monthRange({ month, year }: Period): {
  start: string;
  end: string;
} {
  const start = `${year}-${pad2(month)}-01`;
  const end = format(endOfMonth(parseISO(start)), "yyyy-MM-dd");
  return { start, end };
}

export function periodFromISO(iso: string): Period {
  const [year, month] = iso.split("-").map(Number);
  return { month, year };
}

export function periodLabel({ month, year }: Period): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function shiftPeriod({ month, year }: Period, delta: number): Period {
  const d = addMonths(new Date(year, month - 1, 1), delta);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
}

/**
 * ISO date for `day` in the given month; days beyond the month length clamp to the
 * last day (e.g. day 31 in February → 28/29).
 */
export function dateForDay({ month, year }: Period, day: number): string {
  const max = getDaysInMonth(new Date(year, month - 1, 1));
  return `${year}-${pad2(month)}-${pad2(Math.min(Math.max(day, 1), max))}`;
}

/** Calendar days from today (Asia/Karachi) until `iso`; negative when in the past. */
export function daysUntil(iso: string, today: string = todayISO()): number {
  return differenceInCalendarDays(parseISO(iso), parseISO(today));
}

export function formatDate(
  iso: string | null | undefined,
  pattern = "d MMM yyyy",
): string {
  if (!iso) return "—";
  return format(parseISO(iso), pattern);
}

/** "29 Nov 2026, 4:05 pm" in Pakistan time, for timestamps (activity log). */
export function formatDateTime(
  value: string | Date | null | undefined,
): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = parseISO(value);
  return !Number.isNaN(d.getTime()) && format(d, "yyyy-MM-dd") === value;
}

/** Human label for a due date relative to today: "Due in 3 days", "Due today", "2 days overdue". */
export function dueLabel(iso: string, today: string = todayISO()): string {
  const d = daysUntil(iso, today);
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  if (d > 1) return `Due in ${d} days`;
  if (d === -1) return "1 day overdue";
  return `${Math.abs(d)} days overdue`;
}

export function addDaysISO(iso: string, n: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return format(d, "yyyy-MM-dd");
}

/**
 * `n` months after the month of `iso`, on `day` of that month, clamped to the month length
 * (31 Jan + 1 month, day 31 → 28/29 Feb). Used for billing/due/installment day arithmetic.
 */
export function addMonthsClamped(iso: string, n: number, day: number): string {
  const base = parseISO(iso);
  const target = addMonths(new Date(base.getFullYear(), base.getMonth(), 1), n);
  return dateForDay(
    { month: target.getMonth() + 1, year: target.getFullYear() },
    day,
  );
}

/**
 * First date strictly after `from` whose day-of-month is `day` (clamped for short months).
 * Used to hang a payment due date off its statement date: with a statement on the 18th and a
 * due day of 6, the due date is the 6th of the *following* month, not the 6th already gone.
 */
export function nextDayAfter(iso: string, day: number): string {
  const sameMonth = dateForDay(periodFromISO(iso), day);
  return sameMonth > iso ? sameMonth : addMonthsClamped(iso, 1, day);
}

/** Day-of-month of `iso`, but 31 when `iso` is the last day of its month (so "end of month" survives copying). */
export function dayOfMonthOrEnd(iso: string): number {
  const d = parseISO(iso);
  return getDaysInMonth(d) === d.getDate() ? 31 : d.getDate();
}
