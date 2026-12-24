import { and, asc, count, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { books, bookTopics, highlights, highlightTags, knowledgeNotes, noteTags, noteTopics, tags, topics } from "@/db/schema";
import { NotFoundError, UserError } from "@/lib/errors";
import { PAGE_SIZE, toPaged, type Paged } from "@/lib/paging";
import { buildSearchText, cleanName, excerpt, normalizeTagName } from "@/lib/text";
import { isUuid } from "@/lib/validation";
import { renameTagSchema, tagSchema, topicSchema } from "./manage-schema";

export type TopicUsage = { id: string; name: string; description: string | null; books: number; notes: number };
export type TagUsage = { id: string; name: string; notes: number; highlights: number };
/** One row of a topic or tag page. */
export type LinkedRecord = { id: string; title: string; detail: string | null };

const duplicateTopic = () => new UserError("Bạn đã có chủ đề này.", { name: "Bạn đã có chủ đề này." });
const duplicateTag = () => new UserError("Bạn đã có thẻ này.", { name: "Bạn đã có thẻ này." });

/** Two requests can pass the duplicate check together; the unique constraint then decides. */
function isUniqueViolation(error: unknown): boolean {
  const { code, cause } = (error ?? {}) as { code?: string; cause?: unknown };
  return code === "23505" || (cause !== undefined && isUniqueViolation(cause));
}

// ---- Topics ----

const topicUsage = {
  id: topics.id, name: topics.name, description: topics.description,
  // Written out in full: Drizzle drops the table name from columns of single-table selects.
  books: sql<number>`(select count(*)::int from "book_topics" where "book_topics"."topic_id" = "topics"."id")`,
  notes: sql<number>`(select count(*)::int from "note_topics" where "note_topics"."topic_id" = "topics"."id")`,
};

export function listTopicsWithUsage(userId: string): Promise<TopicUsage[]> {
  return db.select(topicUsage).from(topics).where(eq(topics.userId, userId)).orderBy(asc(topics.searchText));
}

export async function getTopic(userId: string, id: string): Promise<TopicUsage> {
  if (!isUuid(id)) throw new NotFoundError();
  const [topic] = await db.select(topicUsage).from(topics).where(and(eq(topics.id, id), eq(topics.userId, userId)));
  if (!topic) throw new NotFoundError();
  return topic;
}

function topicValues(input: unknown) {
  const { name: raw, description } = topicSchema.parse(input);
  const name = cleanName(raw);
  return { name, description, normalizedName: normalizeTagName(name), searchText: buildSearchText(name, description) };
}

export async function createTopic(userId: string, input: unknown): Promise<{ id: string }> {
  const [row] = await db.insert(topics).values({ ...topicValues(input), userId })
    .onConflictDoNothing({ target: [topics.userId, topics.normalizedName] }).returning({ id: topics.id });
  if (!row) throw duplicateTopic();
  return row;
}

export async function updateTopic(userId: string, id: string, input: unknown): Promise<void> {
  const values = topicValues(input);
  try {
    const rows = await db.update(topics).set(values)
      .where(and(eq(topics.id, id), eq(topics.userId, userId))).returning({ id: topics.id });
    if (rows.length === 0) throw new NotFoundError();
  } catch (error) {
    if (isUniqueViolation(error)) throw duplicateTopic();
    throw error;
  }
}

/** Books and notes keep their content; only the classification disappears. */
export async function deleteTopic(userId: string, id: string): Promise<void> {
  const rows = await db.delete(topics).where(and(eq(topics.id, id), eq(topics.userId, userId))).returning({ id: topics.id });
  if (rows.length === 0) throw new NotFoundError();
}

export async function listTopicBooks(userId: string, topicId: string, page = 1): Promise<Paged<LinkedRecord>> {
  const where = and(eq(books.userId, userId), eq(bookTopics.topicId, topicId));
  const [items, [total]] = await Promise.all([
    db.select({ id: books.id, title: books.title, detail: books.author }).from(books)
      .innerJoin(bookTopics, eq(bookTopics.bookId, books.id)).where(where)
      .orderBy(asc(books.searchText), asc(books.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(books).innerJoin(bookTopics, eq(bookTopics.bookId, books.id)).where(where),
  ]);
  return toPaged(items, total?.value ?? 0, page);
}

const noteColumns = { id: knowledgeNotes.id, title: knowledgeNotes.title, detail: knowledgeNotes.content };
const withExcerpt = <T extends { detail: string | null }>(row: T) => ({ ...row, detail: row.detail && excerpt(row.detail) });

export async function listTopicNotes(userId: string, topicId: string, page = 1): Promise<Paged<LinkedRecord>> {
  const where = and(eq(knowledgeNotes.userId, userId), eq(noteTopics.topicId, topicId));
  const [items, [total]] = await Promise.all([
    db.select(noteColumns).from(knowledgeNotes).innerJoin(noteTopics, eq(noteTopics.noteId, knowledgeNotes.id)).where(where)
      .orderBy(desc(knowledgeNotes.updatedAt), asc(knowledgeNotes.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(knowledgeNotes).innerJoin(noteTopics, eq(noteTopics.noteId, knowledgeNotes.id)).where(where),
  ]);
  return toPaged(items.map(withExcerpt), total?.value ?? 0, page);
}

// ---- Tags ----

const tagUsage = {
  id: tags.id, name: tags.name,
  notes: sql<number>`(select count(*)::int from "note_tags" where "note_tags"."tag_id" = "tags"."id")`,
  highlights: sql<number>`(select count(*)::int from "highlight_tags" where "highlight_tags"."tag_id" = "tags"."id")`,
};

export function listTagsWithUsage(userId: string): Promise<TagUsage[]> {
  return db.select(tagUsage).from(tags).where(eq(tags.userId, userId)).orderBy(asc(tags.searchText));
}

export async function getTag(userId: string, id: string): Promise<TagUsage> {
  if (!isUuid(id)) throw new NotFoundError();
  const [tag] = await db.select(tagUsage).from(tags).where(and(eq(tags.id, id), eq(tags.userId, userId)));
  if (!tag) throw new NotFoundError();
  return tag;
}

function tagValues(raw: string) {
  const name = cleanName(raw);
  return { name, normalizedName: normalizeTagName(name), searchText: buildSearchText(name) };
}

export async function createTag(userId: string, input: unknown): Promise<{ id: string }> {
  const [row] = await db.insert(tags).values({ ...tagValues(tagSchema.parse(input).name), userId })
    .onConflictDoNothing({ target: [tags.userId, tags.normalizedName] }).returning({ id: tags.id });
  if (!row) throw duplicateTag();
  return row;
}

/**
 * Renames a tag. When another tag already has the name, `merge` moves everything
 * to that tag and removes this one; without it the rename is rejected.
 * Returns the id of the tag that remains.
 */
export async function renameTag(userId: string, id: string, input: unknown): Promise<{ id: string }> {
  const { name, merge } = renameTagSchema.parse(input);
  const values = tagValues(name);
  try {
    return await db.transaction(async (tx) => {
      const [current] = await tx.select({ id: tags.id }).from(tags)
        .where(and(eq(tags.id, id), eq(tags.userId, userId))).for("update");
      if (!current) throw new NotFoundError();
      const [existing] = await tx.select({ id: tags.id }).from(tags)
        .where(and(eq(tags.userId, userId), eq(tags.normalizedName, values.normalizedName), ne(tags.id, id)));
      if (!existing) {
        await tx.update(tags).set(values).where(eq(tags.id, id));
        return { id };
      }
      if (!merge) throw duplicateTag();
      await tx.execute(sql`insert into note_tags (note_id, tag_id)
        select note_id, ${existing.id}::uuid from note_tags where tag_id = ${id}::uuid on conflict do nothing`);
      await tx.execute(sql`insert into highlight_tags (highlight_id, tag_id)
        select highlight_id, ${existing.id}::uuid from highlight_tags where tag_id = ${id}::uuid on conflict do nothing`);
      await tx.delete(tags).where(eq(tags.id, id));
      return { id: existing.id };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw duplicateTag();
    throw error;
  }
}

/** Notes and highlights keep their content. */
export async function deleteTag(userId: string, id: string): Promise<void> {
  const rows = await db.delete(tags).where(and(eq(tags.id, id), eq(tags.userId, userId))).returning({ id: tags.id });
  if (rows.length === 0) throw new NotFoundError();
}

export async function listTagNotes(userId: string, tagId: string, page = 1): Promise<Paged<LinkedRecord>> {
  const where = and(eq(knowledgeNotes.userId, userId), eq(noteTags.tagId, tagId));
  const [items, [total]] = await Promise.all([
    db.select(noteColumns).from(knowledgeNotes).innerJoin(noteTags, eq(noteTags.noteId, knowledgeNotes.id)).where(where)
      .orderBy(desc(knowledgeNotes.updatedAt), asc(knowledgeNotes.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(knowledgeNotes).innerJoin(noteTags, eq(noteTags.noteId, knowledgeNotes.id)).where(where),
  ]);
  return toPaged(items.map(withExcerpt), total?.value ?? 0, page);
}

export async function listTagHighlights(userId: string, tagId: string, page = 1): Promise<Paged<LinkedRecord>> {
  const where = and(eq(highlights.userId, userId), eq(highlightTags.tagId, tagId));
  const [items, [total]] = await Promise.all([
    db.select({ id: highlights.id, title: highlights.quote, detail: highlights.source }).from(highlights)
      .innerJoin(highlightTags, eq(highlightTags.highlightId, highlights.id)).where(where)
      .orderBy(desc(highlights.createdAt), asc(highlights.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(highlights).innerJoin(highlightTags, eq(highlightTags.highlightId, highlights.id)).where(where),
  ]);
  return toPaged(items.map((row) => ({ ...row, title: `“${excerpt(row.title, 160)}”` })), total?.value ?? 0, page);
}
