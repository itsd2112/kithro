CREATE TYPE "public"."connection_preference" AS ENUM('any', 'female', 'male', 'non_binary');--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "connection_preference" "connection_preference";