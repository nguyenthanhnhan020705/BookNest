import { asc, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { fileDeletions } from "@/db/schema";
import { getObjectStore } from "@/lib/object-store";
import { chunkCount } from "./limits";
import { chunkKey } from "./object-keys";

const BATCH = 20;

/**
 * Removes the objects of deleted files, oldest first. Runs after the response, so it never rejects: files that fail
 * stay queued for the next run. Two runs may take the same files, because deleting an object twice is harmless.
 */
export async function purgeDeletedFiles(): Promise<void> {
  try {
    const store = getObjectStore();
    if (!store) return;
    const files = await db.select({ id: fileDeletions.fileId, size: fileDeletions.size }).from(fileDeletions)
      .orderBy(asc(fileDeletions.createdAt)).limit(BATCH);
    // No transaction: the database connection is free while the store works.
    const results = await Promise.allSettled(files.map(({ id, size }) =>
      store.delete(Array.from({ length: chunkCount(size) }, (_, index) => chunkKey(id, index)))));
    const removed: string[] = [];
    const failed: string[] = [];
    results.forEach((result, i) => {
      const { id } = files[i]!;
      if (result.status === "fulfilled") return removed.push(id);
      failed.push(id);
      console.error(`Could not remove the objects of file ${id}:`, result.reason);
    });
    if (removed.length > 0) await db.delete(fileDeletions).where(inArray(fileDeletions.fileId, removed));
    // To the back of the queue, so that files that always fail do not fill every batch.
    if (failed.length > 0) await db.update(fileDeletions).set({ createdAt: sql`now()` }).where(inArray(fileDeletions.fileId, failed));
  } catch (error) {
    console.error("Could not remove the objects of deleted files:", error);
  }
}
