CREATE TYPE "public"."dial" AS ENUM('salmao', 'ceu', 'anis', 'giz');--> statement-breakpoint
CREATE TYPE "public"."reservation_status" AS ENUM('held', 'confirmed', 'expired', 'canceled');--> statement-breakpoint
CREATE TABLE "attempts" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "attempts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"address_hmac" text NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pieces" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "pieces_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"dial" "dial" NOT NULL,
	"number" integer NOT NULL,
	CONSTRAINT "pieces_dial_number" UNIQUE("dial","number"),
	CONSTRAINT "pieces_number_in_edition" CHECK ("pieces"."number" between 1 and 50)
);
--> statement-breakpoint
CREATE TABLE "reservations" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reservations_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"piece_id" integer NOT NULL,
	"code" text NOT NULL,
	"visitor_hash" text NOT NULL,
	"status" "reservation_status" NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "reservations_code" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_piece_id_pieces_id_fk" FOREIGN KEY ("piece_id") REFERENCES "public"."pieces"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attempts_address_at" ON "attempts" USING btree ("address_hmac","at");--> statement-breakpoint
CREATE INDEX "attempts_at" ON "attempts" USING btree ("at");--> statement-breakpoint
CREATE UNIQUE INDEX "reservations_one_active_per_piece" ON "reservations" USING btree ("piece_id") WHERE "reservations"."status" in ('held', 'confirmed');--> statement-breakpoint
CREATE UNIQUE INDEX "reservations_one_active_per_visitor" ON "reservations" USING btree ("visitor_hash") WHERE "reservations"."status" in ('held', 'confirmed');