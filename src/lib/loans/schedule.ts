import { addMonthsClamped } from "@/lib/dates";
import { round2 } from "@/lib/money";
import { ActionError } from "@/lib/actions/_shared";

export type ScheduleRow = { installmentNo: number; dueDate: string; amount: number };

/**
 * Builds installment rows so that Σ amount = `payable`. `count` defaults to
 * ceil(payable / installment); the last row carries the remainder. If the installment day has
 * already passed in the start month, the first due date rolls to the next month.
 * `firstNo` / `monthOffset` let updateLoan regenerate only the unpaid tail.
 * Pure helper (not a Server Action); throws ActionError on impossible input.
 */
export function buildSchedule(opts: {
  payable: number;
  installment: number;
  count: number | null;
  startDate: string;
  day: number;
  firstNo?: number;
  monthOffset?: number;
}): ScheduleRow[] {
  const firstNo = opts.firstNo ?? 1;
  const monthOffset = opts.monthOffset ?? 0;
  const count = opts.count ?? Math.max(1, Math.ceil(opts.payable / opts.installment));
  if (count < 1) throw new ActionError("At least one installment is required.");
  if (count > 600) throw new ActionError("A loan cannot have more than 600 installments.", { totalInstallments: ["Too many installments"] });
  const regular = round2(opts.installment);
  const lastAmount = round2(opts.payable - regular * (count - 1));
  if (lastAmount <= 0) {
    throw new ActionError("Installment × number of installments exceeds the total payable. Reduce one of them.", {
      totalInstallments: ["Too many installments for the total payable"],
    });
  }
  const rollover = addMonthsClamped(opts.startDate, 0, opts.day) < opts.startDate ? 1 : 0;
  const rows: ScheduleRow[] = [];
  for (let i = 0; i < count; i++) {
    rows.push({
      installmentNo: firstNo + i,
      dueDate: addMonthsClamped(opts.startDate, monthOffset + rollover + i, opts.day),
      amount: i === count - 1 ? lastAmount : regular,
    });
  }
  return rows;
}
