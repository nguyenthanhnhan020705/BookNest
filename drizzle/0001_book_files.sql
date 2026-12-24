CREATE TABLE "book_file_chunks" (
	"file_id" uuid NOT NULL,
	"index" integer NOT NULL,
	"data" "bytea" NOT NULL,
	CONSTRAINT "book_file_chunks_file_id_index_pk" PRIMARY KEY("file_id","index")
);
--> statement-breakpoint
CREATE TABLE "book_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"name" text NOT NULL,
	"size" integer NOT NULL,
	"page_count" integer NOT NULL,
	"last_page" integer DEFAULT 1 NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "book_files_size_check" CHECK ("book_files"."size" > 0),
	CONSTRAINT "book_files_pages_check" CHECK ("book_files"."page_count" > 0 and "book_files"."last_page" between 1 and "book_files"."page_count")
);
--> statement-breakpoint
ALTER TABLE "book_file_chunks" ADD CONSTRAINT "book_file_chunks_file_id_book_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."book_files"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_files" ADD CONSTRAINT "book_files_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_files" ADD CONSTRAINT "book_files_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "book_files_book_idx" ON "book_files" USING btree ("book_id");--> statement-breakpoint
CREATE UNIQUE INDEX "book_files_book_ready_unique" ON "book_files" USING btree ("book_id") WHERE "book_files"."completed_at" is not null;