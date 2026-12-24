import { and, asc, count, desc, eq, inArray, notInArray, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { knowledgeNotes, noteLinks } from "@/db/schema";
import { NotFoundError, UserError } from "@/lib/errors";
import type { NoteType } from "@/lib/labels";
import { assertOwned } from "@/lib/owned";
import { PAGE_SIZE, toPaged, type Paged } from "@/lib/paging";
import { matchesSearch } from "@/lib/text";
import { linkReasonSchema, linkSchema, type LinkInput, type LinkReasonInput } from "./schema";

export const GRAPH_LIMIT = 100;
const CANDIDATE_LIMIT = 10;

export type NoteRef = { id: string; title: string; type: NoteType };
export type RelatedNote = { linkId: string; reason: string | null; note: NoteRef };
export type LinkListItem = { id: string; reason: string | null; a: NoteRef; b: NoteRef };
export type NoteGraph = { nodes: (NoteRef & { degree: number })[]; edges: [string, string][]; linkedNotes: number };

const noteA = alias(knowledgeNotes, "note_a");
const noteB = alias(knowledgeNotes, "note_b");
const refA = { id: noteA.id, title: noteA.title, type: noteA.type };
const refB = { id: noteB.id, title: noteB.title, type: noteB.type };

export async function createLink(userId: string, input: LinkInput): Promise<{ id: string }> {
  const { noteId, otherId, reason } = linkSchema.parse(input);
  // Lowercase text order of UUIDs equals PostgreSQL's uuid order, which the check constraint uses.
  const [noteAId, noteBId] = [noteId.toLowerCase(), otherId.toLowerCase()].sort() as [string, string];
  if (noteAId === noteBId) throw new UserError("Không thể liên kết ghi chú với chính nó.");
  await assertOwned(userId, knowledgeNotes, [noteAId, noteBId]);
  const [link] = await db.insert(noteLinks).values({ userId, noteAId, noteBId, reason })
    .onConflictDoNothing({ target: [noteLinks.noteAId, noteLinks.noteBId] }).returning({ id: noteLinks.id });
  if (!link) throw new UserError("Hai ghi chú này đã được liên kết.");
  return link;
}

export async function updateLinkReason(userId: string, id: string, input: LinkReasonInput): Promise<void> {
  const { reason } = linkReasonSchema.parse(input);
  const updated = await db.update(noteLinks).set({ reason })
    .where(and(eq(noteLinks.id, id), eq(noteLinks.userId, userId))).returning({ id: noteLinks.id });
  if (updated.length === 0) throw new NotFoundError("Không tìm thấy liên kết này.");
}

export async function deleteLink(userId: string, id: string): Promise<void> {
  const deleted = await db.delete(noteLinks)
    .where(and(eq(noteLinks.id, id), eq(noteLinks.userId, userId))).returning({ id: noteLinks.id });
  if (deleted.length === 0) throw new NotFoundError("Không tìm thấy liên kết này.");
}

const selectLinks = () =>
  db.select({ id: noteLinks.id, reason: noteLinks.reason, a: refA, b: refB }).from(noteLinks)
    .innerJoin(noteA, eq(noteA.id, noteLinks.noteAId))
    .innerJoin(noteB, eq(noteB.id, noteLinks.noteBId));

/** The notes linked to one note, whichever side the link was created from. */
export async function listRelated(userId: string, noteId: string): Promise<RelatedNote[]> {
  const rows = await selectLinks()
    .where(and(eq(noteLinks.userId, userId), or(eq(noteLinks.noteAId, noteId), eq(noteLinks.noteBId, noteId))))
    .orderBy(desc(noteLinks.createdAt), asc(noteLinks.id));
  return rows.map(({ id, reason, a, b }) => ({ linkId: id, reason, note: a.id === noteId ? b : a }));
}

export async function listLinks(userId: string, page = 1): Promise<Paged<LinkListItem>> {
  const where = eq(noteLinks.userId, userId);
  const [items, [totals]] = await Promise.all([
    selectLinks().where(where).orderBy(desc(noteLinks.createdAt), asc(noteLinks.id))
      .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(noteLinks).where(where),
  ]);
  return toPaged(items, totals?.total ?? 0, page);
}

/** Notes that can still be linked to `noteId`; the most recently edited when the query is blank. */
export async function searchLinkCandidates(userId: string, noteId: string, query: string): Promise<NoteRef[]> {
  await assertOwned(userId, knowledgeNotes, [noteId]);
  const linked = (await listRelated(userId, noteId)).map((related) => related.note.id);
  return db.select({ id: knowledgeNotes.id, title: knowledgeNotes.title, type: knowledgeNotes.type }).from(knowledgeNotes)
    .where(and(
      eq(knowledgeNotes.userId, userId),
      notInArray(knowledgeNotes.id, [noteId, ...linked]),
      matchesSearch(knowledgeNotes.searchText, query),
    ))
    .orderBy(desc(knowledgeNotes.updatedAt), asc(knowledgeNotes.id)).limit(CANDIDATE_LIMIT);
}

/** The most connected notes and the links among them. */
export async function getGraph(userId: string, limit = GRAPH_LIMIT): Promise<NoteGraph> {
  const links = await db.select({ a: noteLinks.noteAId, b: noteLinks.noteBId }).from(noteLinks)
    .where(eq(noteLinks.userId, userId));
  const degrees = new Map<string, number>();
  for (const id of links.flatMap(({ a, b }) => [a, b])) degrees.set(id, (degrees.get(id) ?? 0) + 1);
  const top = [...degrees].sort(([idA, a], [idB, b]) => b - a || (idA < idB ? -1 : 1)).slice(0, limit).map(([id]) => id);
  if (top.length === 0) return { nodes: [], edges: [], linkedNotes: 0 };

  const rows = await db.select({ id: knowledgeNotes.id, title: knowledgeNotes.title, type: knowledgeNotes.type })
    .from(knowledgeNotes).where(and(eq(knowledgeNotes.userId, userId), inArray(knowledgeNotes.id, top)));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const nodes = top.flatMap((id) => {
    const note = byId.get(id);
    return note ? [{ ...note, degree: degrees.get(id)! }] : [];
  });
  const edges = links.filter(({ a, b }) => byId.has(a) && byId.has(b)).map(({ a, b }): [string, string] => [a, b]);
  return { nodes, edges, linkedNotes: degrees.size };
}
