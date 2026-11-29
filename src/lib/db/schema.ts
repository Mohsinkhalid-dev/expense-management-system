import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

export const transactionTypeEnum = pgEnum("transaction_type", [
  "income",
  "expense",
]);
export const paymentStatusEnum = pgEnum("payment_status", ["unpaid", "paid"]);
export const loanTypeEnum = pgEnum("loan_type", ["bank", "personal", "other"]);
export const paymentMethodEnum = pgEnum("payment_method", [
  "bank_transfer",
  "market",
  "cash",
  "other",
]);

export type TransactionType = (typeof transactionTypeEnum.enumValues)[number];
export type PaymentStatus = (typeof paymentStatusEnum.enumValues)[number];
export type LoanType = (typeof loanTypeEnum.enumValues)[number];
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];

/* ------------------------------------------------------------------ */
/* Custom column types                                                 */
/* ------------------------------------------------------------------ */

/** PKR amount stored as numeric(14,2); exposed to the app as a JS number.
 *  NOTE: aggregates (sum/avg) bypass this type — always `.mapWith(Number)` them. */
export const money = customType<{ data: number; driverData: string }>({
  dataType: () => "numeric(14,2)",
  fromDriver: (value) => Number(value),
  toDriver: (value) => value.toFixed(2),
});

