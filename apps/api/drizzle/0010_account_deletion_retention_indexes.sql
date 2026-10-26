CREATE INDEX "moderation_events_actor_idx" ON "moderation_events" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "reports_target_account_idx" ON "reports" USING btree ("target_account_id");--> statement-breakpoint
CREATE INDEX "reports_target_group_idx" ON "reports" USING btree ("target_group_id");--> statement-breakpoint
CREATE INDEX "reports_connection_idx" ON "reports" USING btree ("parent_connection_id");--> statement-breakpoint
CREATE INDEX "reports_retention_idx" ON "reports" USING btree ("created_at","id");