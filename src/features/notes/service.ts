import { and, asc, count, desc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { books, knowledgeNotes, noteTags, noteTopics, tags, topics } from "@/db/schema";
import { syncTags, syncTopics } from "@/features/taxonomy/service";
import { NotFoundError } from "@/lib/errors";
import { NOTE_TYPE_LABELS, SOURCE_TYPE_LABELS, type NoteType, type SourceType } from "@/lib/labels";
import { assertOwned } from "@/lib/owned";
import { PAGE_SIZE, toPaged, type Paged } from "@/lib/paging";
import { buildSearchText, excerpt, matchesSearch } from "@/lib/text";
import { isUuid } from "@/lib/validation";
import { noteSchema, type NoteInput } from "./schema";

type Named = { id: string; name: string };
type NoteRow = typeof knowledgeNotes.$inferSelect;

export type NoteFilters = {
  q?: string; type?: string; source?: string; topic?: string; tag?: string; favorite?: boolean; page?: number;
};
export type NoteListItem = Pick<
  NoteRow, "id" | "title" | "type" | "sourceType" | "sourceTitle" | "importance" | "isFavorite" | "isPinned" | "updatedAt"
> & { excerpt: string; bookTitle: string | null; topics: Named[]; tags: Named[] };
export type NoteDetail = Omit<NoteRow, "userId" | "searchText"> & {
  book: { id: string; title: string } | null; topics: Named[]; tags: Named[];
};

const { userId: ownerColumn, searchText: searchColumn, ...noteColumns } = getTableColumns(knowledgeNotes);

const owned = (userId: string, id: string) => and(eq(knowledgeNotes.id, id), eq(ownerColumn, userId));

function parseNote(input: NoteInput) {
  const { topicIds, tags: tagNames, ...fields } = noteSchema.parse(input);
  const searchText = buildSearchText(fields.title, fields.content, fields.sourceTitle, fields.sourceAuthor);
  return { topicIds, tagNames, values: { ...fields, searchText } };
}

export async function createNote(userId: string, input: NoteInput): Promise<{ id: string }> {
  const { topicIds, tagNames, values } = parseNote(input);
  return db.transaction(async (tx) => {
    await assertOwned(userId, books, [values.bookId], tx);
    const [note] = await tx.insert(knowledgeNotes).values({ ...values, userId }).returning({ id: knowledgeNotes.id });
    await syncTopics(userId, { noteId: note!.id }, topicIds, tx);
    await syncTags(userId, { noteId: note!.id }, tagNames, tx);
    return note!;
  });
}

export async function updateNote(userId: string, id: string, input: NoteInput): Promise<{ id: string }> {
  const { topicIds, tagNames, values } = parseNote(input);
  return db.transaction(async (tx) => {
    await assertOwned(userId, books, [values.bookId], tx);
    const [note] = await tx.update(knowledgeNotes).set(values).where(owned(userId, id)).returning({ id: knowledgeNotes.id });
    if (!note) throw new NotFoundError();
    await syncTopics(userId, { noteId: id }, topicIds, tx);
    await syncTags(userId, { noteId: id }, tagNames, tx);
    return note;
  });
}

/** Links to other notes are removed by the database; the other notes stay. */
export async function deleteNote(userId: string, id: string): Promise<void> {
  const deleted = await db.delete(knowledgeNotes).where(owned(userId, id)).returning({ id: knowledgeNotes.id });
  if (deleted.length === 0) throw new NotFoundError();
}

export async function setNoteFlag(
  userId: string, id: string, flag: "isFavorite" | "isPinned", value: boolean,
): Promise<void> {
  const updated = await db.update(knowledgeNotes)
    // Assigned explicitly so that marking a note does not count as editing it.
    .set({ [flag]: value, updatedAt: sql`${knowledgeNotes.updatedAt}` })
    .where(owned(userId, id)).returning({ id: knowledgeNotes.id });
  if (updated.length === 0) throw new NotFoundError();
}

async function loadTopicsAndTags(noteIds: string[]) {
  const topicsOf = new Map<string, Named[]>();
  const tagsOf = new Map<string, Named[]>();
  if (noteIds.length === 0) return { topicsOf, tagsOf };
  const [topicRows, tagRows] = await Promise.all([
    db.select({ noteId: noteTopics.noteId, id: topics.id, name: topics.name }).from(noteTopics)
      .innerJoin(topics, eq(topics.id, noteTopics.topicId))
      .where(inArray(noteTopics.noteId, noteIds)).orderBy(asc(topics.searchText)),
    db.select({ noteId: noteTags.noteId, id: tags.id, name: tags.name }).from(noteTags)
      .innerJoin(tags, eq(tags.id, noteTags.tagId))
      .where(inArray(noteTags.noteId, noteIds)).orderBy(asc(tags.searchText)),
  ]);
  const group = (rows: (Named & { noteId: string })[], target: Map<string, Named[]>) => {
    for (const { noteId, id, name } of rows) target.set(noteId, [...(target.get(noteId) ?? []), { id, name }]);
  };
  group(topicRows, topicsOf);
  group(tagRows, tagsOf);
  return { topicsOf, tagsOf };
}

export async function getNote(userId: string, id: string): Promise<NoteDetail> {
  if (!isUuid(id)) throw new NotFoundError();
  const [row] = await db
    .select({ note: noteColumns, book: { id: books.id, title: books.title } })
    .from(knowledgeNotes).leftJoin(books, eq(books.id, knowledgeNotes.bookId)).where(owned(userId, id));
  if (!row) throw new NotFoundError();
  const { topicsOf, tagsOf } = await loadTopicsAndTags([row.note.id]);
  return { ...row.note, book: row.book, topics: topicsOf.get(row.note.id) ?? [], tags: tagsOf.get(row.note.id) ?? [] };
}

/** Pinned notes first, then the most recently edited. Unknown filter values match nothing. */
export async function listNotes(userId: string, filters: NoteFilters = {}): Promise<Paged<NoteListItem>> {
  const { q, type, source, topic, tag, favorite, page = 1 } = filters;
  const valid =
    (!type || Object.hasOwn(NOTE_TYPE_LABELS, type)) && (!source || Object.hasOwn(SOURCE_TYPE_LABELS, source)) &&
    (!topic || isUuid(topic)) && (!tag || isUuid(tag));
  if (!valid) return toPaged([], 0, 1);

  const where = and(
    eq(ownerColumn, userId),
    matchesSearch(searchColumn, q),
    type ? eq(knowledgeNotes.type, type as NoteType) : undefined,
    source ? eq(knowledgeNotes.sourceType, source as SourceType) : undefined,
    topic
      ? inArray(knowledgeNotes.id, db.select({ id: noteTopics.noteId }).from(noteTopics).where(eq(noteTopics.topicId, topic)))
      : undefined,
    tag
      ? inArray(knowledgeNotes.id, db.select({ id: noteTags.noteId }).from(noteTags).where(eq(noteTags.tagId, tag)))
      : undefined,
    favorite ? eq(knowledgeNotes.isFavorite, true) : undefined,
  );
  const [rows, [totals]] = await Promise.all([
    db.select({
      id: knowledgeNotes.id, title: knowledgeNotes.title, type: knowledgeNotes.type,
      sourceType: knowledgeNotes.sourceType, sourceTitle: knowledgeNotes.sourceTitle,
      importance: knowledgeNotes.importance, isFavorite: knowledgeNotes.isFavorite, isPinned: knowledgeNotes.isPinned,
      updatedAt: knowledgeNotes.updatedAt, bookTitle: books.title,
      start: sql<string>`left(${knowledgeNotes.content}, 600)`,
    })
      .from(knowledgeNotes).leftJoin(books, eq(books.id, knowledgeNotes.bookId)).where(where)
      .orderBy(desc(knowledgeNotes.isPinned), desc(knowledgeNotes.updatedAt), asc(knowledgeNotes.id))
      .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(knowledgeNotes).where(where),
  ]);
  const { topicsOf, tagsOf } = await loadTopicsAndTags(rows.map((row) => row.id));
  const items = rows.map(({ start, ...row }) => ({
    ...row, excerpt: excerpt(start), topics: topicsOf.get(row.id) ?? [], tags: tagsOf.get(row.id) ?? [],
  }));
  return toPaged(items, totals?.total ?? 0, page);
}
