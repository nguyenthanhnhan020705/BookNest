import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { bookFileChunks, bookFiles } from "@/db/schema";
import { createBook, deleteBook, getBook } from "@/features/books/service";
import { CHUNK_BYTES, chunkCount, chunkLength, MAX_PDF_BYTES } from "@/features/reader/limits";
import {
  deleteBookFile, finishUpload, getBookFile, getChunk, listBookFiles, saveChunk, setLastPage, startUpload,
} from "@/features/reader/service";
import { NotFoundError, UserError } from "@/lib/errors";
import { createUser } from "./helpers";

const newBook = async (userId: string) => (await createBook(userId, { title: "Sách", totalPages: 200 }, "2026-06-15")).id;

function pdf(size: number, header = "%PDF-1.7"): Buffer {
  const data = Buffer.alloc(size, 7);
  data.write(header);
  return data;
}

const part = (data: Buffer, index: number) => data.subarray(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES);
const info = (data: Buffer, name = "sach.pdf") => ({ name, size: data.length, pageCount: 3 });

async function upload(userId: string, bookId: string, data: Buffer, name?: string): Promise<string> {
  const { id } = await startUpload(userId, bookId, info(data, name));
  for (let i = 0; i < chunkCount(data.length); i++) await saveChunk(userId, id, i, part(data, i));
  await finishUpload(userId, id);
  return id;
}

const chunksOf = (fileId: string) =>
  db.select({ index: bookFileChunks.index }).from(bookFileChunks).where(eq(bookFileChunks.fileId, fileId));

