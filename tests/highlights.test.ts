import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { books, highlights, tags } from "@/db/schema";
import {
  createHighlight, deleteHighlight, getHighlight, listHighlights, setHighlightFavorite, updateHighlight,
} from "@/features/highlights/service";
import { createUser } from "./helpers";

const base = { quote: "Hãy đọc chậm lại.", bookId: "", source: "", page: "", comment: "", savedOn: "2026-05-01", tags: [] as string[], isFavorite: false };
let me: string;
let other: string;

async function addBook(userId: string, totalPages: number | null = 100) {
  const [book] = await db.insert(books).values({ userId, title: "Sách", author: "Tác giả", totalPages }).returning();
  return book!.id;
}

beforeEach(async () => { [me, other] = [await createUser(), await createUser()]; });

describe("highlights", () => {
  it("creates, updates and deletes, without a book", async () => {
    const { id } = await createHighlight(me, { ...base, tags: ["Thói quen", "thói  QUEN", "Đọc"] });
    const created = await getHighlight(me, id);
    expect(created).toMatchObject({ quote: base.quote, bookId: null, source: null, page: null, comment: null });
    expect(created.tags.map((t) => t.name).sort()).toEqual(["Thói quen", "Đọc"].sort());
    await updateHighlight(me, id, { ...base, quote: "Mới", comment: "Hay", tags: [] });
    expect(await getHighlight(me, id)).toMatchObject({ quote: "Mới", comment: "Hay", tags: [] });
    await deleteHighlight(me, id);
    await expect(getHighlight(me, id)).rejects.toThrow("Không tìm thấy");
    expect(await db.select().from(tags).where(eq(tags.userId, me))).toHaveLength(2);
  });

  it("requires a quote and a page inside the book", async () => {
    const bookId = await addBook(me);
    await expect(createHighlight(me, { ...base, quote: "  " })).rejects.toThrow();
    await expect(createHighlight(me, { ...base, page: "0" })).rejects.toThrow();
    await expect(createHighlight(me, { ...base, bookId, page: "101" })).rejects.toThrow("chỉ có 100 trang");
    await expect(createHighlight(me, { ...base, bookId, page: "100" })).resolves.toBeTruthy();
    await expect(createHighlight(me, { ...base, bookId: await addBook(me, null), page: "999" })).resolves.toBeTruthy();
  });

  it("filters by text without diacritics, book, tag and favorite", async () => {
    const bookId = await addBook(me);
    const a = await createHighlight(me, { ...base, bookId, tags: ["x"] });
    const b = await createHighlight(me, { ...base, quote: "Khác", comment: "Kỷ luật", source: "Nguyễn Du", isFavorite: true });
    const [tag] = await db.select().from(tags).where(eq(tags.userId, me));
    const ids = async (filters: Parameters<typeof listHighlights>[1]) => (await listHighlights(me, filters)).items.map((h) => h.id);
    expect(await ids({ q: "doc cham" })).toEqual([a.id]);
    expect(await ids({ q: "ky luat" })).toEqual([b.id]);
    expect(await ids({ q: "nguyen du" })).toEqual([b.id]);
    expect(await ids({ q: "%" })).toEqual([]);
    expect(await ids({ book: bookId })).toEqual([a.id]);
    expect(await ids({ tag: tag!.id })).toEqual([a.id]);
    expect(await ids({ favorite: true })).toEqual([b.id]);
    expect(await ids({ book: "not-an-id" })).toHaveLength(2);
  });

  it("pages through more than 24 highlights without repeats", async () => {
    await db.insert(highlights).values(Array.from({ length: 30 }, (_, i) => ({ userId: me, quote: `Câu ${i}`, savedOn: "2026-05-01" })));
    const [one, two] = [await listHighlights(me, { page: 1 }), await listHighlights(me, { page: 2 })];
    expect([one.items.length, two.items.length, one.total, one.pageCount]).toEqual([24, 6, 30, 2]);
    expect(new Set([...one.items, ...two.items].map((h) => h.id)).size).toBe(30);
  });

  it("keeps updatedAt when toggling favorite", async () => {
    const { id } = await createHighlight(me, base);
    const before = await getHighlight(me, id);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await setHighlightFavorite(me, id, true);
    const after = await getHighlight(me, id);
    expect(after.isFavorite).toBe(true);
    expect(after.updatedAt).toEqual(before.updatedAt);
  });

  it("isolates accounts", async () => {
    const { id } = await createHighlight(me, base);
    await expect(getHighlight(other, id)).rejects.toThrow();
    await expect(updateHighlight(other, id, { ...base, tags: ["lạ"] })).rejects.toThrow();
    await expect(setHighlightFavorite(other, id, true)).rejects.toThrow();
    await expect(deleteHighlight(other, id)).rejects.toThrow();
    await expect(createHighlight(other, { ...base, bookId: await addBook(me) })).rejects.toThrow("không tồn tại");
    await expect(getHighlight(me, "bad-id")).rejects.toThrow("Không tìm thấy");
    await expect(getHighlight(me, randomUUID())).rejects.toThrow("Không tìm thấy");
    expect((await listHighlights(other)).total).toBe(0);
    expect(await getHighlight(me, id)).toMatchObject({ quote: base.quote, isFavorite: false, tags: [] });
    expect(await db.select().from(tags).where(eq(tags.userId, other))).toEqual([]);
  });

  it("survives deleting its book", async () => {
    const bookId = await addBook(me);
    const { id } = await createHighlight(me, { ...base, bookId });
    await db.delete(books).where(eq(books.id, bookId));
    expect(await getHighlight(me, id)).toMatchObject({ quote: base.quote, bookId: null });
  });
});
