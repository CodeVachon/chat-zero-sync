ALTER TABLE "dm_conversations" ADD COLUMN "last_message_at" timestamp;--> statement-breakpoint
CREATE INDEX "dm_conversations_user1_idx" ON "dm_conversations" USING btree ("user1_id");--> statement-breakpoint
CREATE INDEX "dm_conversations_user2_idx" ON "dm_conversations" USING btree ("user2_id");