import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { bookFiles } from "@/db/schema";
import { createBook } from "@/features/books/service";
import { finishUpload, getBookFile, saveChunk, startUpload } from "@/features/reader/service";
import { pdfQuotaBytes } from "@/features/reader/quota";
import { UserError } from "@/lib/errors";
import { setObjectStoreForTests } from "@/lib/object-store";
import { createUser } from "./helpers";
import { MemoryStore } from "./memory-store";

const MB = 1024 * 1024;
const FULL = "Bạn đã dùng hết dung lượng PDF. Hãy xóa bớt file rồi thử lại.";
const newBook = async (userId: string) => (await createBook(userId, { title: "Sách" }, "2026-06-15")).id;
const start = (userId: string, bookId: string, size: number) =>
  startUpload(userId, bookId, { name: "a.pdf", size, pageCount: 3 });

beforeEach(() => { vi.stubEnv("PDF_QUOTA_MB", "2"); });
afterEach(() => {
  vi.unstubAllEnvs();
  setObjectStoreForTests(null);
});

describe("PDF quota setting", () => {
  it("is 1 GB unless set", () => {
    expect(pdfQuotaBytes()).toBe(2 * MB);
    for (const unset of [undefined, ""]) {
      vi.stubEnv("PDF_QUOTA_MB", unset);
      expect(pdfQuotaBytes()).toBe(1024 * MB);
    }
  });

  it("rejects anything but a positive whole number", async () => {
    const userId = await createUser();
    const bookId = await newBook(userId);
    for (const value of ["0", "-1", "1.5", "1e3", "abc", "10MB", "9".repeat(30)]) {
      vi.stubEnv("PDF_QUOTA_MB", value);
      expect(pdfQuotaBytes, value).toThrow("PDF_QUOTA_MB");
      const error = await start(userId, bookId, 10).catch((reason: unknown) => reason);
      expect(error, value).toBeInstanceOf(Error);
      expect(error, value).not.toBeInstanceOf(UserError);
    }
  });
});

describe.each(["database", "object"] as const)("PDF quota with files in the %s", (storage) => {
  beforeEach(() => { setObjectStoreForTests(storage === "object" ? new MemoryStore() : null); });

  it("can be used up exactly, counting unfinished uploads of this user only", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    await start(other, await newBook(other), 2 * MB);
    const { id } = await start(userId, await newBook(userId), MB);
    expect(await db.select({ storage: bookFiles.storage }).from(bookFiles).where(eq(bookFiles.id, id))).toEqual([{ storage }]);
    const second = await newBook(userId);
    const tooMuch = start(userId, second, MB + 1);
    await expect(tooMuch).rejects.toThrow(UserError);
    await expect(tooMuch).rejects.toThrow(FULL);
    await expect(start(userId, second, MB)).resolves.toHaveProperty("id");
    await expect(start(userId, await newBook(userId), 1)).rejects.toThrow(FULL);
  });

  it("does not count the file being replaced, and keeps it when the new one is too big", async () => {
    const userId = await createUser();
    const bookId = await newBook(userId);
    const data = Buffer.alloc(2 * MB);
    data.write("%PDF-1.7");
    const { id } = await start(userId, bookId, data.length);
    await saveChunk(userId, id, 0, data);
    await finishUpload(userId, id);
    await expect(start(userId, bookId, 2 * MB + 1)).rejects.toThrow(FULL);
    expect(await getBookFile(userId, bookId)).toMatchObject({ id });
    await expect(start(userId, bookId, 2 * MB)).resolves.toHaveProperty("id");
  });

  it("holds for uploads started at the same time", async () => {
    const userId = await createUser();
    const books = [await newBook(userId), await newBook(userId), await newBook(userId), await newBook(userId)];
    const results = await Promise.allSettled(books.map((bookId) => start(userId, bookId, MB)));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(2);
    for (const result of results) if (result.status === "rejected") expect(result.reason).toMatchObject({ message: FULL });
  });

  it("does not count uploads abandoned a day ago", async () => {
    const userId = await createUser();
    const { id } = await start(userId, await newBook(userId), 2 * MB);
    const bookId = await newBook(userId);
    await expect(start(userId, bookId, MB)).rejects.toThrow(FULL);
    await db.update(bookFiles).set({ createdAt: sql`now() - interval '25 hours'` }).where(eq(bookFiles.id, id));
    await expect(start(userId, bookId, MB)).resolves.toHaveProperty("id");
  });
});
