import { and, asc, count, desc, eq, gte, inArray, lte, max, min } from "drizzle-orm";
import { db, type DbOrTx } from "@/db";
import { books, readingSessions } from "@/db/schema";
import { lockBook, type Book } from "@/features/books/service";
import { NotFoundError, UserError } from "@/lib/errors";
import { countUnionPages } from "@/lib/intervals";
import { PAGE_SIZE, pageBefore, toPaged, type Paged } from "@/lib/paging";
import { sessionSchema } from "./schema";

export type Session = typeof readingSessions.$inferSelect;
export type SessionWithBook = Session & { bookTitle: string };
/** `completed` is true when this change finished the book. */
export type SessionSaved = { completed: boolean };

export async function listSessions(
  userId: string, filters: { bookId?: string; from?: string; to?: string; page?: number } = {},
): Promise<Paged<SessionWithBook>> {
  const page = filters.page ?? 1;
  const where = and(
    eq(readingSessions.userId, userId),
    filters.bookId ? eq(readingSessions.bookId, filters.bookId) : undefined,
    filters.from ? gte(readingSessions.readOn, filters.from) : undefined,
    filters.to ? lte(readingSessions.readOn, filters.to) : undefined,
  );
  const [rows, [total]] = await Promise.all([
    db.select({ session: readingSessions, bookTitle: books.title }).from(readingSessions)
      .innerJoin(books, eq(books.id, readingSessions.bookId)).where(where)
      .orderBy(desc(readingSessions.readOn), desc(readingSessions.createdAt), asc(readingSessions.id))
      .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ value: count() }).from(readingSessions).where(where),
  ]);
  const last = pageBefore(page, total?.value ?? 0);
  if (last) return listSessions(userId, { ...filters, page: last });
  return toPaged(rows.map((row) => ({ ...row.session, bookTitle: row.bookTitle })), total?.value ?? 0, page);
}

/** Last page of the most recent session of each book; books without sessions are absent. */
export async function getLastPages(userId: string, bookIds: string[]): Promise<Map<string, number>> {
  if (bookIds.length === 0) return new Map();
  const rows = await db
    .selectDistinctOn([readingSessions.bookId], { bookId: readingSessions.bookId, endPage: readingSessions.endPage })
    .from(readingSessions)
    .where(and(eq(readingSessions.userId, userId), inArray(readingSessions.bookId, bookIds)))
    .orderBy(readingSessions.bookId, desc(readingSessions.readOn), desc(readingSessions.createdAt));
  return new Map(rows.map((row) => [row.bookId, row.endPage]));
}

function parseSession(input: unknown, today: string) {
  const values = sessionSchema.parse(input);
  if (values.readOn > today) {
    throw new UserError("Ngày đọc không được ở tương lai.", { readOn: "Ngày đọc không được ở tương lai." });
  }
  return values;
}

function checkPages(book: Book, endPage: number) {
  if (book.totalPages && endPage > book.totalPages) {
    const message = `Sách chỉ có ${book.totalPages} trang.`;
    throw new UserError(message, { endPage: message });
  }
}

type DateSpan = { first: string; last: string };

async function sessionSpan(tx: DbOrTx, bookId: string): Promise<DateSpan | undefined> {
  const [row] = await tx.select({ first: min(readingSessions.readOn), last: max(readingSessions.readOn) })
    .from(readingSessions).where(eq(readingSessions.bookId, bookId));
  return row?.first && row.last ? { first: row.first, last: row.last } : undefined;
}

/**
 * Recomputes the locked book from its sessions. `newActivityOn` is set when a session
 * was added to this book: it resumes a book that was waiting or paused. `before` is the
 * span of the sessions before an edit or delete: book dates that came from it follow the change.
 */
