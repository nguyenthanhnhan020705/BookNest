import { and, asc, count, desc, eq, gte, inArray, lte } from "drizzle-orm";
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

/** The days on which the book was read, in order. */
async function sessionDates(tx: DbOrTx, bookId: string): Promise<string[]> {
  const rows = await tx.select({ readOn: readingSessions.readOn })
    .from(readingSessions).where(eq(readingSessions.bookId, bookId)).orderBy(asc(readingSessions.readOn));
  return rows.map((row) => row.readOn);
}

/**
 * Recomputes the locked book from its sessions. `newActivityOn` is set when a session
 * was added to this book: it resumes a book that was waiting or paused. `before` has the
 * dates of the sessions before an edit or delete: book dates that came from them follow the change.
 */
async function syncBook(
  tx: DbOrTx, book: Book, { newActivityOn, before }: { newActivityOn?: string; before?: string[] },
): Promise<SessionSaved> {
  const sessions = await tx
    .select({ startPage: readingSessions.startPage, endPage: readingSessions.endPage, readOn: readingSessions.readOn })
    .from(readingSessions).where(eq(readingSessions.bookId, book.id)).orderBy(asc(readingSessions.readOn));
  const pagesRead = countUnionPages(sessions);
  let { status, startedOn, finishedOn } = book;
  const wasFull = book.totalPages !== null && book.pagesRead >= book.totalPages;
  const isFull = book.totalPages !== null && pagesRead >= book.totalPages;

  // Correcting or deleting the session that finished the book reopens it.
  // A book completed by hand is left alone: its date is not that of a session.
  if (status === "completed" && wasFull && !isFull && finishedOn && before?.includes(finishedOn)) {
    status = "reading";
    finishedOn = null;
  }
  if (before && sessions.length > 0) {
    const [first, last] = [sessions[0]!.readOn, sessions.at(-1)!.readOn];
    if (finishedOn === before.at(-1) && isFull) finishedOn = last;
    if (startedOn === before[0]) startedOn = first;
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

async function findSession(userId: string, id: string, tx: DbOrTx): Promise<Session> {
  const [session] = await tx.select().from(readingSessions)
    .where(and(eq(readingSessions.id, id), eq(readingSessions.userId, userId)));
  if (!session) throw new NotFoundError("Không tìm thấy phiên đọc này.");
  return session;
}

/**
 * Locks the book of the session, and `otherBookId` if given. The lock on its book also protects a session. Taking a
 * session first could deadlock with the deletion of the book, which locks the book and then its sessions.
 */
async function lockBooksOf(userId: string, id: string, tx: DbOrTx, otherBookId?: string) {
  const { bookId } = await findSession(userId, id, tx);
  const locked = new Map<string, Book>();
  // In id order, so that two opposite moves cannot block each other.
  for (const each of [...new Set([bookId, otherBookId ?? bookId])].sort()) locked.set(each, await lockBook(userId, each, tx));
  // It may have changed while this waited for the lock.
  const session = await findSession(userId, id, tx);
  if (session.bookId !== bookId) throw new UserError("Phiên đọc này vừa được sửa ở nơi khác. Vui lòng thử lại.");
  return { session, locked };
}

export async function updateSession(userId: string, id: string, input: unknown, today: string): Promise<SessionSaved> {
  const values = parseSession(input, today);
  return db.transaction(async (tx) => {
    const { session: previous, locked } = await lockBooksOf(userId, id, tx, values.bookId);
    const book = locked.get(values.bookId)!;
    checkPages(book, values.endPage);
    const before = await sessionDates(tx, previous.bookId);
    await tx.update(readingSessions).set(values).where(eq(readingSessions.id, id));
    const moved = previous.bookId !== values.bookId;
    if (moved) await syncBook(tx, locked.get(previous.bookId)!, { before });
    return syncBook(tx, book, moved ? { newActivityOn: values.readOn } : { before });
  });
}

export async function deleteSession(userId: string, id: string): Promise<void> {
  await db.transaction(async (tx) => {
    const { session, locked } = await lockBooksOf(userId, id, tx);
    const book = locked.get(session.bookId)!;
    const before = await sessionDates(tx, book.id);
    await tx.delete(readingSessions).where(eq(readingSessions.id, id));
    await syncBook(tx, book, { before });
  });
}
