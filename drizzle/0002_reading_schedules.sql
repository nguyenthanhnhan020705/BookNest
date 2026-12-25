CREATE TABLE "reading_schedules" (
	"user_id" text PRIMARY KEY NOT NULL,
	"read_at" text NOT NULL,
	"weekdays" integer[] NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"starts_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schedules_read_at_check" CHECK ("reading_schedules"."read_at" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
	CONSTRAINT "schedules_weekdays_check" CHECK (cardinality("reading_schedules"."weekdays") between 1 and 7 and "reading_schedules"."weekdays" <@ array[1, 2, 3, 4, 5, 6, 7])
);
--> statement-breakpoint
ALTER TABLE "reading_schedules" ADD CONSTRAINT "reading_schedules_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;