async function syncBook(
  tx: DbOrTx, book: Book, { newActivityOn, before }: { newActivityOn?: string; before?: DateSpan },
): Promise<SessionSaved> {
  const sessions = await tx
    .select({ startPage: readingSessions.startPage, endPage: readingSessions.endPage, readOn: readingSessions.readOn })
    .from(readingSessions).where(eq(readingSessions.bookId, book.id)).orderBy(asc(readingSessions.readOn));
  const pagesRead = countUnionPages(sessions);
  let { status, startedOn, finishedOn } = book;
  const wasFull = book.totalPages !== null && book.pagesRead >= book.totalPages;
  const isFull = book.totalPages !== null && pagesRead >= book.totalPages;

  // Correcting or deleting the session that finished the book reopens it.
  // A book completed by hand without full sessions is left alone.
  if (status === "completed" && wasFull && !isFull) {
    status = "reading";
    finishedOn = null;
  }
  if (before && sessions.length > 0) {
    const [first, last] = [sessions[0]!.readOn, sessions.at(-1)!.readOn];
    if (finishedOn === before.last && isFull) finishedOn = last;
    if (startedOn === before.first) startedOn = first;
    if (startedOn && finishedOn && startedOn > finishedOn) startedOn = first <= finishedOn ? first : null;
  }

  if (newActivityOn) {
    if (status === "want_to_read" || status === "paused") status = "reading";
    const beforeFinish = !finishedOn || newActivityOn <= finishedOn;
    if (beforeFinish && (!startedOn || newActivityOn < startedOn)) startedOn = newActivityOn;
  }

  // Only the change that crosses 100% completes the book, so a status chosen by hand afterwards is kept.
  const completed = status !== "completed" && !wasFull && isFull;
  if (completed) {
    status = "completed";
    finishedOn = sessions.at(-1)!.readOn;
    if (!startedOn || startedOn > finishedOn) startedOn = sessions[0]!.readOn;
  }

  await tx.update(books).set({ pagesRead, status, startedOn, finishedOn }).where(eq(books.id, book.id));
  return { completed };
}

export async function createSession(userId: string, input: unknown, today: string): Promise<SessionSaved> {
  const values = parseSession(input, today);
  return db.transaction(async (tx) => {
    const book = await lockBook(userId, values.bookId, tx);
    checkPages(book, values.endPage);
    await tx.insert(readingSessions).values({ ...values, userId });
    return syncBook(tx, book, { newActivityOn: values.readOn });
  });
}

async function lockSession(userId: string, id: string, tx: DbOrTx): Promise<Session> {
  const [session] = await tx.select().from(readingSessions)
    .where(and(eq(readingSessions.id, id), eq(readingSessions.userId, userId))).for("update");
  if (!session) throw new NotFoundError("Không tìm thấy phiên đọc này.");
  return session;
}

export async function updateSession(userId: string, id: string, input: unknown, today: string): Promise<SessionSaved> {
  const values = parseSession(input, today);
  return db.transaction(async (tx) => {
    const previous = await lockSession(userId, id, tx);
    // Locked in id order, so that two opposite moves cannot block each other.
    const locked = new Map<string, Book>();
    for (const bookId of [...new Set([previous.bookId, values.bookId])].sort()) {
      locked.set(bookId, await lockBook(userId, bookId, tx));
    }
    const book = locked.get(values.bookId)!;
    checkPages(book, values.endPage);
    const before = await sessionSpan(tx, previous.bookId);
    await tx.update(readingSessions).set(values).where(eq(readingSessions.id, id));
    const moved = previous.bookId !== values.bookId;
    if (moved) await syncBook(tx, locked.get(previous.bookId)!, { before });
    return syncBook(tx, book, moved ? { newActivityOn: values.readOn } : { before });
  });
}

export async function deleteSession(userId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const session = await lockSession(userId, id, tx);
    const book = await lockBook(userId, session.bookId, tx);
    const before = await sessionSpan(tx, book.id);
    await tx.delete(readingSessions).where(eq(readingSessions.id, id));
    await syncBook(tx, book, { before });
  });
}
