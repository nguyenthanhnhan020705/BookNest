import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { bookFileChunks, bookFiles, fileDeletions, user } from "@/db/schema";
import { createBook } from "@/features/books/service";
import { CHUNK_BYTES, chunkCount } from "@/features/reader/limits";
import { moveFilesToObjectStore } from "@/features/reader/move-files";
import { chunkKey } from "@/features/reader/object-keys";
import { createUser } from "./helpers";
import { MemoryStore } from "./memory-store";

const NAME = "ten-rieng-tu.pdf";

function pdf(size: number, fill = 7): Buffer {
  const data = Buffer.alloc(size, fill);
  data.write("%PDF-1.7");
  return data;
}

let created = 0;

/** Files are moved in the order they were added. */
async function addFile(data: Buffer, values: Partial<typeof bookFiles.$inferInsert> = {}): Promise<string> {
  const userId = await createUser();
  const { id: bookId } = await createBook(userId, { title: "Sách" }, "2026-06-15");
  const [file] = await db.insert(bookFiles).values({
    userId, bookId, name: NAME, size: data.length, pageCount: 1, completedAt: new Date(), createdAt: new Date(++created * 1000), ...values,
  }).returning({ id: bookFiles.id });
  if (values.storage !== "object") {
    for (let index = 0; index < chunkCount(data.length); index++) {
      await db.insert(bookFileChunks)
        .values({ fileId: file!.id, index, data: data.subarray(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES) });
    }
  }
  return file!.id;
}

const storageOf = async (fileId: string) =>
  (await db.select({ storage: bookFiles.storage }).from(bookFiles).where(eq(bookFiles.id, fileId)))[0]?.storage;

async function inDatabase(fileId: string): Promise<Buffer> {
  const chunks = await db.select({ data: bookFileChunks.data }).from(bookFileChunks)
    .where(eq(bookFileChunks.fileId, fileId)).orderBy(bookFileChunks.index);
  return Buffer.concat(chunks.map((chunk) => chunk.data));
}

function inStore(store: MemoryStore, fileId: string, size: number): Buffer {
  return Buffer.concat(Array.from({ length: chunkCount(size) }, (_, index) => store.objects.get(chunkKey(fileId, index))!));
}

describe("moving files to the object store", () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await db.delete(user);
    await db.delete(fileDeletions);
    log = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => log.mockRestore());

  it("keeps the bytes identical and removes them from the database", async () => {
    const store = new MemoryStore();
    const [large, exact] = [pdf(CHUNK_BYTES + 10), pdf(CHUNK_BYTES, 9)];
    large.write("cuối", CHUNK_BYTES + 2);
    const [first, second] = [await addFile(large), await addFile(exact)];
    const progress: number[][] = [];
    expect(await moveFilesToObjectStore(store, (done, total) => progress.push([done, total]))).toEqual({ moved: 2, failed: 0 });
    expect(progress).toEqual([[1, 2], [2, 2]]);
    for (const [id, data] of [[first, large], [second, exact]] as const) {
      expect(inStore(store, id, data.length).equals(data)).toBe(true);
      expect(await storageOf(id)).toBe("object");
      expect(await inDatabase(id)).toHaveLength(0);
    }
    expect(store.objects.size).toBe(3);
    expect(await moveFilesToObjectStore(store)).toEqual({ moved: 0, failed: 0 });
  });

  it("leaves unfinished uploads and files already moved alone", async () => {
    const store = new MemoryStore();
    const data = pdf(100);
    const pending = await addFile(data, { completedAt: null });
    const moved = await addFile(data, { storage: "object" });
    await store.put(chunkKey(moved, 0), data);
    const put = vi.spyOn(store, "put");
    expect(await moveFilesToObjectStore(store)).toEqual({ moved: 0, failed: 0 });
    expect(put).not.toHaveBeenCalled();
    expect(await storageOf(pending)).toBe("database");
    expect((await inDatabase(pending)).equals(data)).toBe(true);
    expect(store.objects.get(chunkKey(moved, 0))!.equals(data)).toBe(true);
  });

  it("keeps the database copy when the store fails, and finishes on the next run", async () => {
    const store = new MemoryStore();
    const data = pdf(CHUNK_BYTES + 10);
    const id = await addFile(data);
    store.failing = true;
    expect(await moveFilesToObjectStore(store)).toEqual({ moved: 0, failed: 1 });
    expect(await storageOf(id)).toBe("database");
    expect((await inDatabase(id)).equals(data)).toBe(true);
    const logged = log.mock.calls.flat().join(" ");
    expect(logged).toContain(id);
    expect(logged).not.toContain(NAME);

    store.failing = false;
    // Left by a run that was killed halfway.
    await store.put(chunkKey(id, 0), Buffer.alloc(5));
    expect(await moveFilesToObjectStore(store)).toEqual({ moved: 1, failed: 0 });
    expect(inStore(store, id, data.length).equals(data)).toBe(true);
  });

  it("moves the other files when one has a missing chunk", async () => {
    const store = new MemoryStore();
    const data = pdf(CHUNK_BYTES + 10);
    const [bad, good] = [await addFile(data), await addFile(data)];
    await db.delete(bookFileChunks).where(and(eq(bookFileChunks.fileId, bad), eq(bookFileChunks.index, 1)));
    expect(await moveFilesToObjectStore(store)).toEqual({ moved: 1, failed: 1 });
    expect([await storageOf(bad), await storageOf(good)]).toEqual(["database", "object"]);
    expect(await inDatabase(bad)).toHaveLength(CHUNK_BYTES);
    // Nothing is left behind for a file that did not move.
    expect([...store.objects.keys()]).toEqual([chunkKey(good, 0), chunkKey(good, 1)]);
  });

  it("does not trust a write that is short, lost or unexpected", async () => {
    const data = pdf(CHUNK_BYTES + 10);
    const id = await addFile(data);
    const last = chunkKey(id, 1);
    const faults: ((store: MemoryStore) => void)[] = [
      (store) => store.objects.set(last, Buffer.alloc(9)),
      (store) => store.objects.delete(last),
      (store) => store.objects.set(chunkKey(id, 2), Buffer.alloc(1)),
    ];
    for (const fault of faults) {
      const store = new MemoryStore();
      const put = store.put.bind(store);
      store.put = async (key, value) => {
        await put(key, value);
        if (key === last) fault(store);
      };
      expect(await moveFilesToObjectStore(store)).toEqual({ moved: 0, failed: 1 });
      expect(await storageOf(id)).toBe("database");
      expect((await inDatabase(id)).equals(data)).toBe(true);
    }
  });

  it("skips a file deleted before its turn", async () => {
    const store = new MemoryStore();
    const [first, second] = [await addFile(pdf(100)), await addFile(pdf(100))];
    // Not awaited by the move, but queued before the next file starts.
    let deletion: Promise<unknown> | undefined;
    const result = await moveFilesToObjectStore(store, () => {
      deletion = db.delete(bookFiles).where(eq(bookFiles.id, second)).execute();
    });
    await deletion;
    expect(result).toEqual({ moved: 1, failed: 0 });
    expect([...store.objects.keys()]).toEqual([chunkKey(first, 0)]);
  });
});
