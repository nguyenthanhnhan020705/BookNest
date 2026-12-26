import { eq, inArray, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { bookFileChunks, bookFiles, fileDeletions, user } from "@/db/schema";
import * as bookActions from "@/features/books/actions";
import { createBook, deleteBook } from "@/features/books/service";
import * as readerActions from "@/features/reader/actions";
import { purgeDeletedFiles } from "@/features/reader/file-deletions";
import { CHUNK_BYTES, chunkCount } from "@/features/reader/limits";
import { chunkKey, filePrefix } from "@/features/reader/object-keys";
import { deleteBookFile, finishUpload, getBookFile, getChunk, saveChunk, startUpload } from "@/features/reader/service";
import { NotFoundError, UserError } from "@/lib/errors";
import { setObjectStoreForTests } from "@/lib/object-store";
import { createUser } from "./helpers";
import { MemoryStore } from "./memory-store";

const request = vi.hoisted(() => ({ userId: "", after: [] as (() => Promise<void>)[] }));
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => { request.after.push(task); } }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/session", () => ({ getSessionUser: async () => ({ id: request.userId }) }));

const newBook = async (userId: string) => (await createBook(userId, { title: "Sách", totalPages: 200 }, "2026-06-15")).id;

function pdf(size: number, header = "%PDF-1.7"): Buffer {
  const data = Buffer.alloc(size, 7);
  data.write(header);
  return data;
}

const part = (data: Buffer, index: number) => data.subarray(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES);
const info = (data: Buffer) => ({ name: "sach.pdf", size: data.length, pageCount: 3 });

async function send(userId: string, bookId: string, data: Buffer): Promise<string> {
  const { id } = await startUpload(userId, bookId, info(data));
  for (let i = 0; i < chunkCount(data.length); i++) await saveChunk(userId, id, i, part(data, i));
  return id;
}

async function upload(userId: string, bookId: string, data: Buffer): Promise<string> {
  const id = await send(userId, bookId, data);
  await finishUpload(userId, id);
  return id;
}

const queued = async () => (await db.select({ id: fileDeletions.fileId }).from(fileDeletions)).map((row) => row.id);
const age = (fileId: string, hours: number) =>
  db.update(bookFiles).set({ createdAt: sql`now() - make_interval(hours => ${hours})` }).where(eq(bookFiles.id, fileId));

let store: MemoryStore;
let userId: string;
let bookId: string;

beforeEach(async () => {
  await db.delete(fileDeletions);
  store = new MemoryStore();
  setObjectStoreForTests(store);
  userId = await createUser();
  bookId = await newBook(userId);
  request.userId = userId;
  request.after = [];
});

afterEach(() => {
  setObjectStoreForTests(null);
  vi.restoreAllMocks();
});

/** An error for the log, not a message for the user or a 404. */
async function expectServerError(result: Promise<unknown>) {
  const error = await result.then(() => null, (reason: unknown) => reason);
  expect(error).toBeInstanceOf(Error);
  expect(error).not.toBeInstanceOf(UserError);
}

