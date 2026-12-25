import { asc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type DbOrTx } from "@/db";
import {
  books, bookTopics, highlights, highlightTags, knowledgeNotes, noteLinks, noteTags, noteTopics,
  readingGoals, readingJournals, readingSchedules, readingSessions, tags, topics, user, userSettings,
} from "@/db/schema";
import { toCsv, type Row } from "./csv";
import { DATASETS, type Dataset } from "./datasets";

/** Written out so that an empty dataset still exports its header row. */
const COLUMNS: Record<Dataset, string[]> = {
  books: ["id", "title", "author", "isbn", "publisher", "publishedYear", "genre", "totalPages", "language", "description",
    "status", "rating", "startedOn", "finishedOn", "pagesRead", "topics", "topicIds", "createdAt", "updatedAt"],
  sessions: ["id", "bookId", "bookTitle", "readOn", "startPage", "endPage", "minutes", "note", "createdAt", "updatedAt"],
  goals: ["id", "type", "target", "startsOn", "endsOn", "status", "createdAt", "updatedAt"],
  journals: ["id", "bookId", "bookTitle", "title", "entryDate", "content", "feelings", "lessons", "createdAt", "updatedAt"],
  notes: ["id", "title", "content", "type", "sourceType", "sourceTitle", "sourceAuthor", "sourceUrl", "bookId", "bookTitle",
    "importance", "isFavorite", "isPinned", "topics", "topicIds", "tags", "tagIds", "createdAt", "updatedAt"],
  highlights: ["id", "quote", "comment", "bookId", "bookTitle", "source", "page", "savedOn", "isFavorite", "tags", "tagIds",
    "createdAt", "updatedAt"],
  topics: ["id", "name", "description", "createdAt", "updatedAt"],
  tags: ["id", "name", "createdAt"],
  links: ["id", "noteAId", "noteATitle", "noteBId", "noteBTitle", "reason", "createdAt", "updatedAt"],
};

type Label = { ownerId: string; id: string; name: string };

/** Adds e.g. `topics` (names) and `topicIds` to each row. */
function attach(rows: Row[], labels: Label[], names: string, ids: string): Row[] {
  const byOwner = new Map<string, Label[]>();
  for (const label of labels) byOwner.set(label.ownerId, [...(byOwner.get(label.ownerId) ?? []), label]);
  return rows.map((row) => {
    const own = byOwner.get(row.id as string) ?? [];
    return { ...row, [names]: own.map((l) => l.name), [ids]: own.map((l) => l.id) };
  });
}

