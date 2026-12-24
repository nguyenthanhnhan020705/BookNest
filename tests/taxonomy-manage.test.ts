import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { books, bookTopics, highlights, highlightTags, knowledgeNotes, noteTags, noteTopics } from "@/db/schema";
import {
  createTag, createTopic, deleteTag, deleteTopic, getTag, getTopic, listTagHighlights, listTagNotes, listTagsWithUsage,
  listTopicBooks, listTopicNotes, listTopicsWithUsage, renameTag, updateTopic,
} from "@/features/taxonomy/manage";
import { createUser } from "./helpers";

let me: string;
let other: string;
beforeEach(async () => { [me, other] = [await createUser(), await createUser()]; });

const addNote = async (title = "Ghi chú") =>
  (await db.insert(knowledgeNotes).values({ userId: me, title, content: "Nội dung" }).returning())[0]!.id;
const addHighlight = async () =>
  (await db.insert(highlights).values({ userId: me, quote: "Câu", savedOn: "2026-05-01" }).returning())[0]!.id;

describe("topics", () => {
  it("starts empty, creates, renames and rejects duplicates", async () => {
    expect(await listTopicsWithUsage(me)).toEqual([]);
    const a = await createTopic(me, { name: "Tâm lý học", description: "" });
    const b = await createTopic(me, { name: "Kinh tế", description: "Vĩ mô" });
    await expect(createTopic(me, { name: " tâm  LÝ học " })).rejects.toThrow("Bạn đã có chủ đề này");
    await expect(updateTopic(me, b.id, { name: "TÂM LÝ HỌC" })).rejects.toThrow("Bạn đã có chủ đề này");
    await updateTopic(me, a.id, { name: "TÂM LÝ HỌC", description: "Mới" });
    expect(await getTopic(me, a.id)).toMatchObject({ name: "TÂM LÝ HỌC", description: "Mới" });
    await expect(createTopic(other, { name: "Kinh tế" })).resolves.toBeTruthy();
    await expect(createTopic(me, { name: " " })).rejects.toThrow();
  });

  it("counts and lists its books and notes, and deleting keeps them", async () => {
    const { id } = await createTopic(me, { name: "A" });
    await createTopic(me, { name: "B" });
    const [book] = await db.insert(books).values({ userId: me, title: "Sách" }).returning();
    await db.insert(bookTopics).values({ bookId: book!.id, topicId: id });
    for (const title of ["N1", "N2"]) await db.insert(noteTopics).values({ noteId: await addNote(title), topicId: id });
    expect((await listTopicsWithUsage(me)).map((t) => [t.name, t.books, t.notes])).toEqual([["A", 1, 2], ["B", 0, 0]]);
    expect((await listTopicBooks(me, id)).items).toEqual([{ id: book!.id, title: "Sách", detail: null }]);
    expect((await listTopicNotes(me, id)).total).toBe(2);
    expect((await listTopicNotes(other, id)).total).toBe(0);
    await deleteTopic(me, id);
    expect(await db.select().from(books).where(eq(books.userId, me))).toHaveLength(1);
    expect(await db.select().from(knowledgeNotes).where(eq(knowledgeNotes.userId, me))).toHaveLength(2);
  });
});

describe("tags", () => {
  it("creates, renames and rejects duplicates", async () => {
    const { id } = await createTag(me, { name: "Đọc" });
    await expect(createTag(me, { name: "ĐỌC " })).rejects.toThrow("Bạn đã có thẻ này");
    await expect(createTag(me, { name: "a,b" })).rejects.toThrow();
    expect(await renameTag(me, id, { name: "ĐỌC" })).toEqual({ id });
    expect((await getTag(me, id)).name).toBe("ĐỌC");
  });

  it("merges only when confirmed, without duplicate links", async () => {
    const [from, to] = [await createTag(me, { name: "doc" }), await createTag(me, { name: "đọc" })];
    const [both, onlyFrom, quote] = [await addNote(), await addNote(), await addHighlight()];
    await db.insert(noteTags).values([
      { noteId: both, tagId: from.id }, { noteId: both, tagId: to.id }, { noteId: onlyFrom, tagId: from.id },
    ]);
    await db.insert(highlightTags).values({ highlightId: quote, tagId: from.id });
    await expect(renameTag(me, from.id, { name: "Đọc" })).rejects.toThrow("Bạn đã có thẻ này");
    expect(await listTagsWithUsage(me)).toHaveLength(2);
    expect(await renameTag(me, from.id, { name: "Đọc", merge: true })).toEqual({ id: to.id });
    expect(await listTagsWithUsage(me)).toEqual([{ id: to.id, name: "đọc", notes: 2, highlights: 1 }]);
    expect((await listTagNotes(me, to.id)).total).toBe(2);
    expect((await listTagHighlights(me, to.id)).items[0]).toMatchObject({ id: quote, title: "“Câu”" });
  });

  it("deleting a tag keeps its content", async () => {
    const { id } = await createTag(me, { name: "x" });
    const noteId = await addNote();
    await db.insert(noteTags).values({ noteId, tagId: id });
    await deleteTag(me, id);
    expect(await db.select().from(knowledgeNotes).where(eq(knowledgeNotes.id, noteId))).toHaveLength(1);
  });
});

it("isolates accounts", async () => {
  const [topic, tag] = [await createTopic(me, { name: "A" }), await createTag(me, { name: "a" })];
  await createTag(other, { name: "b" });
  await expect(getTopic(other, topic.id)).rejects.toThrow();
  await expect(updateTopic(other, topic.id, { name: "Z" })).rejects.toThrow("Không tìm thấy");
  await expect(deleteTopic(other, topic.id)).rejects.toThrow();
  await expect(getTag(other, tag.id)).rejects.toThrow();
  await expect(renameTag(other, tag.id, { name: "b", merge: true })).rejects.toThrow("Không tìm thấy");
  await expect(deleteTag(other, tag.id)).rejects.toThrow();
  expect((await listTagsWithUsage(me)).map((t) => t.name)).toEqual(["a"]);
  expect((await listTopicsWithUsage(me)).map((t) => t.name)).toEqual(["A"]);
});
