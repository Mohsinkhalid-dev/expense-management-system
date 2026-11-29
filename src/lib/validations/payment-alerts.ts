import { z } from "zod";
import { ALERT_KINDS, MAX_DAYS_BEFORE } from "@/lib/payment-alerts";
import { uuidSchema } from "./_common";

export const paymentAlertSchema = z.object({
  kind: z.enum(ALERT_KINDS),
  sourceId: uuidSchema,
  enabled: z.boolean(),
  daysBefore: z
    .number()
    .int("Enter whole days")
    .min(0, "Cannot be negative")
    .max(MAX_DAYS_BEFORE, `At most ${MAX_DAYS_BEFORE} days`),
  remindWhenOverdue: z.boolean(),
});
export type PaymentAlertInput = z.input<typeof paymentAlertSchema>;
