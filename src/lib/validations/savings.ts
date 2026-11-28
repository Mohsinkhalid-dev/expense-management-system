import { z } from "zod";
import { isoDateSchema, moneySchema, optionalIsoDateSchema, optionalText, requiredText, uuidSchema } from "./_common";

export const savingsGoalInputSchema = z.object({
  name: requiredText("Goal name"),
  targetAmount: moneySchema,
  deadline: optionalIsoDateSchema,
  color: optionalText(20),
  notes: optionalText(1000),
});
export type SavingsGoalInput = z.input<typeof savingsGoalInputSchema>;
export type SavingsGoalValues = z.output<typeof savingsGoalInputSchema>;

export const contributionInputSchema = z.object({
  goalId: uuidSchema,
  kind: z.enum(["deposit", "withdrawal"]),
  amount: moneySchema,
  date: isoDateSchema,
  notes: optionalText(500),
});
export type ContributionInput = z.input<typeof contributionInputSchema>;
export type ContributionValues = z.output<typeof contributionInputSchema>;
