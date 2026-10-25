CREATE TYPE "public"."relation_state" AS ENUM('none', 'pending', 'accepted', 'declined', 'cancelled', 'removed');--> statement-breakpoint
CREATE TABLE "connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_a" uuid NOT NULL,
	"account_b" uuid NOT NULL,
	"requester_id" uuid,
	"state" "relation_state" DEFAULT 'none' NOT NULL,
	"blocked_a" boolean DEFAULT false NOT NULL,
	"blocked_b" boolean DEFAULT false NOT NULL,
	"generation" integer DEFAULT 0 NOT NULL,
	"latest_sequence" integer DEFAULT 0 NOT NULL,
	"requested_at" timestamp (3) with time zone,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connections_canonical_pair" CHECK ("connections"."account_a" < "connections"."account_b"),
	CONSTRAINT "connections_requester_party" CHECK ("connections"."requester_id" IS NULL OR "connections"."requester_id" IN ("connections"."account_a","connections"."account_b"))
);
--> statement-breakpoint
CREATE TABLE "direct_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"connection_id" uuid NOT NULL,
	"generation" integer NOT NULL,
	"sequence" integer NOT NULL,
	"sender_id" uuid NOT NULL,
	"client_message_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "discoverable" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "connection_purpose" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_account_a_accounts_id_fk" FOREIGN KEY ("account_a") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_account_b_accounts_id_fk" FOREIGN KEY ("account_b") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_requester_id_accounts_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "direct_messages" ADD CONSTRAINT "direct_messages_connection_id_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "direct_messages" ADD CONSTRAINT "direct_messages_sender_id_accounts_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "connections_pair_idx" ON "connections" USING btree ("account_a","account_b");--> statement-breakpoint
CREATE INDEX "connections_b_idx" ON "connections" USING btree ("account_b");--> statement-breakpoint
CREATE INDEX "connections_requester_idx" ON "connections" USING btree ("requester_id","requested_at");--> statement-breakpoint
CREATE UNIQUE INDEX "direct_messages_seq_idx" ON "direct_messages" USING btree ("connection_id","generation","sequence");--> statement-breakpoint
CREATE UNIQUE INDEX "direct_messages_client_idx" ON "direct_messages" USING btree ("connection_id","generation","sender_id","client_message_id");--> statement-breakpoint
CREATE INDEX "direct_messages_sender_idx" ON "direct_messages" USING btree ("sender_id","created_at");