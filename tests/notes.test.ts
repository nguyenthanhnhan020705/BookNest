import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { books, knowledgeNotes, tags, topics } from "@/db/schema";
import type { NoteInput } from "@/features/notes/schema";
import { createNote, deleteNote, getNote, listNotes, setNoteFlag, updateNote } from "@/features/notes/service";
import { createUser } from "./helpers";

const input = (patch: Partial<NoteInput> = {}): NoteInput => ({
  title: "Thói quen", content: "Bắt đầu thật nhỏ", type: "knowledge", sourceType: "other", topicIds: [], tags: [],
  bookId: "", sourceTitle: "", sourceAuthor: "", sourceUrl: "", importance: "", ...patch,
});
const addBook = async (userId: string) =>
  (await db.insert(books).values({ userId, title: "Sách" }).returning({ id: books.id }))[0]!.id;
const addTopic = async (userId: string, name: string) =>
  (await db.insert(topics).values({ userId, name, normalizedName: name.toLowerCase() }).returning({ id: topics.id }))[0]!.id;
const titles = async (...args: Parameters<typeof listNotes>) => (await listNotes(...args)).items.map((n) => n.title);

describe("notes", () => {
  it("creates, reads, updates and deletes a note with its topics and tags", async () => {
    const userId = await createUser();
    const [bookId, topicId] = [await addBook(userId), await addTopic(userId, "Tâm lý")];
    const { id } = await createNote(userId, input({
      bookId, topicIds: [topicId], tags: ["Thói quen", "thói  QUEN", "nhỏ"], importance: "3", sourceUrl: "https://example.com",
    }));
    const note = await getNote(userId, id);
    expect(note).toMatchObject({ importance: 3, book: { id: bookId, title: "Sách" }, topics: [{ id: topicId, name: "Tâm lý" }] });
    expect(note.tags.map((t) => t.name).sort()).toEqual(["Thói quen", "nhỏ"].sort());

    await updateNote(userId, id, input({ title: "Mới", tags: [] }));
    expect(await getNote(userId, id)).toMatchObject({ title: "Mới", book: null, topics: [], tags: [], importance: null });

    await deleteNote(userId, id);
    await expect(getNote(userId, id)).rejects.toThrow("Không tìm thấy");
  });

  it("keeps the topics and tags of a note when an edit does not mention them", async () => {
    const userId = await createUser();
    const topicId = await addTopic(userId, "Tâm lý");
    const { id } = await createNote(userId, input({ topicIds: [topicId], tags: ["nhỏ"] }));
    await updateNote(userId, id, input({ title: "Mới", topicIds: undefined, tags: undefined }));
    expect(await getNote(userId, id)).toMatchObject({ title: "Mới", topics: [{ id: topicId }], tags: [{ name: "nhỏ" }] });
  });

  it("rejects invalid input", async () => {
    const userId = await createUser();
    await expect(createNote(userId, input({ title: "  " }))).rejects.toThrow("Vui lòng nhập tiêu đề.");
    await expect(createNote(userId, input({ content: "" }))).rejects.toThrow("Vui lòng nhập nội dung.");
    await expect(createNote(userId, input({ sourceUrl: "javascript:alert(1)" }))).rejects.toThrow("http");
    await expect(createNote(userId, input({ importance: 4 }))).rejects.toThrow("Mức độ quan trọng");
  });

  it("filters by type, source, topic, tag and favorite, and searches without diacritics", async () => {
    const userId = await createUser();
    const topicId = await addTopic(userId, "Kinh tế");
    await createNote(userId, input({ title: "A", type: "idea", topicIds: [topicId] }));
    const b = await createNote(userId, input({ title: "B", sourceType: "video", tags: ["học"] }));
    await createNote(userId, input({ title: "C", content: "Tăng 100% năng suất", sourceTitle: "Bài giảng", sourceAuthor: "Đỗ An" }));
    await setNoteFlag(userId, b.id, "isFavorite", true);
    const [tag] = await db.select().from(tags).where(eq(tags.userId, userId));

    expect(await titles(userId, { type: "idea" })).toEqual(["A"]);
    expect(await titles(userId, { source: "video" })).toEqual(["B"]);
    expect(await titles(userId, { topic: topicId })).toEqual(["A"]);
    expect(await titles(userId, { tag: tag!.id })).toEqual(["B"]);
    expect(await titles(userId, { favorite: true })).toEqual(["B"]);
    expect(await titles(userId, { q: "nang suat" })).toEqual(["C"]);
    expect(await titles(userId, { q: "bai giang do an" })).toEqual(["C"]);
    expect(await titles(userId, { q: "%" })).toEqual(["C"]);
    expect(await titles(userId, { type: "bogus" })).toEqual([]);
    expect(await titles(userId, { topic: "not-a-uuid" })).toEqual([]);
  });

  it("lists pinned notes first and does not treat marking as editing", async () => {
    const userId = await createUser();
    const old = await createNote(userId, input({ title: "Cũ" }));
    await createNote(userId, input({ title: "Mới" }));
    const before = (await getNote(userId, old.id)).updatedAt;
    await setNoteFlag(userId, old.id, "isPinned", true);
    await setNoteFlag(userId, old.id, "isFavorite", true);
    expect(await titles(userId)).toEqual(["Cũ", "Mới"]);
    expect((await getNote(userId, old.id)).updatedAt).toEqual(before);
    await setNoteFlag(userId, old.id, "isPinned", false);
    expect(await titles(userId)).toEqual(["Mới", "Cũ"]);
  });

  it("pages through long lists", async () => {
    const userId = await createUser();
    await db.insert(knowledgeNotes).values(Array.from({ length: 25 }, (_, i) => ({ userId, title: `N${i}`, content: "x" })));
    expect(await listNotes(userId)).toMatchObject({ total: 25, pageCount: 2 });
    expect((await listNotes(userId, { page: 2 })).items).toHaveLength(1);
  });

  it("keeps a note when its book is deleted", async () => {
    const userId = await createUser();
    const bookId = await addBook(userId);
    const { id } = await createNote(userId, input({ bookId }));
    await db.delete(books).where(eq(books.id, bookId));
    expect(await getNote(userId, id)).toMatchObject({ bookId: null, book: null, content: "Bắt đầu thật nhỏ" });
  });

  it("isolates accounts", async () => {
    const [a, b] = [await createUser("A"), await createUser("B")];
    const { id } = await createNote(a, input());
    await expect(getNote(b, id)).rejects.toThrow("Không tìm thấy");
    await expect(updateNote(b, id, input({ title: "Chiếm" }))).rejects.toThrow("Không tìm thấy");
    await expect(deleteNote(b, id)).rejects.toThrow("Không tìm thấy");
    await expect(setNoteFlag(b, id, "isPinned", true)).rejects.toThrow("Không tìm thấy");
    await expect(getNote(a, randomUUID())).rejects.toThrow("Không tìm thấy");
    await expect(getNote(a, "x")).rejects.toThrow("Không tìm thấy");
    expect(await titles(b)).toEqual([]);

    await expect(createNote(b, input({ bookId: await addBook(a) }))).rejects.toThrow("không tồn tại");
    await expect(createNote(b, input({ topicIds: [await addTopic(a, "Riêng")] }))).rejects.toThrow("không tồn tại");
    expect(await titles(b)).toEqual([]);
    expect((await getNote(a, id)).title).toBe("Thói quen");
  });
});
