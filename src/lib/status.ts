import { todayISO } from "./dates";

export type StoredStatus = "paid" | "unpaid";
export type DerivedStatus = "paid" | "unpaid" | "overdue";

/** Overdue is never stored: it is derived from unpaid + due date before today (Asia/Karachi). */
export function deriveStatus(
  status: StoredStatus,
  dueDate: string,
  today: string = todayISO(),
): DerivedStatus {
  if (status === "paid") return "paid";
  return dueDate < today ? "overdue" : "unpaid";
}

export const STATUS_LABEL: Record<DerivedStatus, string> = {
  paid: "Paid",
  unpaid: "Unpaid",
  overdue: "Overdue",
};

export type StatusSummary = { paid: number; unpaid: number; overdue: number; total: number };

export function emptySummary(): StatusSummary {
  return { paid: 0, unpaid: 0, overdue: 0, total: 0 };
}

export function addToSummary(summary: StatusSummary, status: DerivedStatus, amount: number) {
  summary[status] += amount;
  summary.total += amount;
  return summary;
}
