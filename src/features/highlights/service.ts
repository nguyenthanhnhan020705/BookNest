import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db, type DbOrTx } from "@/db";
import { books, highlights, highlightTags, tags } from "@/db/schema";
import { syncTags } from "@/features/taxonomy/service";
import { NotFoundError, UserError } from "@/lib/errors";
import { assertOwned } from "@/lib/owned";
import { PAGE_SIZE, toPaged, type Paged } from "@/lib/paging";
import { buildSearchText, matchesSearch } from "@/lib/text";
import { isUuid } from "@/lib/validation";
import { highlightSchema } from "./schema";

export type Highlight = {
  id: string; quote: string; source: string | null; page: number | null; comment: string | null;
  savedOn: string; isFavorite: boolean; createdAt: Date; updatedAt: Date;
  bookId: string | null; bookTitle: string | null; bookAuthor: string | null;
  tags: { id: string; name: string }[];
};

export type HighlightFilters = { q?: string; book?: string; tag?: string; favorite?: boolean; page?: number };

const COLUMNS = {
  id: highlights.id, quote: highlights.quote, source: highlights.source, page: highlights.page,
  comment: highlights.comment, savedOn: highlights.savedOn, isFavorite: highlights.isFavorite,
  createdAt: highlights.createdAt, updatedAt: highlights.updatedAt,
  bookId: highlights.bookId, bookTitle: books.title, bookAuthor: books.author,
};

async function withTags(rows: Omit<Highlight, "tags">[]): Promise<Highlight[]> {
  if (rows.length === 0) return [];
  const found = await db
    .select({ highlightId: highlightTags.highlightId, id: tags.id, name: tags.name })
    .from(highlightTags).innerJoin(tags, eq(tags.id, highlightTags.tagId))
    .where(inArray(highlightTags.highlightId, rows.map((row) => row.id)))
    .orderBy(asc(tags.searchText));
  return rows.map((row) => ({
    ...row,
    tags: found.filter((tag) => tag.highlightId === row.id).map(({ id, name }) => ({ id, name })),
  }));
}

export async function listHighlights(userId: string, filters: HighlightFilters = {}): Promise<Paged<Highlight>> {
  const page = filters.page ?? 1;
  const where = and(
    eq(highlights.userId, userId),
    matchesSearch(highlights.searchText, filters.q),
    isUuid(filters.book) ? eq(highlights.bookId, filters.book) : undefined,
    isUuid(filters.tag)
      ? inArray(highlights.id, db.select({ id: highlightTags.highlightId }).from(highlightTags).where(eq(highlightTags.tagId, filters.tag)))
      : undefined,
    filters.favorite ? eq(highlights.isFavorite, true) : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db.select(COLUMNS).from(highlights).leftJoin(books, eq(books.id, highlights.bookId)).where(where)
      .orderBy(desc(highlights.createdAt), desc(highlights.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(highlights).where(where),
  ]);
  return toPaged(await withTags(rows), total?.value ?? 0, page);
}

export async function getHighlight(userId: string, id: string): Promise<Highlight> {
  if (!isUuid(id)) throw new NotFoundError();
  const rows = await db.select(COLUMNS).from(highlights).leftJoin(books, eq(books.id, highlights.bookId))
    .where(and(eq(highlights.id, id), eq(highlights.userId, userId)));
  const [highlight] = await withTags(rows);
  if (!highlight) throw new NotFoundError();
  return highlight;
}

async function prepare(userId: string, input: unknown, tx: DbOrTx) {
  const { tags: tagNames, ...values } = highlightSchema.parse(input);
  if (values.bookId) {
    await assertOwned(userId, books, [values.bookId], tx);
    const [book] = await tx.select({ totalPages: books.totalPages }).from(books).where(eq(books.id, values.bookId));
    if (values.page && book?.totalPages && values.page > book.totalPages) {
      const message = `Cuốn sách này chỉ có ${book.totalPages} trang.`;
      throw new UserError(message, { page: message });
    }
  }
  return { tagNames, values: { ...values, searchText: buildSearchText(values.quote, values.comment, values.source) } };
}

export function createHighlight(userId: string, input: unknown): Promise<{ id: string }> {
  return db.transaction(async (tx) => {
    const { tagNames, values } = await prepare(userId, input, tx);
    const [row] = await tx.insert(highlights).values({ ...values, userId }).returning({ id: highlights.id });
    await syncTags(userId, { highlightId: row!.id }, tagNames, tx);
    return row!;
  });
}

export function updateHighlight(userId: string, id: string, input: unknown): Promise<{ id: string }> {
  return db.transaction(async (tx) => {
    const { tagNames, values } = await prepare(userId, input, tx);
    const [row] = await tx.update(highlights).set(values)
      .where(and(eq(highlights.id, id), eq(highlights.userId, userId))).returning({ id: highlights.id });
    if (!row) throw new NotFoundError();
    await syncTags(userId, { highlightId: id }, tagNames, tx);
    return row;
  });
}

export async function setHighlightFavorite(userId: string, id: string, isFavorite: boolean): Promise<void> {
  // A bookmark is not an edit, so updated_at keeps its value.
  const rows = await db.update(highlights).set({ isFavorite, updatedAt: sql`${highlights.updatedAt}` })
    .where(and(eq(highlights.id, id), eq(highlights.userId, userId))).returning({ id: highlights.id });
  if (rows.length === 0) throw new NotFoundError();
}

export async function deleteHighlight(userId: string, id: string): Promise<void> {
  const rows = await db.delete(highlights)
    .where(and(eq(highlights.id, id), eq(highlights.userId, userId))).returning({ id: highlights.id });
  if (rows.length === 0) throw new NotFoundError();
}
