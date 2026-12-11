CREATE TABLE "hop_games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"seed_id" uuid NOT NULL,
	"nonce" integer NOT NULL,
	"difficulty" text NOT NULL,
	"bet" bigint NOT NULL,
	"steps" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"payout" bigint,
	"bet_transaction_id" uuid NOT NULL,
	"win_transaction_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "hop_bet_positive" CHECK ("hop_games"."bet" > 0)
);
--> statement-breakpoint
ALTER TABLE "hop_games" ADD CONSTRAINT "hop_games_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hop_games" ADD CONSTRAINT "hop_games_seed_id_fair_seeds_id_fk" FOREIGN KEY ("seed_id") REFERENCES "public"."fair_seeds"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hop_games" ADD CONSTRAINT "hop_games_bet_transaction_id_ledger_transactions_id_fk" FOREIGN KEY ("bet_transaction_id") REFERENCES "public"."ledger_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hop_games" ADD CONSTRAINT "hop_games_win_transaction_id_ledger_transactions_id_fk" FOREIGN KEY ("win_transaction_id") REFERENCES "public"."ledger_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "hop_one_active_per_user" ON "hop_games" USING btree ("user_id") WHERE "hop_games"."status" = 'active';--> statement-breakpoint
CREATE INDEX "hop_user_created_idx" ON "hop_games" USING btree ("user_id","created_at");