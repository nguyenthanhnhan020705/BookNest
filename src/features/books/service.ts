import { and, asc, count, desc, eq, inArray, isNotNull, max, sql, type SQL } from "drizzle-orm";
import { db, type DbOrTx } from "@/db";
import {
  books, bookTopics, highlights, knowledgeNotes, readingJournals, readingSessions, topics,
} from "@/db/schema";
import { syncTopics } from "@/features/taxonomy/service";
import { NotFoundError, UserError } from "@/lib/errors";
import type { BookStatus } from "@/lib/labels";
import { PAGE_SIZE, toPaged, type Paged } from "@/lib/paging";
import { buildSearchText, cleanName, matchesSearch } from "@/lib/text";
import { bookSchema, statusSchema, type BookSort } from "./schema";

export type Book = typeof books.$inferSelect;
export type BookDetail = Book & { topics: { id: string; name: string }[] };

export type BookFilters = {
  q?: string; status?: BookStatus; genre?: string; topicId?: string; sort?: BookSort; page?: number;
};

// search_text is "<title> <author>" with one character per original character,
// so its tail is the author without diacritics, which sorts correctly in any collation.
const authorKey = sql`right(${books.searchText}, char_length(${books.author}))`;
const progressKey = sql`case when ${books.status} = 'completed' then 1
  when ${books.totalPages} is null then null
  else least(1, ${books.pagesRead}::numeric / ${books.totalPages}) end`;

const ORDER: Record<BookSort, SQL[]> = {
  created: [desc(books.createdAt)],
  updated: [desc(books.updatedAt)],
  title: [asc(books.searchText)],
  author: [sql`${authorKey} asc nulls last`, asc(books.searchText)],
  progress: [sql`${progressKey} desc nulls last`, asc(books.searchText)],
};

export async function listBooks(userId: string, filters: BookFilters = {}): Promise<Paged<Book>> {
  const page = filters.page ?? 1;
  const where = and(
    eq(books.userId, userId),
    matchesSearch(books.searchText, filters.q),
    filters.status && eq(books.status, filters.status),
    filters.genre ? eq(books.genre, filters.genre) : undefined,
    filters.topicId
      ? inArray(books.id, db.select({ id: bookTopics.bookId }).from(bookTopics).where(eq(bookTopics.topicId, filters.topicId)))
      : undefined,
  );
  const [items, [total]] = await Promise.all([
    db.select().from(books).where(where)
      .orderBy(...ORDER[filters.sort ?? "created"], asc(books.id))
      .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(books).where(where),
  ]);
  return toPaged(items, total?.value ?? 0, page);
}

export function listReadingBooks(userId: string): Promise<Book[]> {
  return db.select().from(books)
    .where(and(eq(books.userId, userId), eq(books.status, "reading")))
    .orderBy(desc(books.updatedAt), asc(books.id));
}

export async function listGenres(userId: string): Promise<string[]> {
  const rows = await db.selectDistinct({ genre: books.genre }).from(books)
    .where(and(eq(books.userId, userId), isNotNull(books.genre)));
  return rows.map((row) => row.genre!).sort((a, b) => a.localeCompare(b, "vi"));
}

export async function getBook(userId: string, id: string): Promise<BookDetail> {
  const [book] = await db.select().from(books).where(and(eq(books.id, id), eq(books.userId, userId)));
  if (!book) throw new NotFoundError("Không tìm thấy cuốn sách này.");
  const bookTopicRows = await db.select({ id: topics.id, name: topics.name }).from(bookTopics)
    .innerJoin(topics, eq(topics.id, bookTopics.topicId))
    .where(and(eq(bookTopics.bookId, id), eq(topics.userId, userId))).orderBy(asc(topics.searchText));
  return { ...book, topics: bookTopicRows };
}

/** Locks the row so that concurrent changes to a book and its sessions run one after another. */
export async function lockBook(userId: string, id: string, tx: DbOrTx): Promise<Book> {
  const [book] = await tx.select().from(books).where(and(eq(books.id, id), eq(books.userId, userId))).for("update");
  if (!book) throw new NotFoundError("Không tìm thấy cuốn sách này.");
  return book;
}

type StatusDates = { status: BookStatus; startedOn: string | null; finishedOn: string | null };

/** A finish date exists only on completed books; missing dates are filled when the status calls for them. */
function resolveDates(next: StatusDates, previous: BookStatus | null, today: string): StatusDates {
  const { status } = next;
  const startedOn = next.startedOn ?? (status === "reading" && previous !== "reading" ? today : null);
  const finishedOn = status === "completed" ? (next.finishedOn ?? today) : null;
  if (startedOn && startedOn > today) {
    throw new UserError("Ngày bắt đầu không được ở tương lai.", { startedOn: "Ngày bắt đầu không được ở tương lai." });
  }
  if (finishedOn && finishedOn > today) {
    throw new UserError("Ngày hoàn thành không được ở tương lai.", { finishedOn: "Ngày hoàn thành không được ở tương lai." });
  }
  return { status, startedOn, finishedOn };
}

