import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { books } from "@/db/schema";
import type { JournalInput } from "@/features/journal/schema";
import { createJournal, deleteJournal, getJournal, listJournals, updateJournal } from "@/features/journal/service";
import { createUser } from "./helpers";

const entry = (values: Partial<JournalInput> = {}): JournalInput => ({
  title: "Ngày đầu", entryDate: "2026-03-10", bookId: "", content: "Nội dung", feelings: "", lessons: "", ...values,
});

async function addBook(userId: string) {
  const [row] = await db.insert(books).values({ userId, title: "Đắc nhân tâm" }).returning();
  return row!.id;
}

const titles = async (...args: Parameters<typeof listJournals>) => (await listJournals(...args)).items.map((i) => i.title);

describe("journal", () => {
  it("creates, updates and deletes an entry without a book", async () => {
    const userId = await createUser();
    const id = await createJournal(userId, entry());
    expect(await getJournal(userId, id)).toMatchObject({ title: "Ngày đầu", bookId: null, bookTitle: null, feelings: null });
    await updateJournal(userId, id, entry({ content: "Đã sửa", lessons: "Kiên nhẫn" }));
    expect(await getJournal(userId, id)).toMatchObject({ content: "Đã sửa", lessons: "Kiên nhẫn" });
    expect(await titles(userId, { q: "kien nhan" })).toEqual(["Ngày đầu"]);
    await deleteJournal(userId, id);
    await expect(getJournal(userId, id)).rejects.toThrow("Không tìm thấy");
  });

  it("generates a title from the content when blank", async () => {
    const userId = await createUser();
    const id = await createJournal(userId, entry({ title: "  ", content: "# Một **ngày** đẹp" }));
    expect((await getJournal(userId, id)).title).toBe("Một ngày đẹp");
    const symbols = await createJournal(userId, entry({ title: "", content: "***" }));
    expect((await getJournal(userId, symbols)).title).toBe("Nhật ký đọc");
  });

  it("rejects blank content and invalid dates", async () => {
    const userId = await createUser();
    await expect(createJournal(userId, entry({ content: "  " }))).rejects.toThrow();
    await expect(createJournal(userId, entry({ entryDate: "2026-02-30" }))).rejects.toThrow();
  });

  it("searches every text field and filters by book and date", async () => {
    const userId = await createUser();
    const bookId = await addBook(userId);
    await createJournal(userId, entry({ title: "A", entryDate: "2026-01-31", bookId }));
    await createJournal(userId, entry({ title: "B", entryDate: "2026-02-01", feelings: "Bình yên" }));
    await createJournal(userId, entry({ title: "C", entryDate: "2026-02-28", content: "Giảm 50%" }));
    expect(await titles(userId)).toEqual(["C", "B", "A"]);
    expect(await titles(userId, { bookId })).toEqual(["A"]);
    expect(await titles(userId, { q: "binh yen" })).toEqual(["B"]);
    expect(await titles(userId, { q: "%" })).toEqual(["C"]);
    expect(await titles(userId, { from: "2026-02-01", to: "2026-02-27" })).toEqual(["B"]);
    expect(await titles(userId, { bookId: "không-hợp-lệ", from: "x" })).toHaveLength(3);
  });

  it("pages long lists", async () => {
    const userId = await createUser();
    for (let i = 0; i < 25; i++) await createJournal(userId, entry({ title: `Mục ${i}` }));
    const second = await listJournals(userId, { page: 2 });
    expect(second).toMatchObject({ total: 25, pageCount: 2 });
    expect(second.items).toHaveLength(1);
  });

  it("survives deletion of its book", async () => {
    const userId = await createUser();
    const bookId = await addBook(userId);
    const id = await createJournal(userId, entry({ bookId }));
    expect((await getJournal(userId, id)).bookTitle).toBe("Đắc nhân tâm");
    await db.delete(books).where(eq(books.id, bookId));
    expect(await getJournal(userId, id)).toMatchObject({ bookId: null, content: "Nội dung" });
  });

  it("isolates accounts", async () => {
    const [owner, other] = [await createUser(), await createUser()];
    const id = await createJournal(owner, entry());
    const bookId = await addBook(owner);
    expect((await listJournals(other)).total).toBe(0);
    await expect(getJournal(other, id)).rejects.toThrow("Không tìm thấy");
    await expect(updateJournal(other, id, entry({ content: "x" }))).rejects.toThrow("Không tìm thấy");
    await expect(deleteJournal(other, id)).rejects.toThrow("Không tìm thấy");
    await expect(createJournal(other, entry({ bookId }))).rejects.toThrow("không tồn tại");
    expect((await getJournal(owner, id)).content).toBe("Nội dung");
  });
});
