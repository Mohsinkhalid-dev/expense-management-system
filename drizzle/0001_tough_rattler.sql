CREATE TABLE "activity_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"operation" text NOT NULL,
	"status" text NOT NULL,
	"message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_logs_status_valid" CHECK ("activity_logs"."status" in ('ok','error'))
);
--> statement-breakpoint
ALTER TABLE "activity_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "payment_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"source_id" uuid NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"days_before" integer DEFAULT 2 NOT NULL,
	"remind_when_overdue" boolean DEFAULT true NOT NULL,
	"last_sent_on" date,
	"last_stage" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_alerts_kind_valid" CHECK ("payment_alerts"."kind" in ('bill','statement','installment','committee')),
	CONSTRAINT "payment_alerts_days_range" CHECK ("payment_alerts"."days_before" between 0 and 30),
	CONSTRAINT "payment_alerts_stage_valid" CHECK ("payment_alerts"."last_stage" is null or "payment_alerts"."last_stage" in ('upcoming','due','overdue'))
);
--> statement-breakpoint
ALTER TABLE "payment_alerts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "credit_cards" ADD COLUMN "card_network" text;--> statement-breakpoint
ALTER TABLE "credit_cards" ADD COLUMN "expiry_month" integer;--> statement-breakpoint
ALTER TABLE "credit_cards" ADD COLUMN "expiry_year" integer;--> statement-breakpoint
ALTER TABLE "credit_cards" ADD COLUMN "annual_fee_month" integer;--> statement-breakpoint
ALTER TABLE "credit_cards" ADD COLUMN "market_agent_name" text;--> statement-breakpoint
ALTER TABLE "credit_cards" ADD COLUMN "reward_points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "credit_cards" ADD COLUMN "points_used" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "credit_cards" ADD COLUMN "points_expiry" date;--> statement-breakpoint
ALTER TABLE "loans" ADD COLUMN "bank_code" text;--> statement-breakpoint
ALTER TABLE "loans" ADD COLUMN "borrower_name" text;--> statement-breakpoint
ALTER TABLE "loans" ADD COLUMN "advance_amount" numeric(14,2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_alerts" ADD CONSTRAINT "payment_alerts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_logs_user_created_idx" ON "activity_logs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_alerts_user_source_uq" ON "payment_alerts" USING btree ("user_id","kind","source_id");--> statement-breakpoint
CREATE INDEX "payment_alerts_enabled_idx" ON "payment_alerts" USING btree ("enabled");--> statement-breakpoint
ALTER TABLE "credit_cards" ADD CONSTRAINT "credit_cards_annual_fee_month_range" CHECK ("credit_cards"."annual_fee_month" is null or "credit_cards"."annual_fee_month" between 1 and 12);--> statement-breakpoint
ALTER TABLE "credit_cards" ADD CONSTRAINT "credit_cards_expiry_month_range" CHECK ("credit_cards"."expiry_month" is null or "credit_cards"."expiry_month" between 1 and 12);--> statement-breakpoint
ALTER TABLE "credit_cards" ADD CONSTRAINT "credit_cards_expiry_year_range" CHECK ("credit_cards"."expiry_year" is null or "credit_cards"."expiry_year" between 2000 and 2100);--> statement-breakpoint
ALTER TABLE "credit_cards" ADD CONSTRAINT "credit_cards_points_range" CHECK ("credit_cards"."reward_points" >= 0 and "credit_cards"."points_used" >= 0 and "credit_cards"."points_used" <= "credit_cards"."reward_points");--> statement-breakpoint
ALTER TABLE "loans" ADD CONSTRAINT "loans_advance_nonneg" CHECK ("loans"."advance_amount" >= 0);