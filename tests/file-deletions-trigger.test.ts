import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { db } from "@/db";
import { bookFiles, books, fileDeletions, user } from "@/db/schema";
import { createBook } from "@/features/books/service";
import { createUser } from "./helpers";

async function addFile(userId: string, storage: "database" | "object") {
  const { id: bookId } = await createBook(userId, { title: "Sách" }, "2026-06-15");
  const [file] = await db.insert(bookFiles)
    .values({ userId, bookId, name: "a.pdf", size: 10, pageCount: 1, storage }).returning({ id: bookFiles.id });
  return { bookId, fileId: file!.id };
}

const queued = (fileId: string) => db.select({ size: fileDeletions.size }).from(fileDeletions).where(eq(fileDeletions.fileId, fileId));

it("queues the objects of files deleted directly, with their book or with their account", async () => {
  const userId = await createUser();
  const [direct, withBook, withUser, inDatabase] = [
    await addFile(userId, "object"), await addFile(userId, "object"), await addFile(userId, "object"), await addFile(userId, "database"),
  ];
  await db.delete(bookFiles).where(eq(bookFiles.id, direct.fileId));
  expect(await queued(direct.fileId)).toEqual([{ size: 10 }]);
  await db.delete(books).where(eq(books.id, withBook.bookId));
  expect(await queued(withBook.fileId)).toEqual([{ size: 10 }]);
  await db.delete(user).where(eq(user.id, userId));
  expect(await queued(withUser.fileId)).toEqual([{ size: 10 }]);
  expect(await queued(inDatabase.fileId)).toEqual([]);
});
