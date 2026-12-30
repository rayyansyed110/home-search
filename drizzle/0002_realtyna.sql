ALTER TABLE "photos" ADD COLUMN "thumb" text;--> statement-breakpoint
ALTER TABLE "sync_state" ADD COLUMN "import_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sync_state" ADD COLUMN "sold_checked_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "listings_place_idx" ON "listings" USING btree ("neighborhood","borough");--> statement-breakpoint
ALTER TABLE "listings" DROP COLUMN "photos_pending";