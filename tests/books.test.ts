import { eq } from "drizzle-orm";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { bookCovers, highlights, knowledgeNotes, readingJournals, readingSessions, topics } from "@/db/schema";
import { getCover, removeCover, saveCover } from "@/features/books/cover";
import {
  createBook, deleteBook, getBook, getRelatedContent, listBooks, listGenres, setBookRating, setBookStatus, startReading, updateBook,
} from "@/features/books/service";
import { createSession } from "@/features/sessions/service";
import { NotFoundError } from "@/lib/errors";
import { createUser } from "./helpers";

const TODAY = "2026-06-15";
const add = async (userId: string, input: object) => (await createBook(userId, input, TODAY)).id;
const titles = async (userId: string, filters: Parameters<typeof listBooks>[1]) =>
  (await listBooks(userId, filters)).items.map((b) => b.title);

describe("books", () => {
  it("creates, edits and deletes", async () => {
    const userId = await createUser();
    const id = await add(userId, { title: "  Đắc  nhân tâm ", author: "", totalPages: "320" });
    expect(await getBook(userId, id)).toMatchObject({ title: "Đắc nhân tâm", author: null, totalPages: 320, status: "want_to_read" });
    await updateBook(userId, id, { title: "Mới", rating: "5" }, TODAY);
    expect(await getBook(userId, id)).toMatchObject({ title: "Mới", rating: 5, totalPages: null });
    await deleteBook(userId, id);
    await expect(getBook(userId, id)).rejects.toThrow(NotFoundError);
  });

  it("starts a waiting book when it is opened and leaves other statuses alone", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    const id = await add(userId, { title: "A" });
    await startReading(other, id, TODAY);
    expect((await getBook(userId, id)).status).toBe("want_to_read");
    await startReading(userId, id, TODAY);
    expect(await getBook(userId, id)).toMatchObject({ status: "reading", startedOn: TODAY });
    for (const status of ["paused", "completed", "dropped"]) {
      await setBookStatus(userId, id, status, TODAY);
      await startReading(userId, id, TODAY);
      expect((await getBook(userId, id)).status).toBe(status);
    }
  });

  it("rates a book, removes the rating and refuses other users", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    const id = await add(userId, { title: "A", totalPages: 100 });
    await setBookRating(userId, id, 4);
    expect(await getBook(userId, id)).toMatchObject({ rating: 4, title: "A", totalPages: 100 });
    await expect(setBookRating(userId, id, 6)).rejects.toThrow();
    await expect(setBookRating(other, id, 1)).rejects.toThrow(NotFoundError);
    expect((await getBook(userId, id)).rating).toBe(4);
    await setBookRating(userId, id, null);
    expect((await getBook(userId, id)).rating).toBeNull();
  });

  it("rejects invalid input", async () => {
    const userId = await createUser();
    for (const input of [
      { title: "  " }, { title: "A", totalPages: 0 }, { title: "A", totalPages: "1.5" }, { title: "A", rating: 6 },
      { title: "A", isbn: "123" }, { title: "A", status: "other" },
      { title: "A", status: "completed", startedOn: "2026-02-02", finishedOn: "2026-02-01" },
      { title: "A", startedOn: "2026-06-16" }, { title: "A", status: "completed", finishedOn: "2026-06-16" },
    ]) await expect(createBook(userId, input, TODAY), JSON.stringify(input)).rejects.toThrow();
    expect((await listBooks(userId)).total).toBe(0);
  });

  it("fills dates from the status", async () => {
    const userId = await createUser();
    const id = await add(userId, { title: "A", status: "completed" });
    expect(await getBook(userId, id)).toMatchObject({ finishedOn: TODAY });
    await setBookStatus(userId, id, "reading", TODAY);
    expect(await getBook(userId, id)).toMatchObject({ status: "reading", startedOn: TODAY, finishedOn: null });
  });

  it("searches, filters and sorts", async () => {
    const userId = await createUser();
    await add(userId, { title: "Đất rừng", author: "Đoàn Giỏi", genre: "Văn học", totalPages: 100 });
    const b = await add(userId, { title: "Clean Code", author: "Robert Martin", genre: "Lập trình", totalPages: 100, status: "reading" });
    await add(userId, { title: "An", genre: "Văn học", status: "completed" });
    await createSession(userId, { bookId: b, readOn: TODAY, startPage: 1, endPage: 50 }, TODAY);
    expect(await titles(userId, { q: "dat rung" })).toEqual(["Đất rừng"]);
    expect(await titles(userId, { q: "martin" })).toEqual(["Clean Code"]);
    expect(await titles(userId, { q: "%" })).toEqual([]);
    expect(await titles(userId, { status: "reading" })).toEqual(["Clean Code"]);
    expect(await titles(userId, { genre: "Văn học", sort: "title" })).toEqual(["An", "Đất rừng"]);
    expect(await titles(userId, { sort: "title" })).toEqual(["An", "Clean Code", "Đất rừng"]);
    expect(await titles(userId, { sort: "author" })).toEqual(["Đất rừng", "Clean Code", "An"]);
    expect(await titles(userId, { sort: "progress" })).toEqual(["An", "Clean Code", "Đất rừng"]);
    expect(await titles(userId, { sort: "created" })).toEqual(["An", "Clean Code", "Đất rừng"]);
    expect((await titles(userId, { sort: "updated" }))[0]).toBe("Clean Code");
    expect(await listGenres(userId)).toEqual(["Lập trình", "Văn học"]);
  });

  it("refuses a page count below the last recorded page", async () => {
    const userId = await createUser();
    const id = await add(userId, { title: "A", totalPages: 200 });
    await createSession(userId, { bookId: id, readOn: TODAY, startPage: 90, endPage: 120 }, TODAY);
    await expect(updateBook(userId, id, { title: "A", totalPages: 119 }, TODAY)).rejects.toThrow("trang 120");
    await updateBook(userId, id, { title: "A", totalPages: 120 }, TODAY);
  });

  it("deletes sessions with the book but keeps the user's writing", async () => {
    const userId = await createUser();
    const bookId = await add(userId, { title: "A" });
    await createSession(userId, { bookId, readOn: TODAY, startPage: 1, endPage: 5 }, TODAY);
    await db.insert(knowledgeNotes).values({ userId, bookId, title: "N", content: "x" });
    await db.insert(readingJournals).values({ userId, bookId, title: "J", content: "x", entryDate: TODAY });
    await db.insert(highlights).values({ userId, bookId, quote: "Q", savedOn: TODAY });
    expect((await getRelatedContent(userId, bookId)).counts).toEqual({ sessions: 1, notes: 1, highlights: 1 });
    await deleteBook(userId, bookId);
    expect(await db.select().from(readingSessions).where(eq(readingSessions.userId, userId))).toEqual([]);
    for (const table of [knowledgeNotes, readingJournals, highlights]) {
      const rows = await db.select({ bookId: table.bookId }).from(table).where(eq(table.userId, userId));
      expect(rows).toEqual([{ bookId: null }]);
    }
  });

  it("keeps the topics of a book when an edit does not mention them", async () => {
    const userId = await createUser();
    const [topic] = await db.insert(topics).values({ userId, name: "T", normalizedName: "t" }).returning();
    const id = await add(userId, { title: "A", topicIds: [topic!.id] });
    await updateBook(userId, id, { title: "B" }, TODAY);
    expect(await getBook(userId, id)).toMatchObject({ title: "B", topics: [{ id: topic!.id }] });
    await updateBook(userId, id, { title: "B", topicIds: [] }, TODAY);
    expect((await getBook(userId, id)).topics).toEqual([]);
  });

  it("isolates accounts", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const id = await add(a, { title: "Riêng" });
    const [topic] = await db.insert(topics).values({ userId: a, name: "T", normalizedName: "t" }).returning();
    expect((await listBooks(b)).total).toBe(0);
    await expect(getBook(b, id)).rejects.toThrow(NotFoundError);
    await expect(updateBook(b, id, { title: "X" }, TODAY)).rejects.toThrow(NotFoundError);
    await expect(setBookStatus(b, id, "reading", TODAY)).rejects.toThrow(NotFoundError);
    await expect(deleteBook(b, id)).rejects.toThrow(NotFoundError);
    await expect(createBook(b, { title: "X", topicIds: [topic!.id] }, TODAY)).rejects.toThrow(NotFoundError);
    expect((await listBooks(b)).total).toBe(0);
    expect((await getBook(a, id)).title).toBe("Riêng");
  });
});

