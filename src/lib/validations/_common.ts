import { z } from "zod";
import { isValidISODate } from "@/lib/dates";

/** Positive PKR amount (number already parsed by the form via valueAsNumber / MoneyInput). */
export const moneySchema = z
  .number({ error: "Enter an amount" })
  .positive("Amount must be greater than 0")
  .max(999_999_999_999, "Amount is too large");

/** Non-negative PKR amount (e.g. outstanding balance, annual fee). */
export const nonNegativeMoneySchema = z
  .number({ error: "Enter an amount" })
  .min(0, "Amount cannot be negative")
  .max(999_999_999_999, "Amount is too large");

export const isoDateSchema = z
  .string({ error: "Enter a date" })
  .refine(isValidISODate, "Enter a valid date (YYYY-MM-DD)");

export const optionalIsoDateSchema = z
  .union([isoDateSchema, z.literal(""), z.null()]).optional()
  .transform((v) => (v ? v : null));

export const uuidSchema = z.string().uuid("Invalid id");

/** Optional free text: "", null and undefined all become null. Accepts null on input so
 *  transformed form output can be passed straight back into an action. */
export const optionalText = (max = 500) =>
  z
    .union([z.string().trim().max(max, `Must be ${max} characters or fewer`), z.null()]).optional()
    .transform((v) => (v ? v : null));

export const requiredText = (label: string, max = 120) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

export const dayOfMonthSchema = z
  .number({ error: "Enter a day of the month" })
  .int("Enter a whole number")
  .min(1, "Day must be between 1 and 31")
  .max(31, "Day must be between 1 and 31");

export const monthSchema = z.number().int().min(1).max(12);
export const yearSchema = z.number().int().min(2000).max(2100);
export const periodSchema = z.object({ month: monthSchema, year: yearSchema });

export const paymentStatusSchema = z.enum(["paid", "unpaid"]);
