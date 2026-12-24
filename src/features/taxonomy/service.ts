import { and, asc, eq, inArray } from "drizzle-orm";
import { db, type DbOrTx } from "@/db";
import { bookTopics, highlightTags, noteTags, noteTopics, tags, topics } from "@/db/schema";
import { assertOwned } from "@/lib/owned";
import { buildSearchText, cleanName, normalizeTagName } from "@/lib/text";

export type TopicOption = { id: string; name: string };
export type TagOption = { id: string; name: string };

export function listTopics(userId: string): Promise<TopicOption[]> {
  return db.select({ id: topics.id, name: topics.name }).from(topics)
    .where(eq(topics.userId, userId)).orderBy(asc(topics.searchText));
}

export function listTags(userId: string): Promise<TagOption[]> {
  return db.select({ id: tags.id, name: tags.name }).from(tags)
    .where(eq(tags.userId, userId)).orderBy(asc(tags.searchText));
}

/** Returns ids for the names, creating the missing tags. Case and spacing do not create duplicates. */
export async function ensureTags(userId: string, names: string[], tx: DbOrTx = db): Promise<string[]> {
  const byKey = new Map<string, string>();
  for (const raw of names) {
    const key = normalizeTagName(raw);
    if (key && !byKey.has(key)) byKey.set(key, cleanName(raw));
  }
  if (byKey.size === 0) return [];
  await tx.insert(tags)
    .values([...byKey].map(([normalizedName, name]) => ({
      userId, name, normalizedName, searchText: buildSearchText(name),
    })))
    .onConflictDoNothing({ target: [tags.userId, tags.normalizedName] });
  const rows = await tx.select({ id: tags.id }).from(tags)
    .where(and(eq(tags.userId, userId), inArray(tags.normalizedName, [...byKey.keys()])));
  return rows.map((row) => row.id);
}

/**
 * Replaces the tags of one note or highlight. The caller must have checked that
 * the target belongs to the user. Run inside the transaction that saves it.
 */
export async function syncTags(
  userId: string, target: { noteId: string } | { highlightId: string }, names: string[], tx: DbOrTx,
): Promise<void> {
  const tagIds = await ensureTags(userId, names, tx);
  if ("noteId" in target) {
    await tx.delete(noteTags).where(eq(noteTags.noteId, target.noteId));
    if (tagIds.length) await tx.insert(noteTags).values(tagIds.map((tagId) => ({ noteId: target.noteId, tagId })));
  } else {
    await tx.delete(highlightTags).where(eq(highlightTags.highlightId, target.highlightId));
    if (tagIds.length) {
      await tx.insert(highlightTags).values(tagIds.map((tagId) => ({ highlightId: target.highlightId, tagId })));
    }
  }
}

/** Replaces the topics of one note or book. Same caller contract as `syncTags`. */
export async function syncTopics(
  userId: string, target: { noteId: string } | { bookId: string }, topicIds: string[], tx: DbOrTx,
): Promise<void> {
  const ids = [...new Set(topicIds)];
  await assertOwned(userId, topics, ids, tx);
  if ("noteId" in target) {
    await tx.delete(noteTopics).where(eq(noteTopics.noteId, target.noteId));
    if (ids.length) await tx.insert(noteTopics).values(ids.map((topicId) => ({ noteId: target.noteId, topicId })));
  } else {
    await tx.delete(bookTopics).where(eq(bookTopics.bookId, target.bookId));
    if (ids.length) await tx.insert(bookTopics).values(ids.map((topicId) => ({ bookId: target.bookId, topicId })));
  }
}
