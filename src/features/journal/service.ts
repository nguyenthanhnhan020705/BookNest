import { and, count, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { books, readingJournals } from "@/db/schema";
import { isValidDate } from "@/lib/dates";
import { NotFoundError } from "@/lib/errors";
import { assertOwned } from "@/lib/owned";
import { PAGE_SIZE, toPaged, type Paged } from "@/lib/paging";
import { buildSearchText, excerpt, matchesSearch } from "@/lib/text";
import { isUuid } from "@/lib/validation";
import { journalSchema, type JournalInput } from "./schema";

export type JournalFilters = { q?: string; bookId?: string; from?: string; to?: string; page?: number };
export type JournalListItem = {
  id: string; title: string; entryDate: string; excerpt: string; bookId: string | null; bookTitle: string | null;
};
export type JournalDetail = typeof readingJournals.$inferSelect & { bookTitle: string | null };

const owned = (userId: string, id: string) => and(eq(readingJournals.id, id), eq(readingJournals.userId, userId));

/** Malformed filter values, for example from an edited URL, are ignored. */
export async function listJournals(userId: string, filters: JournalFilters = {}): Promise<Paged<JournalListItem>> {
  const page = filters.page ?? 1;
  const where = and(
    eq(readingJournals.userId, userId),
    matchesSearch(readingJournals.searchText, filters.q),
    isUuid(filters.bookId) ? eq(readingJournals.bookId, filters.bookId) : undefined,
    filters.from && isValidDate(filters.from) ? gte(readingJournals.entryDate, filters.from) : undefined,
    filters.to && isValidDate(filters.to) ? lte(readingJournals.entryDate, filters.to) : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db.select({
      id: readingJournals.id, title: readingJournals.title, entryDate: readingJournals.entryDate,
      content: readingJournals.content, bookId: readingJournals.bookId, bookTitle: books.title,
    }).from(readingJournals)
      .leftJoin(books, eq(books.id, readingJournals.bookId))
      .where(where)
      .orderBy(desc(readingJournals.entryDate), desc(readingJournals.createdAt), desc(readingJournals.id))
      .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(readingJournals).where(where),
  ]);
  return toPaged(rows.map(({ content, ...row }) => ({ ...row, excerpt: excerpt(content) })), total?.value ?? 0, page);
}

export async function getJournal(userId: string, id: string): Promise<JournalDetail> {
  if (!isUuid(id)) throw new NotFoundError("Không tìm thấy mục nhật ký này.");
  const [row] = await db.select({ journal: readingJournals, bookTitle: books.title }).from(readingJournals)
    .leftJoin(books, eq(books.id, readingJournals.bookId)).where(owned(userId, id));
  if (!row) throw new NotFoundError("Không tìm thấy mục nhật ký này.");
  return { ...row.journal, bookTitle: row.bookTitle };
}

async function toRow(userId: string, input: JournalInput) {
  const values = journalSchema.parse(input);
  await assertOwned(userId, books, [values.bookId]);
  const title = values.title ?? (excerpt(values.content, 60) || "Nhật ký đọc");
  return { ...values, title, searchText: buildSearchText(title, values.content, values.feelings, values.lessons) };
}

export async function createJournal(userId: string, input: JournalInput): Promise<string> {
  const [row] = await db.insert(readingJournals).values({ ...(await toRow(userId, input)), userId })
    .returning({ id: readingJournals.id });
  return row!.id;
}

export async function updateJournal(userId: string, id: string, input: JournalInput): Promise<string> {
  const [row] = await db.update(readingJournals).set(await toRow(userId, input)).where(owned(userId, id))
    .returning({ id: readingJournals.id });
  if (!row) throw new NotFoundError("Không tìm thấy mục nhật ký này.");
  return row.id;
}

export async function deleteJournal(userId: string, id: string): Promise<void> {
  const deleted = await db.delete(readingJournals).where(owned(userId, id)).returning({ id: readingJournals.id });
  if (deleted.length === 0) throw new NotFoundError("Không tìm thấy mục nhật ký này.");
}
