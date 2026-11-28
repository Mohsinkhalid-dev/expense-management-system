import { z } from "zod";
import { isoDateSchema, moneySchema, optionalText, uuidSchema } from "./_common";

export const transactionInputSchema = z.object({
  type: z.enum(["income", "expense"]),
  categoryId: uuidSchema,
  amount: moneySchema,
  date: isoDateSchema,
  description: optionalText(200),
  notes: optionalText(1000),
});
export type TransactionInput = z.input<typeof transactionInputSchema>;
export type TransactionValues = z.output<typeof transactionInputSchema>;
