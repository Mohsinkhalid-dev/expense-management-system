/**
 * Per-payment email alerts: pure helpers shared by the cron, the actions and the UI.
 * Client-safe (no server imports).
 */
export const ALERT_KINDS = [
  "bill",
  "statement",
  "installment",
  "committee",
] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

export const ALERT_KIND_LABEL: Record<AlertKind, string> = {
  bill: "Bill",
  statement: "Card statement",
  installment: "Loan installment",
  committee: "Committee",
};

export const ALERT_STAGES = ["upcoming", "due", "overdue"] as const;
export type AlertStage = (typeof ALERT_STAGES)[number];

export const MAX_DAYS_BEFORE = 30;

export type AlertRule = {
  daysBefore: number;
  remindWhenOverdue: boolean;
  lastSentOn: string | null;
  lastStage: AlertStage | null;
};

/** "On the due date" / "1 day before" / "N days before". */
export function daysBeforeLabel(days: number): string {
  if (days === 0) return "On the due date";
  return days === 1 ? "1 day before" : `${days} days before`;
}

/**
 * Which email (if any) an enabled alert should send today for an unpaid item.
 * - upcoming: once, as soon as today is within `daysBefore` days of the due date
 * - due: once, on the due date (also covers an alert created on the due date itself)
 * - overdue: every day after the due date while `remindWhenOverdue` is on
 * Never more than one email per alert per day.
 */
export function planAlertStage(
  rule: AlertRule,
  daysLeft: number,
  today: string,
): AlertStage | null {
  if (rule.lastSentOn === today) return null;
  if (daysLeft < 0) return rule.remindWhenOverdue ? "overdue" : null;
  if (daysLeft === 0) return rule.lastStage === "due" ? null : "due";
  if (daysLeft <= rule.daysBefore && rule.lastStage === null) return "upcoming";
  return null;
}
