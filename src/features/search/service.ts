import { and, asc, count, desc, eq, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { books, highlights, knowledgeNotes, readingJournals, tags, topics } from "@/db/schema";
import { formatDate } from "@/lib/dates";
import { BOOK_STATUS_LABELS, NOTE_TYPE_LABELS } from "@/lib/labels";
import { PAGE_SIZE } from "@/lib/paging";
import { excerpt, matchesSearch, normalizeSearch } from "@/lib/text";
import type { RecordItem } from "./record-list";

export const SEARCH_LABELS = {
  books: "Sách", notes: "Ghi chú", highlights: "Trích dẫn", journals: "Nhật ký đọc", topics: "Chủ đề", tags: "Thẻ",
};
export type SearchType = keyof typeof SEARCH_LABELS;
export const SEARCH_TYPES = Object.keys(SEARCH_LABELS) as SearchType[];
export const isSearchType = (value: string | undefined): value is SearchType => value !== undefined && Object.hasOwn(SEARCH_LABELS, value);

export const GROUP_LIMIT = 5;
export const MAX_QUERY = 200;

export type SearchGroup = { type: SearchType; items: RecordItem[]; total: number };

/** The part of the text around the first matching word, so the reader sees why it matched. */
export function snippet(text: string, query: string, max = 180): string {
  const plain = excerpt(text.normalize("NFC"), Number.MAX_SAFE_INTEGER);
  const folded = Array.from(plain, (char) => normalizeSearch(char) || " ").join("");
  const hits = normalizeSearch(query).split(" ").filter(Boolean).map((word) => folded.indexOf(word)).filter((at) => at >= 0);
  const start = hits.length ? Math.max(0, Math.min(...hits) - 60) : 0;
  const end = start + max;
  return `${start > 0 ? "…" : ""}${plain.slice(start, end).trim()}${end < plain.length ? "…" : ""}`;
}

type Source = {
  table: PgTable & { userId: PgColumn; searchText: PgColumn };
  find: (where: SQL | undefined, limit: number, offset: number, query: string) => Promise<RecordItem[]>;
};

const SOURCES: Record<SearchType, Source> = {
  books: {
    table: books,
    find: async (where, limit, offset) =>
      (await db.select({ id: books.id, title: books.title, author: books.author, status: books.status }).from(books)
        .where(where).orderBy(asc(books.searchText), asc(books.id)).limit(limit).offset(offset))
        .map((row) => ({
          id: row.id, href: `/library/${row.id}`, title: row.title,
          detail: [row.author, BOOK_STATUS_LABELS[row.status]].filter(Boolean).join(" · "),
        })),
  },
  notes: {
    table: knowledgeNotes,
    find: async (where, limit, offset, query) =>
      (await db.select({ id: knowledgeNotes.id, title: knowledgeNotes.title, content: knowledgeNotes.content, type: knowledgeNotes.type })
        .from(knowledgeNotes).where(where).orderBy(desc(knowledgeNotes.updatedAt), asc(knowledgeNotes.id)).limit(limit).offset(offset))
        .map((row) => ({
          id: row.id, href: `/vault/${row.id}`, title: row.title, detail: `${NOTE_TYPE_LABELS[row.type]} · ${snippet(row.content, query)}`,
        })),
  },
  highlights: {
    table: highlights,
    find: async (where, limit, offset, query) =>
      (await db.select({ id: highlights.id, quote: highlights.quote, comment: highlights.comment, source: highlights.source })
        .from(highlights).where(where).orderBy(desc(highlights.createdAt), asc(highlights.id)).limit(limit).offset(offset))
        .map((row) => ({
          id: row.id, href: `/highlights/${row.id}`, title: `“${snippet(row.quote, query)}”`,
          detail: [row.source, row.comment && `Suy nghĩ của tôi: ${snippet(row.comment, query)}`].filter(Boolean).join(" · "),
        })),
  },
  journals: {
    table: readingJournals,
    find: async (where, limit, offset, query) =>
      (await db.select({ id: readingJournals.id, title: readingJournals.title, content: readingJournals.content, date: readingJournals.entryDate })
        .from(readingJournals).where(where).orderBy(desc(readingJournals.entryDate), asc(readingJournals.id)).limit(limit).offset(offset))
        .map((row) => ({
          id: row.id, href: `/journal/${row.id}`, title: row.title, detail: `${formatDate(row.date)} · ${snippet(row.content, query)}`,
        })),
  },
  topics: {
    table: topics,
    find: async (where, limit, offset) =>
      (await db.select({ id: topics.id, title: topics.name, detail: topics.description }).from(topics)
        .where(where).orderBy(asc(topics.searchText), asc(topics.id)).limit(limit).offset(offset))
        .map((row) => ({ ...row, href: `/topics/${row.id}` })),
  },
  tags: {
    table: tags,
    find: async (where, limit, offset) =>
      (await db.select({ id: tags.id, name: tags.name }).from(tags)
        .where(where).orderBy(asc(tags.searchText), asc(tags.id)).limit(limit).offset(offset))
        .map((row) => ({ id: row.id, href: `/topics/tags/${row.id}`, title: `#${row.name}` })),
  },
};

async function searchOne(userId: string, query: string, type: SearchType, limit: number, offset: number): Promise<SearchGroup> {
  const { table, find } = SOURCES[type];
  const where = and(eq(table.userId, userId), matchesSearch(table.searchText, query));
  const [items, [total]] = await Promise.all([
    find(where, limit, offset, query),
    db.select({ value: count() }).from(table).where(where),
  ]);
  return { type, items, total: total?.value ?? 0 };
}

/** A few results of every type, or one page of a single type. Empty groups are left out. */
export async function search(userId: string, rawQuery: string, type?: SearchType, page = 1): Promise<SearchGroup[]> {
  const query = rawQuery.slice(0, MAX_QUERY);
  if (!normalizeSearch(query)) return [];
  const groups = type
    ? [await searchOne(userId, query, type, PAGE_SIZE, (page - 1) * PAGE_SIZE)]
    : await Promise.all(SEARCH_TYPES.map((each) => searchOne(userId, query, each, GROUP_LIMIT, 0)));
  return groups.filter((group) => group.total > 0);
}
