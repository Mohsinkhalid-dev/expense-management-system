CREATE TYPE "public"."loan_type" AS ENUM('bank', 'personal', 'other');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('bank_transfer', 'market', 'cash', 'other');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('unpaid', 'paid');--> statement-breakpoint
CREATE TYPE "public"."transaction_type" AS ENUM('income', 'expense');--> statement-breakpoint
CREATE TABLE "bills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"title" text NOT NULL,
	"provider" text,
	"amount" numeric(14,2) NOT NULL,
	"billing_date" date,
	"due_date" date NOT NULL,
	"period_month" integer NOT NULL,
	"period_year" integer NOT NULL,
	"status" "payment_status" DEFAULT 'unpaid' NOT NULL,
	"paid_on" date,
	"paid_amount" numeric(14,2),
	"transaction_id" uuid,
	"is_recurring" boolean DEFAULT true NOT NULL,
	"copied_from_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bills_amount_positive" CHECK ("bills"."amount" > 0),
	CONSTRAINT "bills_period_month_range" CHECK ("bills"."period_month" between 1 and 12)
);
--> statement-breakpoint
ALTER TABLE "bills" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"parent_id" uuid,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"kind" "transaction_type" NOT NULL,
	"icon" text,
	"color" text,
	"is_system" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "committee_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"committee_id" uuid NOT NULL,
	"period_month" integer NOT NULL,
	"period_year" integer NOT NULL,
	"due_date" date NOT NULL,
	"amount" numeric(14,2) NOT NULL,
	"status" "payment_status" DEFAULT 'unpaid' NOT NULL,
	"paid_on" date,
	"transaction_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "committee_payments_amount_positive" CHECK ("committee_payments"."amount" > 0),
	CONSTRAINT "committee_payments_period_month_range" CHECK ("committee_payments"."period_month" between 1 and 12)
);
--> statement-breakpoint
ALTER TABLE "committee_payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "committees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"monthly_contribution" numeric(14,2) DEFAULT 30000 NOT NULL,
	"total_months" integer,
	"members_count" integer,
	"start_date" date NOT NULL,
	"due_day" integer NOT NULL,
	"payout_date" date,
	"status" text DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "committees_due_day_range" CHECK ("committees"."due_day" between 1 and 31),
	CONSTRAINT "committees_contribution_positive" CHECK ("committees"."monthly_contribution" > 0),
	CONSTRAINT "committees_status_valid" CHECK ("committees"."status" in ('active','completed'))
);
--> statement-breakpoint
ALTER TABLE "committees" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "credit_card_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"card_id" uuid NOT NULL,
	"statement_id" uuid,
	"amount" numeric(14,2) NOT NULL,
	"payment_date" date NOT NULL,
	"method" "payment_method" DEFAULT 'bank_transfer' NOT NULL,
	"fee_percent" numeric(5,2) DEFAULT 0 NOT NULL,
	"fee_amount" numeric(14,2) DEFAULT 0 NOT NULL,
	"total_paid" numeric(14,2) NOT NULL,
	"transaction_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cc_payments_amount_positive" CHECK ("credit_card_payments"."amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "credit_card_payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "credit_card_statements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"card_id" uuid NOT NULL,
	"period_month" integer NOT NULL,
	"period_year" integer NOT NULL,
	"statement_date" date NOT NULL,
	"due_date" date NOT NULL,
	"total_due" numeric(14,2) NOT NULL,
	"minimum_due" numeric(14,2),
	"status" "payment_status" DEFAULT 'unpaid' NOT NULL,
	"paid_on" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cc_statements_total_nonneg" CHECK ("credit_card_statements"."total_due" >= 0),
	CONSTRAINT "cc_statements_period_month_range" CHECK ("credit_card_statements"."period_month" between 1 and 12)
);
--> statement-breakpoint
ALTER TABLE "credit_card_statements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "credit_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"bank_code" text NOT NULL,
	"last_four" varchar(4) NOT NULL,
	"cardholder_name" text NOT NULL,
	"credit_limit" numeric(14,2) NOT NULL,
	"outstanding_balance" numeric(14,2) DEFAULT 0 NOT NULL,
	"billing_day" integer NOT NULL,
	"due_day" integer NOT NULL,
	"annual_fee" numeric(14,2) DEFAULT 0 NOT NULL,
	"market_fee_percent" numeric(5,2) DEFAULT 2 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"color" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credit_cards_last_four_digits" CHECK ("credit_cards"."last_four" ~ '^[0-9]{4}$'),
	CONSTRAINT "credit_cards_billing_day_range" CHECK ("credit_cards"."billing_day" between 1 and 31),
	CONSTRAINT "credit_cards_due_day_range" CHECK ("credit_cards"."due_day" between 1 and 31),
	CONSTRAINT "credit_cards_fee_range" CHECK ("credit_cards"."market_fee_percent" between 1 and 5),
	CONSTRAINT "credit_cards_limit_positive" CHECK ("credit_cards"."credit_limit" > 0),
	CONSTRAINT "credit_cards_outstanding_nonneg" CHECK ("credit_cards"."outstanding_balance" >= 0)
);
--> statement-breakpoint
ALTER TABLE "credit_cards" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"bucket" text DEFAULT 'documents' NOT NULL,
	"storage_path" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_entity_type_valid" CHECK ("documents"."entity_type" in ('credit_card_statement'))
);
--> statement-breakpoint
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "loan_installments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"loan_id" uuid NOT NULL,
	"installment_no" integer NOT NULL,
	"due_date" date NOT NULL,
	"amount" numeric(14,2) NOT NULL,
	"status" "payment_status" DEFAULT 'unpaid' NOT NULL,
	"paid_on" date,
	"paid_amount" numeric(14,2),
	"transaction_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "loan_installments_amount_positive" CHECK ("loan_installments"."amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "loan_installments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "loans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"lender_name" text NOT NULL,
	"loan_type" "loan_type" DEFAULT 'bank' NOT NULL,
	"title" text,
	"principal_amount" numeric(14,2) NOT NULL,
	"total_payable" numeric(14,2) NOT NULL,
	"remaining_balance" numeric(14,2) NOT NULL,
	"installment_amount" numeric(14,2) NOT NULL,
	"installment_day" integer NOT NULL,
	"start_date" date NOT NULL,
	"total_installments" integer NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "loans_installment_day_range" CHECK ("loans"."installment_day" between 1 and 31),
	CONSTRAINT "loans_remaining_nonneg" CHECK ("loans"."remaining_balance" >= 0),
	CONSTRAINT "loans_total_payable_positive" CHECK ("loans"."total_payable" > 0),
	CONSTRAINT "loans_status_valid" CHECK ("loans"."status" in ('active','closed'))
);
--> statement-breakpoint
ALTER TABLE "loans" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"display_name" text,
	"currency" text DEFAULT 'PKR' NOT NULL,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"last_reminder_sent_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "savings_contributions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"goal_id" uuid NOT NULL,
	"kind" text DEFAULT 'deposit' NOT NULL,
	"amount" numeric(14,2) NOT NULL,
	"date" date NOT NULL,
	"notes" text,
	"transaction_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "savings_contributions_amount_positive" CHECK ("savings_contributions"."amount" > 0),
	CONSTRAINT "savings_contributions_kind_valid" CHECK ("savings_contributions"."kind" in ('deposit','withdrawal'))
);
--> statement-breakpoint
ALTER TABLE "savings_contributions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "savings_goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"target_amount" numeric(14,2) NOT NULL,
	"deadline" date,
	"color" text,
	"icon" text,
	"status" text DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "savings_goals_target_positive" CHECK ("savings_goals"."target_amount" > 0),
	CONSTRAINT "savings_goals_status_valid" CHECK ("savings_goals"."status" in ('active','completed','archived'))
);
--> statement-breakpoint
ALTER TABLE "savings_goals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "transaction_type" NOT NULL,
	"category_id" uuid,
	"amount" numeric(14,2) NOT NULL,
	"date" date NOT NULL,
	"description" text,
	"notes" text,
	"source_type" text,
	"source_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transactions_amount_positive" CHECK ("transactions"."amount" > 0),
	CONSTRAINT "transactions_source_type_valid" CHECK ("transactions"."source_type" is null or "transactions"."source_type" in ('bill','credit_card_payment','loan_installment','committee_payment','savings_contribution'))
);
--> statement-breakpoint
ALTER TABLE "transactions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_copied_from_id_bills_id_fk" FOREIGN KEY ("copied_from_id") REFERENCES "public"."bills"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "committee_payments" ADD CONSTRAINT "committee_payments_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "committee_payments" ADD CONSTRAINT "committee_payments_committee_id_committees_id_fk" FOREIGN KEY ("committee_id") REFERENCES "public"."committees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "committee_payments" ADD CONSTRAINT "committee_payments_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "committees" ADD CONSTRAINT "committees_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_card_payments" ADD CONSTRAINT "credit_card_payments_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_card_payments" ADD CONSTRAINT "credit_card_payments_card_id_credit_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."credit_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_card_payments" ADD CONSTRAINT "credit_card_payments_statement_id_credit_card_statements_id_fk" FOREIGN KEY ("statement_id") REFERENCES "public"."credit_card_statements"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_card_payments" ADD CONSTRAINT "credit_card_payments_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_card_statements" ADD CONSTRAINT "credit_card_statements_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_card_statements" ADD CONSTRAINT "credit_card_statements_card_id_credit_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."credit_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_cards" ADD CONSTRAINT "credit_cards_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan_installments" ADD CONSTRAINT "loan_installments_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan_installments" ADD CONSTRAINT "loan_installments_loan_id_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."loans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loan_installments" ADD CONSTRAINT "loan_installments_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loans" ADD CONSTRAINT "loans_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_goal_id_savings_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."savings_goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "savings_goals" ADD CONSTRAINT "savings_goals_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bills_user_status_due_idx" ON "bills" USING btree ("user_id","status","due_date");--> statement-breakpoint
CREATE INDEX "bills_user_period_idx" ON "bills" USING btree ("user_id","period_year","period_month");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_user_slug_uq" ON "categories" USING btree ("user_id","slug");--> statement-breakpoint
CREATE INDEX "categories_user_idx" ON "categories" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "committee_payments_period_uq" ON "committee_payments" USING btree ("committee_id","period_year","period_month");--> statement-breakpoint
CREATE INDEX "committee_payments_user_status_due_idx" ON "committee_payments" USING btree ("user_id","status","due_date");--> statement-breakpoint
CREATE INDEX "committees_user_idx" ON "committees" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "cc_payments_user_card_idx" ON "credit_card_payments" USING btree ("user_id","card_id");--> statement-breakpoint
CREATE INDEX "cc_payments_card_date_idx" ON "credit_card_payments" USING btree ("card_id","payment_date");--> statement-breakpoint
CREATE INDEX "cc_payments_statement_idx" ON "credit_card_payments" USING btree ("statement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cc_statements_card_period_uq" ON "credit_card_statements" USING btree ("card_id","period_year","period_month");--> statement-breakpoint
CREATE INDEX "cc_statements_user_status_due_idx" ON "credit_card_statements" USING btree ("user_id","status","due_date");--> statement-breakpoint
CREATE INDEX "credit_cards_user_idx" ON "credit_cards" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "documents_user_entity_idx" ON "documents" USING btree ("user_id","entity_type","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "documents_storage_path_uq" ON "documents" USING btree ("storage_path");--> statement-breakpoint
CREATE UNIQUE INDEX "loan_installments_loan_no_uq" ON "loan_installments" USING btree ("loan_id","installment_no");--> statement-breakpoint
CREATE INDEX "loan_installments_user_status_due_idx" ON "loan_installments" USING btree ("user_id","status","due_date");--> statement-breakpoint
CREATE INDEX "loans_user_idx" ON "loans" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "savings_contributions_goal_date_idx" ON "savings_contributions" USING btree ("goal_id","date");--> statement-breakpoint
CREATE INDEX "savings_contributions_user_idx" ON "savings_contributions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "savings_goals_user_idx" ON "savings_goals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "transactions_user_date_idx" ON "transactions" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "transactions_user_type_date_idx" ON "transactions" USING btree ("user_id","type","date");--> statement-breakpoint
CREATE INDEX "transactions_user_category_idx" ON "transactions" USING btree ("user_id","category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transactions_source_uq" ON "transactions" USING btree ("source_type","source_id") WHERE source_id is not null;