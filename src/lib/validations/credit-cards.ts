import { z } from "zod";
import { BANK_CODES } from "@/lib/banks";
import {
  dayOfMonthSchema,
  isoDateSchema,
  moneySchema,
  monthSchema,
  nonNegativeMoneySchema,
  optionalText,
  requiredText,
  uuidSchema,
  yearSchema,
} from "./_common";

export const creditCardInputSchema = z.object({
  bankCode: z.enum(BANK_CODES, { error: "Select a bank" }),
  lastFour: z
    .string({ error: "Enter the last 4 digits" })
    .regex(/^\d{4}$/, "Enter exactly 4 digits"),
  cardholderName: requiredText("Cardholder name"),
  creditLimit: moneySchema,
  outstandingBalance: nonNegativeMoneySchema,
  billingDay: dayOfMonthSchema,
  dueDay: dayOfMonthSchema,
  annualFee: nonNegativeMoneySchema,
  marketFeePercent: z
    .number({ error: "Enter the market fee percentage" })
    .min(1, "Fee must be between 1% and 5%")
    .max(5, "Fee must be between 1% and 5%"),
  isActive: z.boolean(),
  notes: optionalText(1000),
});
export type CreditCardInput = z.input<typeof creditCardInputSchema>;
export type CreditCardValues = z.output<typeof creditCardInputSchema>;

export const statementInputSchema = z.object({
  cardId: uuidSchema,
  periodMonth: monthSchema,
  periodYear: yearSchema,
  statementDate: isoDateSchema,
  dueDate: isoDateSchema,
  totalDue: nonNegativeMoneySchema,
  minimumDue: z
    .union([nonNegativeMoneySchema, z.nan(), z.null()]).optional()
    .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : null)),
  /** When true (default), the card's outstanding balance is set to totalDue − payments on this statement. */
  syncOutstanding: z.boolean(),
  notes: optionalText(1000),
});
export type StatementInput = z.input<typeof statementInputSchema>;
export type StatementValues = z.output<typeof statementInputSchema>;

export const PAYMENT_METHODS = ["bank_transfer", "market", "cash", "other"] as const;
export const PAYMENT_METHOD_LABEL: Record<(typeof PAYMENT_METHODS)[number], string> = {
  bank_transfer: "Bank transfer / app",
  market: "Market agent (fee applies)",
  cash: "Cash at branch",
  other: "Other",
};

export const cardPaymentInputSchema = z.object({
  cardId: uuidSchema,
  statementId: z
    .union([uuidSchema, z.literal(""), z.null()]).optional()
    .transform((v) => (v ? v : null)),
  amount: moneySchema,
  paymentDate: isoDateSchema,
  method: z.enum(PAYMENT_METHODS),
  /** Optional override of the card's market fee % for this payment (1–5). Ignored unless method = market. */
  feePercent: z
    .union([z.number().min(1, "Fee must be between 1% and 5%").max(5, "Fee must be between 1% and 5%"), z.nan(), z.null()])
    .optional()
    .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : null)),
  notes: optionalText(1000),
});
export type CardPaymentInput = z.input<typeof cardPaymentInputSchema>;
export type CardPaymentValues = z.output<typeof cardPaymentInputSchema>;

export const MAX_PDF_BYTES = 10 * 1024 * 1024;

/** Step 1 of the upload flow: server validates and returns a signed upload target. */
export const uploadTargetSchema = z.object({
  statementId: uuidSchema,
  fileName: z.string().trim().min(1).max(200),
  sizeBytes: z.number().int().positive().max(MAX_PDF_BYTES, "PDF must be 10 MB or smaller"),
  mimeType: z.literal("application/pdf", { error: "Only PDF files are accepted" }),
});
export type UploadTargetInput = z.input<typeof uploadTargetSchema>;

/** Step 3: after the browser uploaded to Storage, record the document row. */
export const confirmDocumentSchema = z.object({
  statementId: uuidSchema,
  storagePath: z.string().min(1).max(500),
  fileName: z.string().trim().min(1).max(200),
  sizeBytes: z.number().int().positive().max(MAX_PDF_BYTES),
});
export type ConfirmDocumentInput = z.input<typeof confirmDocumentSchema>;
