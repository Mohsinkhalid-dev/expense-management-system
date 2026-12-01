import type { CardDto } from "@/lib/queries/credit-cards";
import type { PAYMENT_METHODS } from "@/lib/validations/credit-cards";
import { dateForDay, formatDate } from "@/lib/dates";
import { round2 } from "@/lib/money";

/** Route ids are validated before they reach Postgres (an invalid uuid cast would throw). */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const CARD_TABS = ["statements", "payments", "documents"] as const;
export type CardTab = (typeof CARD_TABS)[number];

export function isCardTab(value: unknown): value is CardTab {
  return typeof value === "string" && (CARD_TABS as readonly string[]).includes(value);
}

/** Badge for a statement: a paid statement settled through a market agent reads "Agent paid". */
export function statementBadge(s: { derivedStatus: "paid" | "unpaid" | "overdue"; paidViaAgent: boolean }): "paid" | "agent_paid" | "unpaid" | "overdue" {
  return s.derivedStatus === "paid" && s.paidViaAgent ? "agent_paid" : s.derivedStatus;
}

/** "HBL •••• 1234" — never more than the last four digits (US4.1 AC5). */
export function cardTitle(card: Pick<CardDto, "bankShortName" | "lastFour">): string {
  return `${card.bankShortName} •••• ${card.lastFour}`;
}

/** "Nov 2026" — the short period label used in every statement list and select. */
export function periodShort(month: number, year: number): string {
  return formatDate(dateForDay({ month, year }, 1), "MMM yyyy");
}

/** `listPayments` labels statements as "MM/YYYY"; render them like every other period. */
export function statementLabelShort(label: string | null): string | null {
  if (!label) return null;
  const [month, year] = label.split("/").map(Number);
  return Number.isInteger(month) && Number.isInteger(year) ? periodShort(month, year) : label;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinal(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

/**
 * Real utilisation, which may exceed 100% (US4.2 AC2) — fees and interest post on top of the
 * limit, so the balance owed is not capped at it. The caption shows this number; the bar clamps
 * its fill at 100% on its own.
 */
export function utilisationPercent(card: Pick<CardDto, "creditLimit" | "outstandingBalance">): number {
  return card.creditLimit > 0 ? round2((card.outstandingBalance / card.creditLimit) * 100) : 0;
}

/** Short method labels for badges and table cells; the form uses `PAYMENT_METHOD_LABEL`. */
export const METHOD_SHORT_LABEL: Record<(typeof PAYMENT_METHODS)[number], string> = {
  bank_transfer: "Bank transfer",
  market: "Market",
  cash: "Cash",
  other: "Other",
};
