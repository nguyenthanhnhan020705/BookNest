import { sql } from "drizzle-orm";
import {
  boolean, check, customType, date, index, integer, pgEnum, pgTable, primaryKey,
  text, timestamp, unique, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

const bytea = customType<{ data: Buffer; driverData: Uint8Array }>({
  dataType: () => "bytea",
  fromDriver: (value) => Buffer.from(value),
});

const ownerId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const bookStatus = pgEnum("book_status", ["want_to_read", "reading", "completed", "paused", "dropped"]);
export const goalType = pgEnum("goal_type", [
  "books_per_year", "books_per_month", "pages_per_month", "pages_per_day", "minutes_per_day", "days_per_week",
]);
export const goalStatus = pgEnum("goal_status", ["active", "paused", "ended"]);
export const noteType = pgEnum("note_type", ["knowledge", "summary", "insight", "idea", "lesson", "reflection"]);
export const sourceType = pgEnum("source_type", [
  "book", "article", "course", "video", "podcast", "experience", "other",
]);

export const userSettings = pgTable("user_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  timezone: text("timezone").notNull().default("Asia/Ho_Chi_Minh"),
  theme: text("theme", { enum: ["system", "light", "dark"] }).notNull().default("system"),
  libraryView: text("library_view", { enum: ["grid", "list"] }).notNull().default("grid"),
  /** Prefills the "new goal" form; never creates a goal by itself. */
  defaultGoalType: goalType("default_goal_type"),
  defaultGoalTarget: integer("default_goal_target"),
  updatedAt: updatedAt(),
});

export const books = pgTable(
  "books",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    title: text("title").notNull(),
    author: text("author"),
    isbn: text("isbn"),
    publisher: text("publisher"),
    publishedYear: integer("published_year"),
    genre: text("genre"),
    totalPages: integer("total_pages"),
    language: text("language"),
    description: text("description"),
    status: bookStatus("status").notNull().default("want_to_read"),
    rating: integer("rating"),
    startedOn: date("started_on", { mode: "string" }),
    finishedOn: date("finished_on", { mode: "string" }),
    /** Distinct pages read; recomputed from reading_sessions in the same transaction. */
    pagesRead: integer("pages_read").notNull().default(0),
    /** Set when a cover exists; also used as the cache key of its URL. */
    coverUpdatedAt: timestamp("cover_updated_at", { withTimezone: true }),
    searchText: text("search_text").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("books_user_status_idx").on(t.userId, t.status),
    index("books_user_created_idx").on(t.userId, t.createdAt),
    check("books_title_check", sql`length(trim(${t.title})) > 0`),
    check("books_total_pages_check", sql`${t.totalPages} > 0`),
    check("books_pages_read_check", sql`${t.pagesRead} >= 0 and (${t.totalPages} is null or ${t.pagesRead} <= ${t.totalPages})`),
    check("books_rating_check", sql`${t.rating} between 1 and 5`),
    check("books_dates_check", sql`${t.finishedOn} >= ${t.startedOn}`),
  ],
);

export const bookCovers = pgTable("book_covers", {
  bookId: uuid("book_id")
    .primaryKey()
    .references(() => books.id, { onDelete: "cascade" }),
  userId: ownerId(),
  contentType: text("content_type").notNull(),
  data: bytea("data").notNull(),
});

/** A PDF of a book. Rows without `completed_at` are uploads in progress and are never served. */
export const bookFiles = pgTable(
  "book_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    bookId: uuid("book_id").notNull().references(() => books.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    size: integer("size").notNull(),
    pageCount: integer("page_count").notNull(),
    /** Where the reader resumes; unrelated to reading progress. */
    lastPage: integer("last_page").notNull().default(1),
    /** Where the content is: `book_file_chunks`, or the object store. */
    storage: text("storage", { enum: ["database", "object"] }).notNull().default("database"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("book_files_book_idx").on(t.bookId),
    uniqueIndex("book_files_book_ready_unique").on(t.bookId).where(sql`${t.completedAt} is not null`),
    check("book_files_size_check", sql`${t.size} > 0`),
    check("book_files_storage_check", sql`${t.storage} in ('database', 'object')`),
    check("book_files_pages_check", sql`${t.pageCount} > 0 and ${t.lastPage} between 1 and ${t.pageCount}`),
  ],
);

export const bookFileChunks = pgTable(
  "book_file_chunks",
  {
    fileId: uuid("file_id").notNull().references(() => bookFiles.id, { onDelete: "cascade" }),
    index: integer("index").notNull(),
    data: bytea("data").notNull(),
  },
  (t) => [primaryKey({ columns: [t.fileId, t.index] })],
);

/**
 * Files whose objects still have to be removed from the object store. Filled by a trigger on `book_files`
 * (see the migration), so files deleted by a cascade are not missed. No foreign key: the file is gone.
 */
export const fileDeletions = pgTable("file_deletions", {
  fileId: uuid("file_id").primaryKey(),
  size: integer("size").notNull(),
  createdAt: createdAt(),
});