describe("covers", () => {
  it("resizes, replaces and removes, for the owner only", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const id = await add(a, { title: "A" });
    const png = await sharp({ create: { width: 1200, height: 1200, channels: 3, background: "red" } }).png().toBuffer();
    await expect(saveCover(b, id, png)).rejects.toThrow(NotFoundError);
    await saveCover(a, id, png);
    await saveCover(a, id, png);
    const cover = await getCover(a, id);
    expect(await sharp(cover.data).metadata()).toMatchObject({ format: "webp", width: 600, height: 600 });
    expect((await getBook(a, id)).coverUpdatedAt).toBeInstanceOf(Date);
    await expect(getCover(b, id)).rejects.toThrow(NotFoundError);
    await expect(removeCover(b, id)).rejects.toThrow(NotFoundError);
    await removeCover(a, id);
    expect((await getBook(a, id)).coverUpdatedAt).toBeNull();
    expect(await db.select({ id: bookCovers.bookId }).from(bookCovers).where(eq(bookCovers.bookId, id))).toEqual([]);
  });

  it("never replaces a chosen cover with a default one", async () => {
    const userId = await createUser();
    const id = await add(userId, { title: "A" });
    const image = (background: string) =>
      sharp({ create: { width: 60, height: 90, channels: 3, background } }).png().toBuffer();
    const red = async () => (await sharp((await getCover(userId, id)).data).stats()).channels[0]!.mean > 128;
    await saveCover(userId, id, await image("black"), { onlyIfMissing: true });
    expect(await red()).toBe(false);
    await saveCover(userId, id, await image("red"));
    await saveCover(userId, id, await image("black"), { onlyIfMissing: true });
    expect(await red()).toBe(true);
  });

  it("rejects files that are not raster images", async () => {
    const userId = await createUser();
    const id = await add(userId, { title: "A" });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><script>alert(1)</script></svg>';
    for (const data of ["", "not an image", svg]) {
      await expect(saveCover(userId, id, Buffer.from(data))).rejects.toThrow("không phải ảnh");
    }
    await expect(saveCover(userId, id, Buffer.alloc(4 * 1024 * 1024 + 1))).rejects.toThrow("4 MB");
  });
});
