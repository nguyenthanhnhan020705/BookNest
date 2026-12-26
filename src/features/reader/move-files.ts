import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db, type DbOrTx } from "@/db";
import { bookFileChunks, bookFiles } from "@/db/schema";
import type { ObjectStore } from "@/lib/object-store";
import { chunkCount, chunkLength } from "./limits";
import { chunkKey, filePrefix } from "./object-keys";

const movable = and(eq(bookFiles.storage, "database"), isNotNull(bookFiles.completedAt));

async function verify(store: ObjectStore, fileId: string, size: number): Promise<void> {
  const stored = await store.list(filePrefix(fileId));
  let valid = stored.size === chunkCount(size);
  for (let index = 0; index < chunkCount(size); index++) {
    valid &&= stored.get(chunkKey(fileId, index)) === chunkLength(size, index);
  }
  if (!valid) throw new Error("The stored objects do not match the file");
}

/** Without this, the objects of a file deleted before the next run would stay forever. */
async function removeCopies(store: ObjectStore, fileId: string, tx: DbOrTx): Promise<void> {
  try {
    // If the connection was lost, so was the lock: another run may have moved the file, and these objects are its only copy.
    const [locked] = await tx.select({ id: bookFiles.id }).from(bookFiles).where(and(eq(bookFiles.id, fileId), movable));
    if (!locked) return;
    const keys = [...(await store.list(filePrefix(fileId))).keys()];
    if (keys.length > 0) await store.delete(keys);
  } catch {
    // The store or the database is probably down. The next run overwrites these objects.
  }
}

/** False when the file was deleted, replaced or moved since it was listed. */
async function moveFile(store: ObjectStore, fileId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    // Locked until the end, so the file cannot be deleted or replaced while it is copied.
    const [file] = await tx.select({ size: bookFiles.size }).from(bookFiles)
      .where(and(eq(bookFiles.id, fileId), movable)).for("update");
    if (!file) return false;
    try {
      // One chunk at a time keeps memory use small.
      for (let index = 0; index < chunkCount(file.size); index++) {
        const [chunk] = await tx.select({ data: bookFileChunks.data }).from(bookFileChunks)
          .where(and(eq(bookFileChunks.fileId, fileId), eq(bookFileChunks.index, index)));
        if (!chunk) throw new Error(`Chunk ${index} is missing`);
        await store.put(chunkKey(fileId, index), chunk.data);
      }
      await verify(store, fileId, file.size);
    } catch (error) {
      await removeCopies(store, fileId, tx);
      throw error;
    }
    await tx.update(bookFiles).set({ storage: "object" }).where(eq(bookFiles.id, fileId));
    await tx.delete(bookFileChunks).where(eq(bookFileChunks.fileId, fileId));
    return true;
  });
}

/**
 * Moves the content of every finished file from the database to the object store. A file that fails stays
 * readable from the database and is tried again by the next run.
 */
export async function moveFilesToObjectStore(
  store: ObjectStore, onMoved?: (done: number, total: number) => void,
): Promise<{ moved: number; failed: number }> {
  const files = await db.select({ id: bookFiles.id }).from(bookFiles).where(movable)
    .orderBy(asc(bookFiles.createdAt), asc(bookFiles.id));
  let moved = 0;
  let failed = 0;
  for (const { id } of files) {
    let done = false;
    try {
      done = await moveFile(store, id);
    } catch (error) {
      failed++;
      // Only the message: the details of a database error can contain the row.
      console.error(`Could not move file ${id}:`, error instanceof Error ? error.message : "unknown error");
    }
    if (!done) continue;
    moved++;
    onMoved?.(moved, files.length);
  }
  return { moved, failed };
}
