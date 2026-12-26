CREATE TABLE "file_deletions" (
	"file_id" uuid PRIMARY KEY NOT NULL,
	"size" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "book_files" ADD COLUMN "storage" text DEFAULT 'database' NOT NULL;--> statement-breakpoint
ALTER TABLE "book_files" ADD CONSTRAINT "book_files_storage_check" CHECK ("book_files"."storage" in ('database', 'object'));--> statement-breakpoint
CREATE FUNCTION "queue_file_deletion"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	INSERT INTO "file_deletions" ("file_id", "size") VALUES (OLD."id", OLD."size") ON CONFLICT DO NOTHING;
	RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "book_files_queue_deletion" AFTER DELETE ON "book_files"
	FOR EACH ROW WHEN (OLD."storage" = 'object') EXECUTE FUNCTION "queue_file_deletion"();
