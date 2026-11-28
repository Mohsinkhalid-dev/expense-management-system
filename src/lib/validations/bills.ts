import { z } from "zod";
import {
  isoDateSchema,
  moneySchema,
  monthSchema,
  optionalIsoDateSchema,
  optionalText,
  requiredText,
  uuidSchema,
  yearSchema,
} from "./_common";

export const billInputSchema = z.object({
  categoryId: uuidSchema,
  title: requiredText("Title"),
  provider: optionalText(120),
  amount: moneySchema,
  billingDate: optionalIsoDateSchema,
  dueDate: isoDateSchema,
  periodMonth: monthSchema,
  periodYear: yearSchema,
  isRecurring: z.boolean(),
  notes: optionalText(1000),
}).refine((v) => !v.billingDate || v.billingDate <= v.dueDate, {
  path: ["dueDate"],
  message: "Due date must be on or after the billing date",
});
export type BillInput = z.input<typeof billInputSchema>;
export type BillValues = z.output<typeof billInputSchema>;

export const payBillSchema = z.object({
  id: uuidSchema,
  paidOn: isoDateSchema,
  paidAmount: moneySchema,
});
export type PayBillInput = z.input<typeof payBillSchema>;