describe("book files in the object store", () => {
  it("returns the uploaded bytes and keeps none in the database", async () => {
    const data = pdf(CHUNK_BYTES + 10);
    data.write("cuối", CHUNK_BYTES + 2);
    const id = await upload(userId, bookId, data);
    expect([...store.objects.keys()]).toEqual([`book-files/${id}/0`, `book-files/${id}/1`]);
    expect(Buffer.concat([await getChunk(userId, id, 0), await getChunk(userId, id, 1)]).equals(data)).toBe(true);
    await expect(getChunk(userId, id, 2)).rejects.toThrow(NotFoundError);
    expect(await db.select({ index: bookFileChunks.index }).from(bookFileChunks).where(eq(bookFileChunks.fileId, id))).toEqual([]);
  });

  it("does not finish a file with a missing, extra or wrongly sized chunk", async () => {
    const data = pdf(CHUNK_BYTES + 10);
    const id = await send(userId, bookId, data);
    const last = store.objects.get(chunkKey(id, 1))!;
    store.objects.delete(chunkKey(id, 1));
    await expect(finishUpload(userId, id)).rejects.toThrow("chưa đầy đủ");
    store.objects.set(chunkKey(id, 1), last.subarray(1));
    await expect(finishUpload(userId, id)).rejects.toThrow("chưa đầy đủ");
    store.objects.set(chunkKey(id, 1), last);
    store.objects.set(chunkKey(id, 2), last);
    await expect(finishUpload(userId, id)).rejects.toThrow("chưa đầy đủ");
    // The right total size, split the wrong way.
    store.objects.delete(chunkKey(id, 2));
    store.objects.set(chunkKey(id, 0), data.subarray(0, CHUNK_BYTES - 1));
    store.objects.set(chunkKey(id, 1), data.subarray(CHUNK_BYTES - 1));
    await expect(finishUpload(userId, id)).rejects.toThrow("chưa đầy đủ");
    expect(await getBookFile(userId, bookId)).toBeNull();
  });

  it("rejects chunks that do not fit and files that are not a PDF", async () => {
    const { id } = await startUpload(userId, bookId, info(pdf(100)));
    await expect(saveChunk(userId, id, 0, pdf(99))).rejects.toThrow(UserError);
    await expect(saveChunk(userId, id, 1, pdf(100))).rejects.toThrow(UserError);
    expect(store.objects.size).toBe(0);
    await expect(upload(userId, bookId, pdf(100, "MZ"))).rejects.toThrow("không phải PDF");
    const late = Buffer.alloc(2000);
    late.write("%PDF-", 1020);
    await expect(upload(userId, bookId, late)).rejects.toThrow("không phải PDF");
    late.write("%PDF-", 1019);
    await expect(upload(userId, bookId, late)).resolves.toBeTruthy();
  });

  it("hides files from other accounts without asking the store", async () => {
    const other = await createUser();
    const id = await upload(userId, bookId, pdf(100));
    const { id: pending } = await startUpload(userId, bookId, info(pdf(100)));
    store.failing = true;
    for (const attempt of [
      () => getChunk(other, id, 0), () => saveChunk(other, pending, 0, pdf(100)), () => finishUpload(other, pending),
      () => getChunk(userId, pending, 0),
    ]) await expect(attempt(), attempt.toString()).rejects.toThrow(NotFoundError);
  });

  it("keeps the old file readable when the store fails during a new upload", async () => {
    const data = pdf(100);
    const old = await upload(userId, bookId, data);
    const { id: next } = await startUpload(userId, bookId, info(pdf(120)));
    store.failing = true;
    await expectServerError(saveChunk(userId, next, 0, pdf(120)));
    await expectServerError(finishUpload(userId, next));
    store.failing = false;
    expect(await getBookFile(userId, bookId)).toMatchObject({ id: old });
    expect((await getChunk(userId, old, 0)).equals(data)).toBe(true);
    // The same upload can go on.
    await saveChunk(userId, next, 0, pdf(120));
    await finishUpload(userId, next);
    expect(await getBookFile(userId, bookId)).toMatchObject({ id: next });
  });

  it("reports missing or damaged objects as server errors", async () => {
    const id = await upload(userId, bookId, pdf(100));
    store.objects.set(chunkKey(id, 0), pdf(99));
    await expectServerError(getChunk(userId, id, 0));
    store.objects.delete(chunkKey(id, 0));
    await expectServerError(getChunk(userId, id, 0));
  });

  it("reports a file in the store as a server error when no store is configured", async () => {
    const id = await upload(userId, bookId, pdf(100));
    const { id: pending } = await startUpload(userId, bookId, info(pdf(100)));
    setObjectStoreForTests(null);
    await expectServerError(getChunk(userId, id, 0));
    await expectServerError(saveChunk(userId, pending, 0, pdf(100)));
    await expectServerError(finishUpload(userId, pending));
    await purgeDeletedFiles();
    expect(store.objects.size).toBe(1);
  });

  it("still reads and finishes files of the database", async () => {
    setObjectStoreForTests(null);
    const data = pdf(100);
    const old = await upload(userId, bookId, data);
    const otherBook = await newBook(userId);
    const pending = await send(userId, otherBook, data);
    setObjectStoreForTests(store);
    expect((await getChunk(userId, old, 0)).equals(data)).toBe(true);
    await finishUpload(userId, pending);
    expect((await getChunk(userId, pending, 0)).equals(data)).toBe(true);
    expect(store.objects.size).toBe(0);
    // Replacing it moves the book to the store.
    await upload(userId, bookId, data);
    expect(store.objects.size).toBe(1);
    expect(await queued()).toEqual([]);
  });
});

