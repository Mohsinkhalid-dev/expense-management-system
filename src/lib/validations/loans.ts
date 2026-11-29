import { z } from "zod";
import { LENDER_CODES } from "@/lib/banks";
import {
  dayOfMonthSchema,
  isoDateSchema,
  moneySchema,
  nonNegativeMoneySchema,
  optionalText,
  requiredText,
  uuidSchema,
} from "./_common";

export const LOAN_TYPES = ["bank", "personal", "other"] as const;
export const LOAN_TYPE_LABEL: Record<(typeof LOAN_TYPES)[number], string> = {
  bank: "Bank loan",
  personal: "Personal loan",
  other: "Other installment",
};

/**
 * totalInstallments may be left blank in the form; the action derives
 * ceil(totalPayable / installmentAmount) and makes the last installment the remainder.
 */
export const loanInputSchema = z
  .object({
    lenderName: requiredText("Lender name"),
    loanType: z.enum(LOAN_TYPES),
    bankCode: z
      .enum(LENDER_CODES)
      .nullable()
      .optional()
      .transform((v) => v ?? null),
    borrowerName: optionalText(80),
    title: optionalText(120),
    principalAmount: moneySchema,
    /** Down payment paid up front (installment purchases); blank means none. */
    advanceAmount: z
      .union([nonNegativeMoneySchema, z.nan(), z.null()])
      .optional()
      .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : 0)),
    totalPayable: moneySchema,
    installmentAmount: moneySchema,
    installmentDay: dayOfMonthSchema,
    startDate: isoDateSchema,
    totalInstallments: z
      .union([
        z.number().int("Enter a whole number").min(1).max(600),
        z.nan(),
        z.null(),
      ])
      .optional()
      .transform((v) =>
        typeof v === "number" && Number.isFinite(v) ? v : null,
      ),
    notes: optionalText(1000),
  })
  .refine((v) => v.installmentAmount <= v.totalPayable, {
    path: ["installmentAmount"],
    message: "Installment cannot exceed the total payable",
  });
export type LoanInput = z.input<typeof loanInputSchema>;
export type LoanValues = z.output<typeof loanInputSchema>;

/** Early settlement: one payment that clears every unpaid installment (amount may include a rebate or penalty). */
export const settleLoanSchema = z.object({
  id: uuidSchema,
  paidOn: isoDateSchema,
  amount: moneySchema,
  notes: optionalText(500),
});
export type SettleLoanInput = z.input<typeof settleLoanSchema>;

export const payInstallmentSchema = z.object({
  id: uuidSchema,
  paidOn: isoDateSchema,
  paidAmount: moneySchema,
});
export type PayInstallmentInput = z.input<typeof payInstallmentSchema>;