const LOADERS: Record<Dataset, (userId: string, tx: DbOrTx) => Promise<Row[]>> = {
  async books(userId, tx) {
    const rows = await tx.select().from(books).where(eq(books.userId, userId)).orderBy(asc(books.createdAt), asc(books.id));
    const labels = await tx.select({ ownerId: bookTopics.bookId, id: topics.id, name: topics.name })
      .from(bookTopics).innerJoin(topics, eq(topics.id, bookTopics.topicId))
      .where(eq(topics.userId, userId)).orderBy(asc(topics.name));
    return attach(rows, labels, "topics", "topicIds");
  },
  async sessions(userId, tx) {
    const rows = await tx.select({ row: readingSessions, bookTitle: books.title })
      .from(readingSessions).innerJoin(books, eq(books.id, readingSessions.bookId))
      .where(eq(readingSessions.userId, userId))
      .orderBy(asc(readingSessions.readOn), asc(readingSessions.createdAt), asc(readingSessions.id));
    return rows.map(({ row, bookTitle }) => ({ ...row, bookTitle }));
  },
  goals: (userId, tx) => tx.select().from(readingGoals)
    .where(eq(readingGoals.userId, userId)).orderBy(asc(readingGoals.createdAt), asc(readingGoals.id)),
  async journals(userId, tx) {
    const rows = await tx.select({ row: readingJournals, bookTitle: books.title })
      .from(readingJournals).leftJoin(books, eq(books.id, readingJournals.bookId))
      .where(eq(readingJournals.userId, userId))
      .orderBy(asc(readingJournals.entryDate), asc(readingJournals.createdAt), asc(readingJournals.id));
    return rows.map(({ row, bookTitle }) => ({ ...row, bookTitle }));
  },
  async notes(userId, tx) {
    const rows = await tx.select({ row: knowledgeNotes, bookTitle: books.title })
      .from(knowledgeNotes).leftJoin(books, eq(books.id, knowledgeNotes.bookId))
      .where(eq(knowledgeNotes.userId, userId)).orderBy(asc(knowledgeNotes.createdAt), asc(knowledgeNotes.id));
    const topicLabels = await tx.select({ ownerId: noteTopics.noteId, id: topics.id, name: topics.name })
      .from(noteTopics).innerJoin(topics, eq(topics.id, noteTopics.topicId))
      .where(eq(topics.userId, userId)).orderBy(asc(topics.name));
    const tagLabels = await tx.select({ ownerId: noteTags.noteId, id: tags.id, name: tags.name })
      .from(noteTags).innerJoin(tags, eq(tags.id, noteTags.tagId))
      .where(eq(tags.userId, userId)).orderBy(asc(tags.name));
    const flat = rows.map(({ row, bookTitle }) => ({ ...row, bookTitle }));
    return attach(attach(flat, topicLabels, "topics", "topicIds"), tagLabels, "tags", "tagIds");
  },
  async highlights(userId, tx) {
    const rows = await tx.select({ row: highlights, bookTitle: books.title })
      .from(highlights).leftJoin(books, eq(books.id, highlights.bookId))
      .where(eq(highlights.userId, userId)).orderBy(asc(highlights.createdAt), asc(highlights.id));
    const labels = await tx.select({ ownerId: highlightTags.highlightId, id: tags.id, name: tags.name })
      .from(highlightTags).innerJoin(tags, eq(tags.id, highlightTags.tagId))
      .where(eq(tags.userId, userId)).orderBy(asc(tags.name));
    return attach(rows.map(({ row, bookTitle }) => ({ ...row, bookTitle })), labels, "tags", "tagIds");
  },
  topics: (userId, tx) => tx.select().from(topics)
    .where(eq(topics.userId, userId)).orderBy(asc(topics.name), asc(topics.id)),
  tags: (userId, tx) => tx.select().from(tags).where(eq(tags.userId, userId)).orderBy(asc(tags.name), asc(tags.id)),
  async links(userId, tx) {
    const a = alias(knowledgeNotes, "note_a");
    const b = alias(knowledgeNotes, "note_b");
    const rows = await tx.select({ row: noteLinks, noteATitle: a.title, noteBTitle: b.title })
      .from(noteLinks).innerJoin(a, eq(a.id, noteLinks.noteAId)).innerJoin(b, eq(b.id, noteLinks.noteBId))
      .where(eq(noteLinks.userId, userId)).orderBy(asc(noteLinks.createdAt), asc(noteLinks.id));
    return rows.map(({ row, ...titles }) => ({ ...row, ...titles }));
  },
};

/** Keeps only the documented columns, which leaves out user ids and search helper columns. */
export async function getDataset(userId: string, dataset: Dataset, tx: DbOrTx = db): Promise<Row[]> {
  const rows = await LOADERS[dataset](userId, tx);
  return rows.map((row) => Object.fromEntries(COLUMNS[dataset].map((column) => [column, row[column] ?? null])));
}

export async function getDatasetCsv(userId: string, dataset: Dataset): Promise<string> {
  return toCsv(COLUMNS[dataset], await getDataset(userId, dataset));
}

export async function getBackup(userId: string, now: Date = new Date()) {
  // One snapshot, so relations in the file always point at records in the file.
  return db.transaction(async (tx) => {
    const [profile] = await tx.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, userId));
    const [settings] = await tx.select({
      timezone: userSettings.timezone, theme: userSettings.theme, libraryView: userSettings.libraryView,
      defaultGoalType: userSettings.defaultGoalType, defaultGoalTarget: userSettings.defaultGoalTarget,
    }).from(userSettings).where(eq(userSettings.userId, userId));
    const [readingSchedule] = await tx.select({
      readAt: readingSchedules.readAt, weekdays: readingSchedules.weekdays, enabled: readingSchedules.enabled,
      startsOn: readingSchedules.startsOn, createdAt: readingSchedules.createdAt, updatedAt: readingSchedules.updatedAt,
    }).from(readingSchedules).where(eq(readingSchedules.userId, userId));
    const data = {} as Record<Dataset, Row[]>;
    for (const dataset of DATASETS) data[dataset] = await getDataset(userId, dataset, tx);
    return {
      format: "booknest-backup",
      version: 1,
      exportedAt: now.toISOString(),
      notes: ["Ảnh bìa và file PDF của sách không nằm trong file này."],
      profile: profile ?? null,
      settings: settings ?? null,
      readingSchedule: readingSchedule ?? null,
      data,
    };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}
