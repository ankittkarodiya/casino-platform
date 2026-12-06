CREATE TABLE "crash_bets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"round_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"bet" bigint NOT NULL,
	"auto_cashout_x100" integer,
	"cashout_x100" integer,
	"payout" bigint,
	"bet_transaction_id" uuid NOT NULL,
	"win_transaction_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_at" timestamp with time zone,
	CONSTRAINT "crash_bets_bet_positive" CHECK ("crash_bets"."bet" > 0)
);
--> statement-breakpoint
CREATE TABLE "crash_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"round_number" bigint GENERATED ALWAYS AS IDENTITY (sequence name "crash_rounds_round_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"server_seed" text NOT NULL,
	"server_seed_hash" text NOT NULL,
	"crash_point" integer NOT NULL,
	"status" text DEFAULT 'betting' NOT NULL,
	"started_at" timestamp with time zone,
	"crashed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "crash_bets" ADD CONSTRAINT "crash_bets_round_id_crash_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."crash_rounds"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crash_bets" ADD CONSTRAINT "crash_bets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crash_bets" ADD CONSTRAINT "crash_bets_bet_transaction_id_ledger_transactions_id_fk" FOREIGN KEY ("bet_transaction_id") REFERENCES "public"."ledger_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crash_bets" ADD CONSTRAINT "crash_bets_win_transaction_id_ledger_transactions_id_fk" FOREIGN KEY ("win_transaction_id") REFERENCES "public"."ledger_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "crash_bets_round_user_uniq" ON "crash_bets" USING btree ("round_id","user_id");--> statement-breakpoint
CREATE INDEX "crash_bets_user_created_idx" ON "crash_bets" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "crash_rounds_number_uniq" ON "crash_rounds" USING btree ("round_number");--> statement-breakpoint
CREATE INDEX "crash_rounds_status_idx" ON "crash_rounds" USING btree ("status");