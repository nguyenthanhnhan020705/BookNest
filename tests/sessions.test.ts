import { describe, expect, it } from "vitest";
import { createBook, getBook, setBookStatus } from "@/features/books/service";
import { createSession, deleteSession, getLastPages, listSessions, updateSession } from "@/features/sessions/service";
import { NotFoundError } from "@/lib/errors";
import { bookProgress } from "@/lib/intervals";
import { createUser } from "./helpers";

const TODAY = "2026-06-15";
const book = async (userId: string, input: object = {}) =>
  (await createBook(userId, { title: "Sách", totalPages: 100, ...input }, TODAY)).id;
const read = (userId: string, bookId: string, startPage: number, endPage: number, readOn = TODAY) =>
  createSession(userId, { bookId, readOn, startPage, endPage }, TODAY);
const newest = async (userId: string) => (await listSessions(userId)).items[0]!;

describe("reading sessions", () => {
  it("counts overlapping pages once and recomputes on edit and delete", async () => {
    const userId = await createUser();
    const id = await book(userId);
    await read(userId, id, 1, 20, "2026-06-01");
    await read(userId, id, 11, 30, "2026-06-02");
    expect((await getBook(userId, id)).pagesRead).toBe(30);
    const last = await newest(userId);
    await updateSession(userId, last.id, { bookId: id, readOn: "2026-06-02", startPage: 41, endPage: 50 }, TODAY);
    expect((await getBook(userId, id)).pagesRead).toBe(30);
    await deleteSession(userId, last.id);
    expect((await getBook(userId, id)).pagesRead).toBe(20);
  });

  it("goes from 0% to 100% and completes the book", async () => {
    const userId = await createUser();
    const id = await book(userId);
    expect(bookProgress(await getBook(userId, id))).toBe(0);
    expect(await read(userId, id, 1, 50, "2026-06-01")).toEqual({ completed: false });
    expect(await getBook(userId, id)).toMatchObject({ status: "reading", startedOn: "2026-06-01" });
    expect(await read(userId, id, 40, 100, "2026-06-03")).toEqual({ completed: true });
    const done = await getBook(userId, id);
    expect(done).toMatchObject({ status: "completed", pagesRead: 100, finishedOn: "2026-06-03" });
    expect(bookProgress(done)).toBe(100);
    await deleteSession(userId, (await newest(userId)).id);
    expect(await getBook(userId, id)).toMatchObject({ status: "reading", pagesRead: 50, finishedOn: null });
  });

  it("keeps a status chosen by hand after 100%", async () => {
    const userId = await createUser();
    const id = await book(userId);
    await read(userId, id, 1, 100);
    await setBookStatus(userId, id, "reading", TODAY);
    await read(userId, id, 1, 10);
    expect((await getBook(userId, id)).status).toBe("reading");
  });

  it("accepts rereading a completed book that has no start date", async () => {
    const userId = await createUser();
    const id = await book(userId, { status: "completed", finishedOn: "2026-01-01" });
    await read(userId, id, 1, 10);
    expect(await getBook(userId, id)).toMatchObject({ status: "completed", startedOn: null, finishedOn: "2026-01-01" });
  });

  it("completes a book whose start date is later than its sessions", async () => {
    const userId = await createUser();
    const id = await book(userId, { status: "reading", startedOn: "2026-06-10" });
    await read(userId, id, 1, 100, "2026-06-05");
    expect(await getBook(userId, id)).toMatchObject({ startedOn: "2026-06-05", finishedOn: "2026-06-05" });
  });

  it("rejects invalid ranges and dates", async () => {
    const userId = await createUser();
    const id = await book(userId);
    await expect(read(userId, id, 90, 101)).rejects.toThrow("100 trang");
    await expect(read(userId, id, 10, 9)).rejects.toThrow();
    await expect(read(userId, id, 0, 9)).rejects.toThrow();
    await expect(read(userId, id, 1, 9, "2026-06-16")).rejects.toThrow("tương lai");
    await expect(read(userId, id, 1, 9, "2026-02-30")).rejects.toThrow();
    expect((await listSessions(userId)).total).toBe(0);
  });

  it("records sessions without a page count, leaving progress unknown", async () => {
    const userId = await createUser();
    const id = await book(userId, { totalPages: null });
    await read(userId, id, 1, 500);
    const saved = await getBook(userId, id);
    expect(saved).toMatchObject({ status: "reading", pagesRead: 500 });
    expect(bookProgress(saved)).toBeNull();
  });

  it("recomputes both books when a session moves", async () => {
    const userId = await createUser();
    const [a, b] = [await book(userId), await book(userId, { status: "paused" })];
    await read(userId, a, 1, 30);
    const session = await newest(userId);
    await updateSession(userId, session.id, { bookId: b, readOn: TODAY, startPage: 1, endPage: 30 }, TODAY);
    expect((await getBook(userId, a)).pagesRead).toBe(0);
    expect(await getBook(userId, b)).toMatchObject({ pagesRead: 30, status: "reading" });
  });

  it("lists by book and date, and knows the last page", async () => {
    const userId = await createUser();
    const [a, b] = [await book(userId), await book(userId)];
    await read(userId, a, 1, 30, "2026-05-31");
    await read(userId, a, 1, 12, "2026-06-01");
    await read(userId, b, 1, 5, "2026-06-02");
    expect((await listSessions(userId, { bookId: a })).total).toBe(2);
    expect((await listSessions(userId, { from: "2026-06-01", to: "2026-06-01" })).items.map((s) => s.endPage)).toEqual([12]);
    expect(await getLastPages(userId, [a, b])).toEqual(new Map([[a, 12], [b, 5]]));
  });

  it("shows the last page when the asked page no longer exists", async () => {
    const userId = await createUser();
    const id = await book(userId);
    for (let page = 1; page <= 25; page++) await read(userId, id, page, page);
    const second = await listSessions(userId, { page: 2 });
    expect(second).toMatchObject({ page: 2, pageCount: 2 });
    await deleteSession(userId, second.items[0]!.id);
    const left = await listSessions(userId, { page: 2 });
    expect(left).toMatchObject({ page: 1, pageCount: 1, total: 24 });
    expect(left.items).toHaveLength(24);
    expect(await listSessions(userId, { page: 5, from: "2027-01-01" })).toMatchObject({ page: 1, total: 0, items: [] });
  });

  it("isolates accounts", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const [mine, theirs] = [await book(a), await book(b)];
    await read(a, mine, 1, 10);
    const session = await newest(a);
    const input = { bookId: theirs, readOn: TODAY, startPage: 1, endPage: 2 };
    await expect(read(b, mine, 1, 10)).rejects.toThrow(NotFoundError);
    await expect(updateSession(b, session.id, input, TODAY)).rejects.toThrow(NotFoundError);
    await expect(updateSession(a, session.id, input, TODAY)).rejects.toThrow(NotFoundError);
    await expect(deleteSession(b, session.id)).rejects.toThrow(NotFoundError);
    expect((await listSessions(b)).total).toBe(0);
    expect((await getBook(a, mine)).pagesRead).toBe(10);
  });
});