function parseBook(input: unknown) {
  const { topicIds, ...values } = bookSchema.parse(input);
  const title = cleanName(values.title);
  const author = values.author && cleanName(values.author);
  const genre = values.genre && cleanName(values.genre);
  return { topicIds, values: { ...values, title, author, genre, searchText: buildSearchText(title, author) } };
}

export async function createBook(userId: string, input: unknown, today: string): Promise<{ id: string }> {
  const { topicIds, values } = parseBook(input);
  const dates = resolveDates(values, null, today);
  return db.transaction(async (tx) => {
    const [book] = await tx.insert(books).values({ ...values, ...dates, userId }).returning({ id: books.id });
    await syncTopics(userId, { bookId: book!.id }, topicIds, tx);
    return book!;
  });
}

export async function updateBook(userId: string, id: string, input: unknown, today: string): Promise<{ id: string }> {
  const { topicIds, values } = parseBook(input);
  return db.transaction(async (tx) => {
    const book = await lockBook(userId, id, tx);
    const dates = resolveDates(values, book.status, today);
    if (values.totalPages !== null) {
      const [row] = await tx.select({ value: max(readingSessions.endPage), lastOn: max(readingSessions.readOn) }).from(readingSessions)
        .where(eq(readingSessions.bookId, id));
      if (row?.value && values.totalPages < row.value) {
        const message = `Bạn đã ghi nhận đọc đến trang ${row.value}, nên tổng số trang không thể nhỏ hơn.`;
        throw new UserError(message, { totalPages: message });
      }
      // The page count was the missing piece: every page had already been read.
      const nowFull = values.totalPages !== book.totalPages && book.pagesRead >= values.totalPages;
      if (nowFull && row?.lastOn && values.status === book.status && book.status !== "completed") {
        dates.status = "completed";
        dates.finishedOn = row.lastOn;
        if (dates.startedOn && dates.startedOn > row.lastOn) dates.startedOn = null;
      }
    }
    await tx.update(books).set({ ...values, ...dates }).where(eq(books.id, id));
    await syncTopics(userId, { bookId: id }, topicIds, tx);
    return { id };
  });
}

export async function setBookStatus(userId: string, id: string, status: unknown, today: string): Promise<void> {
  const next = statusSchema.parse(status);
  await db.transaction(async (tx) => {
    const book = await lockBook(userId, id, tx);
    if (book.status === next) return;
    await tx.update(books)
      .set(resolveDates({ status: next, startedOn: book.startedOn, finishedOn: null }, book.status, today))
      .where(eq(books.id, id));
  });
}

/** Sessions and the cover go with the book; journals, notes and highlights only lose their link. */
export async function deleteBook(userId: string, id: string): Promise<void> {
  const deleted = await db.delete(books).where(and(eq(books.id, id), eq(books.userId, userId))).returning({ id: books.id });
  if (deleted.length === 0) throw new NotFoundError("Không tìm thấy cuốn sách này.");
}

const RELATED_LIMIT = 20;

export type RelatedContent = {
  counts: { sessions: number; journals: number; notes: number; highlights: number };
  journals: { id: string; title: string; entryDate: string }[];
  notes: { id: string; title: string; type: typeof knowledgeNotes.$inferSelect.type }[];
  highlights: { id: string; quote: string; page: number | null }[];
};

/** Exact counts, plus the most recent journals and notes. All quotes are included: no other page lists them. */
export async function getRelatedContent(userId: string, bookId: string): Promise<RelatedContent> {
  const inJournals = and(eq(readingJournals.userId, userId), eq(readingJournals.bookId, bookId));
  const inNotes = and(eq(knowledgeNotes.userId, userId), eq(knowledgeNotes.bookId, bookId));
  const inHighlights = and(eq(highlights.userId, userId), eq(highlights.bookId, bookId));
  const [sessions, journals, notes, quotes, journalItems, noteItems, highlightItems] = await Promise.all([
    db.$count(readingSessions, and(eq(readingSessions.userId, userId), eq(readingSessions.bookId, bookId))),
    db.$count(readingJournals, inJournals),
    db.$count(knowledgeNotes, inNotes),
    db.$count(highlights, inHighlights),
    db.select({ id: readingJournals.id, title: readingJournals.title, entryDate: readingJournals.entryDate })
      .from(readingJournals).where(inJournals).orderBy(desc(readingJournals.entryDate)).limit(RELATED_LIMIT),
    db.select({ id: knowledgeNotes.id, title: knowledgeNotes.title, type: knowledgeNotes.type })
      .from(knowledgeNotes).where(inNotes).orderBy(desc(knowledgeNotes.updatedAt)).limit(RELATED_LIMIT),
    db.select({ id: highlights.id, quote: highlights.quote, page: highlights.page })
      .from(highlights).where(inHighlights).orderBy(desc(highlights.createdAt)),
  ]);
  return {
    counts: { sessions, journals, notes, highlights: quotes },
    journals: journalItems, notes: noteItems, highlights: highlightItems,
  };
}
