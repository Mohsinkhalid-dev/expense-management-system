import { z } from "zod";
import { optionalText } from "./_common";

export const profileSettingsSchema = z.object({
  displayName: optionalText(80),
  reminderDays: z.number({ error: "Enter days" }).int().min(0).max(30),
  emailReminders: z.boolean(),
});
export type ProfileSettingsInput = z.input<typeof profileSettingsSchema>;

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  kind: z.enum(["income", "expense"]),
  parentId: z
    .union([z.string().uuid(), z.literal(""), z.null()]).optional()
    .transform((v) => (v ? v : null)),
});
