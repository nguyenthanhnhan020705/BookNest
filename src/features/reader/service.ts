import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type DbOrTx } from "@/db";
import { bookFileChunks, bookFiles, books } from "@/db/schema";
import { fillTotalPages, lockBook } from "@/features/books/service";
import { NotFoundError, UserError } from "@/lib/errors";
import { requiredText } from "@/lib/validation";
import { chunkCount, chunkLength, MAX_PDF_BYTES } from "./limits";

export type BookFile = { id: string; bookId: string; name: string; size: number; pageCount: number; lastPage: number };

const NOT_PDF = "File này không phải PDF hợp lệ.";
const INCOMPLETE = "File tải lên chưa đầy đủ. Vui lòng thử lại.";

const uploadSchema = z.object({
  name: requiredText(255, "File cần có tên."),
  size: z.number().int().min(1, NOT_PDF).max(MAX_PDF_BYTES, "File PDF tối đa 50 MB."),
  pageCount: z.number().int().min(1, NOT_PDF).max(100_000, NOT_PDF),
});

const fileNotFound = () => new NotFoundError("Không tìm thấy file PDF này.");

/** Starts an upload. The current file of the book stays in place until `finishUpload`. */
export async function startUpload(userId: string, bookId: string, input: unknown): Promise<{ id: string }> {
  const values = uploadSchema.parse(input);
  return db.transaction(async (tx) => {
    await lockBook(userId, bookId, tx);
    // Leftovers of interrupted uploads.
    await tx.delete(bookFiles).where(and(eq(bookFiles.bookId, bookId), isNull(bookFiles.completedAt)));
    const [file] = await tx.insert(bookFiles).values({ ...values, userId, bookId }).returning({ id: bookFiles.id });
    return file!;
  });
}

async function lockPending(userId: string, fileId: string, tx: DbOrTx) {
  const [file] = await tx.select().from(bookFiles)
    .where(and(eq(bookFiles.id, fileId), eq(bookFiles.userId, userId), isNull(bookFiles.completedAt))).for("update");
  if (!file) throw fileNotFound();
  return file;
}

export async function saveChunk(userId: string, fileId: string, index: number, data: Buffer): Promise<void> {
  await db.transaction(async (tx) => {
    const { size } = await lockPending(userId, fileId, tx);
    if (!Number.isInteger(index) || index < 0 || index >= chunkCount(size) || data.length !== chunkLength(size, index)) {
      throw new UserError(INCOMPLETE);
    }
    await tx.insert(bookFileChunks).values({ fileId, index, data })
      .onConflictDoUpdate({ target: [bookFileChunks.fileId, bookFileChunks.index], set: { data } });
  });
}

/** Checks the uploaded file and puts it in the place of the previous one. */
export async function finishUpload(userId: string, fileId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [found] = await tx.select({ bookId: bookFiles.bookId }).from(bookFiles)
      .where(and(eq(bookFiles.id, fileId), eq(bookFiles.userId, userId)));
    if (!found) throw fileNotFound();
    // The book is always locked before its files, as in the other functions.
    const book = await lockBook(userId, found.bookId, tx);
    const { bookId, size, pageCount } = await lockPending(userId, fileId, tx);
    const [stored] = await tx.select({
      chunks: count(), bytes: sql<string | null>`sum(octet_length(${bookFileChunks.data}))`,
    }).from(bookFileChunks).where(eq(bookFileChunks.fileId, fileId));
    if (stored?.chunks !== chunkCount(size) || Number(stored.bytes) !== size) throw new UserError(INCOMPLETE);
    const [head] = await tx.select({ isPdf: sql<boolean>`position('%PDF-'::bytea in substring(${bookFileChunks.data} from 1 for 1024)) > 0` })
      .from(bookFileChunks).where(and(eq(bookFileChunks.fileId, fileId), eq(bookFileChunks.index, 0)));
    if (!head?.isPdf) throw new UserError(NOT_PDF);
    const [previous] = await tx.delete(bookFiles).where(and(eq(bookFiles.bookId, bookId), isNotNull(bookFiles.completedAt)))
      .returning({ lastPage: bookFiles.lastPage });
    // A better copy of the same book opens where the old one was left.
    await tx.update(bookFiles).set({
      completedAt: new Date(), ...(previous && { lastPage: sql`least(${previous.lastPage}::integer, ${bookFiles.pageCount})` }),
    }).where(eq(bookFiles.id, fileId));
    await fillTotalPages(book, pageCount, tx);
  });
}

const FILE_COLUMNS = {
  id: bookFiles.id, bookId: bookFiles.bookId, name: bookFiles.name, size: bookFiles.size,
  pageCount: bookFiles.pageCount, lastPage: bookFiles.lastPage,
};

/** The finished files of these books, by book id. */
export async function listBookFiles(userId: string, bookIds: string[]): Promise<Map<string, BookFile>> {
  if (bookIds.length === 0) return new Map();
  const files = await db.select(FILE_COLUMNS).from(bookFiles)
    .where(and(eq(bookFiles.userId, userId), inArray(bookFiles.bookId, bookIds), isNotNull(bookFiles.completedAt)));
  return new Map(files.map((file) => [file.bookId, file]));
}

/** The book to open when it is time to read: one being read, or one left partway, that has a PDF. */
export async function getBookToContinue(userId: string): Promise<string | null> {
  const [found] = await db.select({ id: books.id }).from(books)
    .innerJoin(bookFiles, and(eq(bookFiles.bookId, books.id), isNotNull(bookFiles.completedAt)))
    .where(and(
      eq(books.userId, userId),
      or(eq(books.status, "reading"), and(inArray(books.status, ["want_to_read", "paused"]), gt(bookFiles.lastPage, 1))),
    ))
    .orderBy(desc(eq(books.status, "reading")), desc(books.updatedAt), asc(books.id)).limit(1);
  return found?.id ?? null;
}

export async function getBookFile(userId: string, bookId: string): Promise<BookFile | null> {
  return (await listBookFiles(userId, [bookId])).get(bookId) ?? null;
}

export async function getChunk(userId: string, fileId: string, index: number): Promise<Buffer> {
  const [chunk] = await db.select({ data: bookFileChunks.data }).from(bookFileChunks)
    .innerJoin(bookFiles, eq(bookFiles.id, bookFileChunks.fileId))
    .where(and(
      eq(bookFileChunks.fileId, fileId), eq(bookFileChunks.index, index),
      eq(bookFiles.userId, userId), isNotNull(bookFiles.completedAt),
    ));
  if (!chunk) throw fileNotFound();
  return chunk.data;
}

/** Only a place to resume from: reading progress comes from reading sessions. */
export async function setLastPage(userId: string, fileId: string, page: number): Promise<void> {
  const own = and(eq(bookFiles.id, fileId), eq(bookFiles.userId, userId), isNotNull(bookFiles.completedAt));
  const [file] = await db.select({ pageCount: bookFiles.pageCount }).from(bookFiles).where(own);
  if (!file) throw fileNotFound();
  if (!Number.isInteger(page) || page < 1 || page > file.pageCount) throw new UserError("Số trang không hợp lệ.");
  await db.update(bookFiles).set({ lastPage: page }).where(own);
}

export async function deleteBookFile(userId: string, bookId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await lockBook(userId, bookId, tx);
    await tx.delete(bookFiles).where(eq(bookFiles.bookId, bookId));
  });
}
