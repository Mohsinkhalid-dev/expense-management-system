import { z } from "zod";
import {
  dayOfMonthSchema,
  isoDateSchema,
  moneySchema,
  optionalIsoDateSchema,
  optionalText,
  requiredText,
  uuidSchema,
} from "./_common";

const optionalInt = (max: number) =>
  z
    .union([z.number().int().min(1).max(max), z.nan(), z.null()]).optional()
    .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : null));

export const committeeInputSchema = z.object({
  name: requiredText("Committee name"),
  monthlyContribution: moneySchema,
  totalMonths: optionalInt(120),
  membersCount: optionalInt(500),
  startDate: isoDateSchema,
  dueDay: dayOfMonthSchema,
  payoutDate: optionalIsoDateSchema,
  notes: optionalText(1000),
});
export type CommitteeInput = z.input<typeof committeeInputSchema>;
export type CommitteeValues = z.output<typeof committeeInputSchema>;

export const payCommitteeSchema = z.object({
  id: uuidSchema,
  paidOn: isoDateSchema,
  /** Optional: amount actually paid this month (defaults to the scheduled contribution). */
  amount: z
    .union([moneySchema, z.nan(), z.null()])
    .optional()
    .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : null)),
});