describe("removing objects of deleted files", () => {
  it("removes them after a file is replaced or deleted, with its book or its account", async () => {
    const replaced = await upload(userId, bookId, pdf(CHUNK_BYTES + 10));
    const current = await upload(userId, bookId, pdf(100));
    expect(store.objects.size).toBe(3);
    await purgeDeletedFiles();
    expect((await store.list(filePrefix(replaced))).size).toBe(0);
    expect((await store.list(filePrefix(current))).size).toBe(1);

    await deleteBookFile(userId, bookId);
    await purgeDeletedFiles();
    expect(store.objects.size).toBe(0);

    await upload(userId, bookId, pdf(100));
    await deleteBook(userId, bookId);
    await purgeDeletedFiles();
    expect(store.objects.size).toBe(0);

    await upload(userId, await newBook(userId), pdf(100));
    await db.delete(user).where(eq(user.id, userId));
    await purgeDeletedFiles();
    expect(store.objects.size).toBe(0);
    expect(await queued()).toEqual([]);
  });

  it("deletes a book while the store is down and removes the objects later", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const id = await upload(userId, bookId, pdf(100));
    store.failing = true;
    await deleteBook(userId, bookId);
    await expect(purgeDeletedFiles()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
    expect(await queued()).toEqual([id]);
    store.failing = false;
    await purgeDeletedFiles();
    expect(await queued()).toEqual([]);
    expect(store.objects.size).toBe(0);
  });

  it("is not held up by files that always fail", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const id = await upload(userId, bookId, pdf(100));
    await deleteBookFile(userId, bookId);
    // More broken files than one run handles, all older than the good one.
    const broken = Array.from({ length: 50 }, () => crypto.randomUUID());
    await db.insert(fileDeletions).values(broken.map((fileId) => ({ fileId, size: 10, createdAt: new Date("2026-01-01") })));
    const remove = store.delete.bind(store);
    store.delete = async (keys) => {
      if (!keys.includes(chunkKey(id, 0))) throw new Error("Denied");
      await remove(keys);
    };
    for (let run = 0; run < 5; run++) await purgeDeletedFiles();
    expect(store.objects.size).toBe(0);
    expect((await queued()).sort()).toEqual(broken.sort());
  });

  it("can run twice at the same time, and logs a failing database", async () => {
    await upload(userId, bookId, pdf(100));
    await deleteBookFile(userId, bookId);
    await Promise.all([purgeDeletedFiles(), purgeDeletedFiles()]);
    expect(await queued()).toEqual([]);
    expect(store.objects.size).toBe(0);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const select = vi.fn(() => { throw new Error("Database is down"); });
    const { getHandle } = await import("@/db");
    vi.spyOn(getHandle().db, "select").mockImplementation(select as never);
    await expect(purgeDeletedFiles()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
  });

  it("leaves nothing behind when a file is deleted while a chunk is being stored", async () => {
    const { id } = await startUpload(userId, bookId, info(pdf(100)));
    const put = store.put.bind(store);
    let arrived = () => {};
    let release = () => {};
    const storing = new Promise<void>((resolve) => { arrived = resolve; });
    const released = new Promise<void>((resolve) => { release = resolve; });
    store.put = async (key, data) => { arrived(); await released; await put(key, data); };
    const saving = saveChunk(userId, id, 0, pdf(100));
    await storing;
    const deleting = deleteBookFile(userId, bookId).then(purgeDeletedFiles);
    await new Promise((resolve) => setTimeout(resolve, 200));
    release();
    await Promise.all([saving, deleting]);
    expect(store.objects.size).toBe(0);
    expect(await queued()).toEqual([]);
  });

  it("drops the user's own unfinished uploads after 24 hours, on any book", async () => {
    const other = await createUser();
    const [books, otherBook] = [[await newBook(userId), await newBook(userId), await newBook(userId)], await newBook(other)];
    const stale = await send(userId, books[0]!, pdf(100));
    const recent = await send(userId, books[1]!, pdf(100));
    const finished = await upload(userId, books[2]!, pdf(100));
    const foreign = await send(other, otherBook, pdf(100));
    for (const id of [stale, finished, foreign]) await age(id, 25);
    await age(recent, 23);
    await startUpload(userId, bookId, info(pdf(100)));
    const ids = [stale, recent, finished, foreign];
    const left = await db.select({ id: bookFiles.id }).from(bookFiles).where(inArray(bookFiles.id, ids));
    expect(left.map((file) => file.id).sort()).toEqual([recent, finished, foreign].sort());
    await purgeDeletedFiles();
    expect(store.objects.has(chunkKey(stale, 0))).toBe(false);
    expect(store.objects.size).toBe(3);
  });

  it("is scheduled by the actions only after a successful change", async () => {
    const data = pdf(100);
    expect(await readerActions.startUpload(bookId, { ...info(data), size: 0 })).toMatchObject({ ok: false });
    expect(request.after).toEqual([]);
    const started = await readerActions.startUpload(bookId, info(data));
    if (!started.ok) throw new Error(started.error);
    expect(request.after).toEqual([purgeDeletedFiles]);
    expect(await readerActions.finishUpload(started.data.id)).toMatchObject({ ok: false });
    expect(request.after).toHaveLength(1);
    await saveChunk(userId, started.data.id, 0, data);
    expect(await readerActions.finishUpload(started.data.id)).toMatchObject({ ok: true });
    expect(await readerActions.deleteBookFile(bookId)).toMatchObject({ ok: true });
    expect(await bookActions.deleteBook(bookId)).toMatchObject({ ok: true });
    expect(request.after).toEqual(Array(4).fill(purgeDeletedFiles));
    expect(store.objects.size).toBe(1);
    await request.after[3]!();
    expect(store.objects.size).toBe(0);
  });
});