export const readingSessions = pgTable(
  "reading_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    readOn: date("read_on", { mode: "string" }).notNull(),
    startPage: integer("start_page").notNull(),
    endPage: integer("end_page").notNull(),
    minutes: integer("minutes"),
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("sessions_user_date_idx").on(t.userId, t.readOn),
    index("sessions_book_idx").on(t.bookId),
    check("sessions_pages_check", sql`${t.startPage} >= 1 and ${t.endPage} >= ${t.startPage}`),
    check("sessions_minutes_check", sql`${t.minutes} between 1 and 1440`),
  ],
);

export const readingGoals = pgTable(
  "reading_goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    type: goalType("type").notNull(),
    target: integer("target").notNull(),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }),
    status: goalStatus("status").notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("goals_user_status_idx").on(t.userId, t.status),
    check("goals_target_check", sql`${t.target} > 0`),
    check("goals_dates_check", sql`${t.endsOn} >= ${t.startsOn}`),
  ],
);

/** When the user plans to read; at most one per account. */
export const readingSchedules = pgTable(
  "reading_schedules",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    /** "HH:MM" in the user's time zone. */
    readAt: text("read_at").notNull(),
    /** 1 Monday to 7 Sunday */
    weekdays: integer("weekdays").array().notNull(),
    enabled: boolean("enabled").notNull().default(true),
    /** Days before this one never count as missed. */
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("schedules_read_at_check", sql`${t.readAt} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`),
    check("schedules_weekdays_check", sql`cardinality(${t.weekdays}) between 1 and 7 and ${t.weekdays} <@ array[1, 2, 3, 4, 5, 6, 7]`),
  ],
);

export const readingJournals = pgTable(
  "reading_journals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    bookId: uuid("book_id").references(() => books.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    entryDate: date("entry_date", { mode: "string" }).notNull(),
    content: text("content").notNull(),
    feelings: text("feelings"),
    lessons: text("lessons"),
    searchText: text("search_text").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("journals_user_date_idx").on(t.userId, t.entryDate), index("journals_book_idx").on(t.bookId)],
);

export const knowledgeNotes = pgTable(
  "knowledge_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    bookId: uuid("book_id").references(() => books.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    content: text("content").notNull(),
    type: noteType("type").notNull().default("knowledge"),
    sourceType: sourceType("source_type").notNull().default("other"),
    sourceTitle: text("source_title"),
    sourceAuthor: text("source_author"),
    sourceUrl: text("source_url"),
    /** 1 low, 2 medium, 3 high */
    importance: integer("importance"),
    isFavorite: boolean("is_favorite").notNull().default(false),
    isPinned: boolean("is_pinned").notNull().default(false),
    searchText: text("search_text").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("notes_user_updated_idx").on(t.userId, t.updatedAt),
    index("notes_book_idx").on(t.bookId),
    check("notes_importance_check", sql`${t.importance} between 1 and 3`),
  ],
);

export const highlights = pgTable(
  "highlights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    bookId: uuid("book_id").references(() => books.id, { onDelete: "set null" }),
    quote: text("quote").notNull(),
    source: text("source"),
    page: integer("page"),
    comment: text("comment"),
    savedOn: date("saved_on", { mode: "string" }).notNull(),
    isFavorite: boolean("is_favorite").notNull().default(false),
    searchText: text("search_text").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("highlights_user_created_idx").on(t.userId, t.createdAt),
    index("highlights_book_idx").on(t.bookId),
    check("highlights_page_check", sql`${t.page} > 0`),
  ],
);

export const topics = pgTable(
  "topics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    description: text("description"),
    searchText: text("search_text").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("topics_user_name_unique").on(t.userId, t.normalizedName)],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    searchText: text("search_text").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [unique("tags_user_name_unique").on(t.userId, t.normalizedName)],
);

export const bookTopics = pgTable(
  "book_topics",
  {
    bookId: uuid("book_id").notNull().references(() => books.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.bookId, t.topicId] }), index("book_topics_topic_idx").on(t.topicId)],
);

export const noteTopics = pgTable(
  "note_topics",
  {
    noteId: uuid("note_id").notNull().references(() => knowledgeNotes.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id").notNull().references(() => topics.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.topicId] }), index("note_topics_topic_idx").on(t.topicId)],
);

export const noteTags = pgTable(
  "note_tags",
  {
    noteId: uuid("note_id").notNull().references(() => knowledgeNotes.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.tagId] }), index("note_tags_tag_idx").on(t.tagId)],
);

export const highlightTags = pgTable(
  "highlight_tags",
  {
    highlightId: uuid("highlight_id").notNull().references(() => highlights.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.highlightId, t.tagId] }), index("highlight_tags_tag_idx").on(t.tagId)],
);

/** Undirected: the smaller id is always stored in note_a_id, so A-B and B-A are the same row. */
export const noteLinks = pgTable(
  "note_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerId(),
    noteAId: uuid("note_a_id").notNull().references(() => knowledgeNotes.id, { onDelete: "cascade" }),
    noteBId: uuid("note_b_id").notNull().references(() => knowledgeNotes.id, { onDelete: "cascade" }),
    reason: text("reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("note_links_pair_unique").on(t.noteAId, t.noteBId),
    index("note_links_b_idx").on(t.noteBId),
    index("note_links_user_idx").on(t.userId),
    check("note_links_order_check", sql`${t.noteAId} < ${t.noteBId}`),
  ],
);