describe("book files", () => {
  it("splits a size into chunks", () => {
    expect([1, CHUNK_BYTES, CHUNK_BYTES + 10].map(chunkCount)).toEqual([1, 1, 2]);
    expect([0, 1, 2].map((i) => chunkLength(CHUNK_BYTES + 10, i))).toEqual([CHUNK_BYTES, 10, 0]);
  });

  it("returns the uploaded bytes unchanged", async () => {
    const userId = await createUser();
    const bookId = await newBook(userId);
    const data = pdf(CHUNK_BYTES + 10);
    data.write("cuối", CHUNK_BYTES + 2);
    const id = await upload(userId, bookId, data);
    expect(await getBookFile(userId, bookId))
      .toEqual({ id, bookId, name: "sach.pdf", size: data.length, pageCount: 3, lastPage: 1 });
    expect(Buffer.concat([await getChunk(userId, id, 0), await getChunk(userId, id, 1)]).equals(data)).toBe(true);
    await expect(getChunk(userId, id, 2)).rejects.toThrow(NotFoundError);
  });

  it("rejects invalid sizes and page counts", async () => {
    const userId = await createUser();
    const bookId = await newBook(userId);
    const valid = { name: "a.pdf", size: 10, pageCount: 1 };
    for (const change of [{ size: 0 }, { size: MAX_PDF_BYTES + 1 }, { size: 1.5 }, { pageCount: 0 }, { name: " " }]) {
      await expect(startUpload(userId, bookId, { ...valid, ...change }), JSON.stringify(change)).rejects.toThrow();
    }
    await expect(startUpload(userId, bookId, { ...valid, size: MAX_PDF_BYTES })).resolves.toHaveProperty("id");
  });

  it("rejects chunks that do not fit the file", async () => {
    const userId = await createUser();
    const { id } = await startUpload(userId, await newBook(userId), info(pdf(100)));
    await expect(saveChunk(userId, id, 0, pdf(99))).rejects.toThrow(UserError);
    await expect(saveChunk(userId, id, 1, pdf(100))).rejects.toThrow(UserError);
    await expect(saveChunk(userId, id, -1, pdf(100))).rejects.toThrow(UserError);
  });

  it("does not finish an incomplete file or one that is not a PDF", async () => {
    const userId = await createUser();
    const bookId = await newBook(userId);
    const data = pdf(CHUNK_BYTES + 10);
    const { id } = await startUpload(userId, bookId, info(data));
    await saveChunk(userId, id, 0, part(data, 0));
    await expect(finishUpload(userId, id)).rejects.toThrow(UserError);
    await expect(upload(userId, bookId, pdf(100, "MZ"))).rejects.toThrow("PDF");
    expect(await getBookFile(userId, bookId)).toBeNull();
  });

  it("accepts the same chunk twice", async () => {
    const userId = await createUser();
    const bookId = await newBook(userId);
    const data = pdf(100);
    const { id } = await startUpload(userId, bookId, info(data));
    await saveChunk(userId, id, 0, Buffer.alloc(100));
    await saveChunk(userId, id, 0, data);
    await finishUpload(userId, id);
    expect((await getChunk(userId, id, 0)).equals(data)).toBe(true);
    // A finished file can no longer change.
    await expect(saveChunk(userId, id, 0, data)).rejects.toThrow(NotFoundError);
  });

  it("keeps the old file until the new one is complete", async () => {
    const userId = await createUser();
    const bookId = await newBook(userId);
    const old = await upload(userId, bookId, pdf(100), "cu.pdf");
    const data = pdf(120);
    const abandoned = await startUpload(userId, bookId, info(data));
    await saveChunk(userId, abandoned.id, 0, data);
    expect(await getBookFile(userId, bookId)).toMatchObject({ id: old, name: "cu.pdf" });
    await expect(getChunk(userId, abandoned.id, 0)).rejects.toThrow(NotFoundError);

    const next = await upload(userId, bookId, data, "moi.pdf");
    expect(await getBookFile(userId, bookId)).toMatchObject({ id: next, name: "moi.pdf" });
    await expect(getChunk(userId, old, 0)).rejects.toThrow(NotFoundError);
    expect(await chunksOf(old)).toEqual([]);
    expect(await chunksOf(abandoned.id)).toEqual([]);
  });

  it("lists which books have a finished file, for the owner only", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const [ready, pending, none] = [await newBook(a), await newBook(a), await newBook(a)];
    const id = await upload(a, ready, pdf(100));
    await startUpload(a, pending, info(pdf(100)));
    const files = await listBookFiles(a, [ready, pending, none]);
    expect([...files.keys()]).toEqual([ready]);
    expect(files.get(ready)).toEqual(await getBookFile(a, ready));
    expect(files.get(ready)).toMatchObject({ id });
    expect((await listBookFiles(b, [ready])).size).toBe(0);
    expect((await listBookFiles(a, [])).size).toBe(0);
  });

  it("hides files from other accounts", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const bookId = await newBook(a);
    const data = pdf(100);
    const id = await upload(a, bookId, data);
    const pending = await startUpload(a, bookId, info(data));
    expect(await getBookFile(b, bookId)).toBeNull();
    for (const attempt of [
      () => startUpload(b, bookId, info(data)), () => saveChunk(b, pending.id, 0, data), () => finishUpload(b, pending.id),
      () => getChunk(b, id, 0), () => setLastPage(b, id, 2), () => deleteBookFile(b, bookId),
    ]) await expect(attempt(), attempt.toString()).rejects.toThrow(NotFoundError);
    expect(await getBookFile(a, bookId)).toMatchObject({ id, lastPage: 1 });
  });

  it("deletes the file alone, or together with its book", async () => {
    const userId = await createUser();
    const bookId = await newBook(userId);
    const first = await upload(userId, bookId, pdf(100));
    await deleteBookFile(userId, bookId);
    expect(await getBookFile(userId, bookId)).toBeNull();
    expect(await chunksOf(first)).toEqual([]);
    const second = await upload(userId, bookId, pdf(100));
    await deleteBook(userId, bookId);
    expect(await db.select().from(bookFiles).where(eq(bookFiles.bookId, bookId))).toEqual([]);
    expect(await chunksOf(second)).toEqual([]);
  });

  it("remembers the page without touching reading progress", async () => {
    const userId = await createUser();
    const bookId = await newBook(userId);
    const id = await upload(userId, bookId, pdf(100));
    const before = await getBook(userId, bookId);
    await setLastPage(userId, id, 2);
    expect(await getBookFile(userId, bookId)).toMatchObject({ lastPage: 2 });
    for (const page of [0, 4, 1.5]) await expect(setLastPage(userId, id, page)).rejects.toThrow(UserError);
    expect(await getBook(userId, bookId)).toEqual(before);
  });
});