/** Percentage stored as numeric(5,2); exposed as a JS number (e.g. 2.5). */
export const percent = customType<{ data: number; driverData: string }>({
  dataType: () => "numeric(5,2)",
  fromDriver: (value) => Number(value),
  toDriver: (value) => value.toFixed(2),
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

const userRef = () =>
  uuid("user_id")
    .notNull()
    .references(() => profiles.id, { onDelete: "cascade" });

/* ------------------------------------------------------------------ */
/* Profiles                                                            */
/* ------------------------------------------------------------------ */

export type ProfileSettings = {
  /** Days before a due date to start reminding. Default 3. */
  reminderDays?: number;
  /** Send email digests (requires RESEND_API_KEY on the server). */
  emailReminders?: boolean;
};

export const profiles = pgTable("profiles", {
  /** Equals auth.users.id */
  id: uuid("id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  displayName: text("display_name"),
  currency: text("currency").notNull().default("PKR"),
  settings: jsonb("settings").$type<ProfileSettings>().notNull().default({}),
  /** Set by the daily cron so a retried run never sends twice. */
  lastReminderSentOn: date("last_reminder_sent_on", { mode: "string" }),
  ...timestamps,
}).enableRLS();

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    parentId: uuid("parent_id").references((): AnyPgColumn => categories.id, {
      onDelete: "restrict",
    }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    kind: transactionTypeEnum("kind").notNull(),
    icon: text("icon"),
    color: text("color"),
    isSystem: boolean("is_system").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("categories_user_slug_uq").on(t.userId, t.slug),
    index("categories_user_idx").on(t.userId),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Transactions (every income and every expense ends up here)          */
/* ------------------------------------------------------------------ */

export const TRANSACTION_SOURCE_TYPES = [
  "bill",
  "credit_card_payment",
  "loan_installment",
  "committee_payment",
  "savings_contribution",
] as const;
export type TransactionSourceType = (typeof TRANSACTION_SOURCE_TYPES)[number];

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    type: transactionTypeEnum("type").notNull(),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    amount: money("amount").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    description: text("description"),
    notes: text("notes"),
    /** Set when the transaction was created by a payment flow; such rows are read-only in the UI. */
    sourceType: text("source_type").$type<TransactionSourceType>(),
    sourceId: uuid("source_id"),
    ...timestamps,
  },
  (t) => [
    index("transactions_user_date_idx").on(t.userId, t.date),
    index("transactions_user_type_date_idx").on(t.userId, t.type, t.date),
    index("transactions_user_category_idx").on(t.userId, t.categoryId),
    uniqueIndex("transactions_source_uq")
      .on(t.sourceType, t.sourceId)
      .where(sql`source_id is not null`),
    check("transactions_amount_positive", sql`${t.amount} > 0`),
    check(
      "transactions_source_type_valid",
      sql`${t.sourceType} is null or ${t.sourceType} in ('bill','credit_card_payment','loan_installment','committee_payment','savings_contribution')`,
    ),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Bills: rent, home internet, mobile package (one row per month)      */
/* ------------------------------------------------------------------ */

export const bills = pgTable(
  "bills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    provider: text("provider"),
    amount: money("amount").notNull(),
    billingDate: date("billing_date", { mode: "string" }),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    periodMonth: integer("period_month").notNull(),
    periodYear: integer("period_year").notNull(),
    status: paymentStatusEnum("status").notNull().default("unpaid"),
    paidOn: date("paid_on", { mode: "string" }),
    paidAmount: money("paid_amount"),
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),
    isRecurring: boolean("is_recurring").notNull().default(true),
    copiedFromId: uuid("copied_from_id").references(
      (): AnyPgColumn => bills.id,
      { onDelete: "set null" },
    ),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    index("bills_user_status_due_idx").on(t.userId, t.status, t.dueDate),
    index("bills_user_period_idx").on(t.userId, t.periodYear, t.periodMonth),
    check("bills_amount_positive", sql`${t.amount} > 0`),
    check("bills_period_month_range", sql`${t.periodMonth} between 1 and 12`),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Credit cards                                                        */
/* ------------------------------------------------------------------ */

export const creditCards = pgTable(
  "credit_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    /** Key into src/lib/banks.ts */
    bankCode: text("bank_code").notNull(),
    lastFour: varchar("last_four", { length: 4 }).notNull(),
    /** visa | mastercard | other — detected in the browser from the number, which is never stored. */
    cardNetwork: text("card_network"),
    expiryMonth: integer("expiry_month"),
    expiryYear: integer("expiry_year"),
    cardholderName: text("cardholder_name").notNull(),
    creditLimit: money("credit_limit").notNull(),
    /** User-maintained cache: set by statements, reduced by payments (SQL arithmetic only). */
    outstandingBalance: money("outstanding_balance").notNull().default(0),
    billingDay: integer("billing_day").notNull(),
    dueDay: integer("due_day").notNull(),
    annualFee: money("annual_fee").notNull().default(0),
    /** Month (1–12) whose statement carries the annual fee; null when unknown or no fee. */
    annualFeeMonth: integer("annual_fee_month"),
    marketFeePercent: percent("market_fee_percent").notNull().default(2),
    /** Who the owner usually pays this card through (a shop/agent name), optional. */
    marketAgentName: text("market_agent_name"),
    /** Reward points: earned so far, redeemed so far; remaining is derived. */
    rewardPoints: integer("reward_points").notNull().default(0),
    pointsUsed: integer("points_used").notNull().default(0),
    pointsExpiry: date("points_expiry", { mode: "string" }),
    isActive: boolean("is_active").notNull().default(true),
    color: text("color"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    index("credit_cards_user_idx").on(t.userId),
    check("credit_cards_last_four_digits", sql`${t.lastFour} ~ '^[0-9]{4}$'`),
    check(
      "credit_cards_billing_day_range",
      sql`${t.billingDay} between 1 and 31`,
    ),
    check("credit_cards_due_day_range", sql`${t.dueDay} between 1 and 31`),
    check("credit_cards_fee_range", sql`${t.marketFeePercent} between 1 and 5`),
    check(
      "credit_cards_annual_fee_month_range",
      sql`${t.annualFeeMonth} is null or ${t.annualFeeMonth} between 1 and 12`,
    ),
    check(
      "credit_cards_expiry_month_range",
      sql`${t.expiryMonth} is null or ${t.expiryMonth} between 1 and 12`,
    ),
    check(
      "credit_cards_expiry_year_range",
      sql`${t.expiryYear} is null or ${t.expiryYear} between 2000 and 2100`,
    ),
    check(
      "credit_cards_points_range",
      sql`${t.rewardPoints} >= 0 and ${t.pointsUsed} >= 0 and ${t.pointsUsed} <= ${t.rewardPoints}`,
    ),
    check("credit_cards_limit_positive", sql`${t.creditLimit} > 0`),
    check("credit_cards_outstanding_nonneg", sql`${t.outstandingBalance} >= 0`),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Documents (uploaded files in Supabase Storage) — the ONLY link       */
/* between a record and its PDF.                                        */
/* ------------------------------------------------------------------ */

export const DOCUMENT_ENTITY_TYPES = ["credit_card_statement"] as const;
export type DocumentEntityType = (typeof DOCUMENT_ENTITY_TYPES)[number];

/* ------------------------------------------------------------------ */
/* User activity log                                                   */
/* ------------------------------------------------------------------ */

/**
 * One row per Server Action outcome (and sign-in/out): what was attempted, whether it succeeded
 * and the user-facing message when it did not. Never stores submitted values. Pruned after 90 days.
 */
export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    /** Operation name as passed to run()/guard(), e.g. "createLoan". */
    operation: text("operation").notNull(),
    status: text("status").$type<"ok" | "error">().notNull(),
    message: text("message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("activity_logs_user_created_idx").on(t.userId, t.createdAt),
    check("activity_logs_status_valid", sql`${t.status} in ('ok','error')`),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Per-payment email alerts                                            */
/* ------------------------------------------------------------------ */

/**
 * Opt-in email alert for one payable (bill, card statement, loan installment or committee payment).
 * `kind` + `source_id` point at the row (no FK: polymorphic); a paid or deleted source simply
 * drops out of the due lists the cron reads, so its alert goes quiet.
 */
export const paymentAlerts = pgTable(
  "payment_alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    kind: text("kind")
      .$type<"bill" | "statement" | "installment" | "committee">()
      .notNull(),
    sourceId: uuid("source_id").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    /** Email this many days before the due date (0 = on the due date only). */
    daysBefore: integer("days_before").notNull().default(2),
    /** Keep emailing every day after the due date while unpaid. */
    remindWhenOverdue: boolean("remind_when_overdue").notNull().default(true),
    lastSentOn: date("last_sent_on", { mode: "string" }),
    lastStage: text("last_stage").$type<"upcoming" | "due" | "overdue">(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("payment_alerts_user_source_uq").on(
      t.userId,
      t.kind,
      t.sourceId,
    ),
    index("payment_alerts_enabled_idx").on(t.enabled),
    check(
      "payment_alerts_kind_valid",
      sql`${t.kind} in ('bill','statement','installment','committee')`,
    ),
    check("payment_alerts_days_range", sql`${t.daysBefore} between 0 and 30`),
    check(
      "payment_alerts_stage_valid",
      sql`${t.lastStage} is null or ${t.lastStage} in ('upcoming','due','overdue')`,
    ),
  ],
).enableRLS();

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    entityType: text("entity_type").$type<DocumentEntityType>().notNull(),
    entityId: uuid("entity_id").notNull(),
    bucket: text("bucket").notNull().default("documents"),
    /** `{userId}/{entityType}/{entityId}/{uuid}.pdf` — never contains card or personal details. */
    storagePath: text("storage_path").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("documents_user_entity_idx").on(t.userId, t.entityType, t.entityId),
    uniqueIndex("documents_storage_path_uq").on(t.storagePath),
    check(
      "documents_entity_type_valid",
      sql`${t.entityType} in ('credit_card_statement')`,
    ),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Credit card statements (monthly bills)                              */
/* ------------------------------------------------------------------ */

export const creditCardStatements = pgTable(
  "credit_card_statements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => creditCards.id, { onDelete: "cascade" }),
    periodMonth: integer("period_month").notNull(),
    periodYear: integer("period_year").notNull(),
    statementDate: date("statement_date", { mode: "string" }).notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    totalDue: money("total_due").notNull(),
    minimumDue: money("minimum_due"),
    status: paymentStatusEnum("status").notNull().default("unpaid"),
    paidOn: date("paid_on", { mode: "string" }),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("cc_statements_card_period_uq").on(
      t.cardId,
      t.periodYear,
      t.periodMonth,
    ),
    index("cc_statements_user_status_due_idx").on(
      t.userId,
      t.status,
      t.dueDate,
    ),
    check("cc_statements_total_nonneg", sql`${t.totalDue} >= 0`),
    check(
      "cc_statements_period_month_range",
      sql`${t.periodMonth} between 1 and 12`,
    ),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Credit card payments                                                */
/* ------------------------------------------------------------------ */

export const creditCardPayments = pgTable(
  "credit_card_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => creditCards.id, { onDelete: "cascade" }),
    statementId: uuid("statement_id").references(
      () => creditCardStatements.id,
      { onDelete: "set null" },
    ),
    amount: money("amount").notNull(),
    paymentDate: date("payment_date", { mode: "string" }).notNull(),
    method: paymentMethodEnum("method").notNull().default("bank_transfer"),
    /** Snapshot of the card's market fee % at payment time (0 unless method = market). */
    feePercent: percent("fee_percent").notNull().default(0),
    feeAmount: money("fee_amount").notNull().default(0),
    /** amount + feeAmount — what actually left the pocket; equals the linked expense. */
    totalPaid: money("total_paid").notNull(),
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("cc_payments_user_card_idx").on(t.userId, t.cardId),
    index("cc_payments_card_date_idx").on(t.cardId, t.paymentDate),
    index("cc_payments_statement_idx").on(t.statementId),
    check("cc_payments_amount_positive", sql`${t.amount} > 0`),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Loans & installments                                                */
/* ------------------------------------------------------------------ */

export const loans = pgTable(
  "loans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    lenderName: text("lender_name").notNull(),
    loanType: loanTypeEnum("loan_type").notNull().default("bank"),
    /** Key into src/lib/banks.ts when the lender is one of the listed banks. */
    bankCode: text("bank_code"),
    /** Person the loan is in the name of. */
    borrowerName: text("borrower_name"),
    title: text("title"),
    /** Amount originally borrowed (informational). */
    principalAmount: money("principal_amount").notNull(),
    /** Down payment handed to the store/lender up front; not part of the schedule (informational). */
    advanceAmount: money("advance_amount").notNull().default(0),
    /** Total still to be repaid through this app (incl. markup). Schedule sums to this. */
    totalPayable: money("total_payable").notNull(),
    /** Cache: totalPayable − Σ paid installments; recomputed in every loan transaction. */
    remainingBalance: money("remaining_balance").notNull(),
    installmentAmount: money("installment_amount").notNull(),
    installmentDay: integer("installment_day").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    totalInstallments: integer("total_installments").notNull(),
    status: text("status")
      .$type<"active" | "closed">()
      .notNull()
      .default("active"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    index("loans_user_idx").on(t.userId),
    check(
      "loans_installment_day_range",
      sql`${t.installmentDay} between 1 and 31`,
    ),
    check("loans_remaining_nonneg", sql`${t.remainingBalance} >= 0`),
    check("loans_advance_nonneg", sql`${t.advanceAmount} >= 0`),
    check("loans_total_payable_positive", sql`${t.totalPayable} > 0`),
    check("loans_status_valid", sql`${t.status} in ('active','closed')`),
  ],
).enableRLS();

export const loanInstallments = pgTable(
  "loan_installments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    loanId: uuid("loan_id")
      .notNull()
      .references(() => loans.id, { onDelete: "cascade" }),
    installmentNo: integer("installment_no").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    amount: money("amount").notNull(),
    status: paymentStatusEnum("status").notNull().default("unpaid"),
    paidOn: date("paid_on", { mode: "string" }),
    paidAmount: money("paid_amount"),
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("loan_installments_loan_no_uq").on(t.loanId, t.installmentNo),
    index("loan_installments_user_status_due_idx").on(
      t.userId,
      t.status,
      t.dueDate,
    ),
    check("loan_installments_amount_positive", sql`${t.amount} > 0`),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Committees (ROSCA)                                                  */
/* ------------------------------------------------------------------ */

export const committees = pgTable(
  "committees",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    name: text("name").notNull(),
    monthlyContribution: money("monthly_contribution").notNull().default(30000),
    /** Null = open-ended (remaining amount unknown). */
    totalMonths: integer("total_months"),
    membersCount: integer("members_count"),
    startDate: date("start_date", { mode: "string" }).notNull(),
    dueDay: integer("due_day").notNull(),
    payoutDate: date("payout_date", { mode: "string" }),
    status: text("status")
      .$type<"active" | "completed">()
      .notNull()
      .default("active"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    index("committees_user_idx").on(t.userId),
    check("committees_due_day_range", sql`${t.dueDay} between 1 and 31`),
    check(
      "committees_contribution_positive",
      sql`${t.monthlyContribution} > 0`,
    ),
    check(
      "committees_status_valid",
      sql`${t.status} in ('active','completed')`,
    ),
  ],
).enableRLS();

export const committeePayments = pgTable(
  "committee_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    committeeId: uuid("committee_id")
      .notNull()
      .references(() => committees.id, { onDelete: "cascade" }),
    periodMonth: integer("period_month").notNull(),
    periodYear: integer("period_year").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    amount: money("amount").notNull(),
    status: paymentStatusEnum("status").notNull().default("unpaid"),
    paidOn: date("paid_on", { mode: "string" }),
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("committee_payments_period_uq").on(
      t.committeeId,
      t.periodYear,
      t.periodMonth,
    ),
    index("committee_payments_user_status_due_idx").on(
      t.userId,
      t.status,
      t.dueDate,
    ),
    check("committee_payments_amount_positive", sql`${t.amount} > 0`),
    check(
      "committee_payments_period_month_range",
      sql`${t.periodMonth} between 1 and 12`,
    ),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Savings                                                             */
/* ------------------------------------------------------------------ */

export const savingsGoals = pgTable(
  "savings_goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    name: text("name").notNull(),
    targetAmount: money("target_amount").notNull(),
    deadline: date("deadline", { mode: "string" }),
    color: text("color"),
    icon: text("icon"),
    status: text("status")
      .$type<"active" | "completed" | "archived">()
      .notNull()
      .default("active"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    index("savings_goals_user_idx").on(t.userId),
    check("savings_goals_target_positive", sql`${t.targetAmount} > 0`),
    check(
      "savings_goals_status_valid",
      sql`${t.status} in ('active','completed','archived')`,
    ),
  ],
).enableRLS();

export const savingsContributions = pgTable(
  "savings_contributions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userRef(),
    goalId: uuid("goal_id")
      .notNull()
      .references(() => savingsGoals.id, { onDelete: "cascade" }),
    /** Deposits create an expense transaction (savings-transfer); withdrawals create none. */
    kind: text("kind")
      .$type<"deposit" | "withdrawal">()
      .notNull()
      .default("deposit"),
    amount: money("amount").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    notes: text("notes"),
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "restrict",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("savings_contributions_goal_date_idx").on(t.goalId, t.date),
    index("savings_contributions_user_idx").on(t.userId),
    check("savings_contributions_amount_positive", sql`${t.amount} > 0`),
    check(
      "savings_contributions_kind_valid",
      sql`${t.kind} in ('deposit','withdrawal')`,
    ),
  ],
).enableRLS();

/* ------------------------------------------------------------------ */
/* Row types                                                           */
/* ------------------------------------------------------------------ */

export type Profile = typeof profiles.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type Bill = typeof bills.$inferSelect;
export type CreditCard = typeof creditCards.$inferSelect;
export type CreditCardStatement = typeof creditCardStatements.$inferSelect;
export type CreditCardPayment = typeof creditCardPayments.$inferSelect;
export type Document = typeof documents.$inferSelect;
export type Loan = typeof loans.$inferSelect;
export type LoanInstallment = typeof loanInstallments.$inferSelect;
export type Committee = typeof committees.$inferSelect;
export type CommitteePayment = typeof committeePayments.$inferSelect;
export type SavingsGoal = typeof savingsGoals.$inferSelect;
export type SavingsContribution = typeof savingsContributions.$inferSelect;
