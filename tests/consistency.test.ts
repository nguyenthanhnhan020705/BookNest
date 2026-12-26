import { describe, expect, it } from "vitest";
import { createBook, getBook, listBooks, updateBook } from "@/features/books/service";
import { createNote, getNote, listNotes } from "@/features/notes/service";
import { isSearchType } from "@/features/search/service";
import { createSession, deleteSession, listSessions, updateSession } from "@/features/sessions/service";
import { createUser } from "./helpers";

const TODAY = "2026-06-15";
const add = async (userId: string, input: object) => (await createBook(userId, { title: "Sách", ...input }, TODAY)).id;
const read = (userId: string, bookId: string, startPage: number, endPage: number, readOn = TODAY) =>
  createSession(userId, { bookId, readOn, startPage, endPage }, TODAY);
const only = async (userId: string) => (await listSessions(userId)).items[0]!.id;

describe("book status follows corrected sessions", () => {
  it("reopens a book when the finishing session is corrected", async () => {
    const userId = await createUser();
    const bookId = await add(userId, { totalPages: 100 });
    await read(userId, bookId, 1, 100);
    await updateSession(userId, await only(userId), { bookId, readOn: TODAY, startPage: 1, endPage: 20 }, TODAY);
    expect(await getBook(userId, bookId)).toMatchObject({ status: "reading", finishedOn: null, pagesRead: 20 });
  });

  it("moves derived dates when the session date is corrected", async () => {
    const userId = await createUser();
    const bookId = await add(userId, { totalPages: 100 });
    await read(userId, bookId, 1, 100);
    await updateSession(userId, await only(userId), { bookId, readOn: "2025-12-30", startPage: 1, endPage: 100 }, TODAY);
    expect(await getBook(userId, bookId)).toMatchObject({ status: "completed", startedOn: "2025-12-30", finishedOn: "2025-12-30" });
    await updateSession(userId, await only(userId), { bookId, readOn: "2026-02-01", startPage: 1, endPage: 100 }, TODAY);
    expect(await getBook(userId, bookId)).toMatchObject({ startedOn: "2026-02-01", finishedOn: "2026-02-01" });
  });

  it("keeps a book completed by hand when a partial session is deleted", async () => {
    const userId = await createUser();
    const bookId = await add(userId, { totalPages: 100, status: "completed", finishedOn: "2024-02-01" });
    await read(userId, bookId, 1, 10);
    await deleteSession(userId, await only(userId));
    expect(await getBook(userId, bookId)).toMatchObject({ status: "completed", finishedOn: "2024-02-01" });
  });

  it("keeps a book completed by hand when a complete rereading is corrected or deleted", async () => {
    const userId = await createUser();
    const bookId = await add(userId, { totalPages: 100, status: "completed", finishedOn: "2024-02-01" });
    const byHand = { status: "completed", finishedOn: "2024-02-01" };
    await read(userId, bookId, 1, 100);
    await updateSession(userId, await only(userId), { bookId, readOn: TODAY, startPage: 1, endPage: 20 }, TODAY);
    expect(await getBook(userId, bookId)).toMatchObject({ ...byHand, pagesRead: 20 });
    await updateSession(userId, await only(userId), { bookId, readOn: TODAY, startPage: 1, endPage: 100 }, TODAY);
    await deleteSession(userId, await only(userId));
    expect(await getBook(userId, bookId)).toMatchObject({ ...byHand, pagesRead: 0 });
  });

  it("completes the book when the page count is added after reading everything", async () => {
    const userId = await createUser();
    const bookId = await add(userId, {});
    await read(userId, bookId, 1, 100, "2026-06-10");
    await updateBook(userId, bookId, { title: "Sách", status: "reading", startedOn: "2026-06-10", totalPages: 100 }, TODAY);
    expect(await getBook(userId, bookId)).toMatchObject({ status: "completed", finishedOn: "2026-06-10" });
  });
});

it("sorts books without a page count last by progress", async () => {
  const userId = await createUser();
  await add(userId, { title: "A không rõ" });
  await read(userId, await add(userId, { title: "B chín mươi", totalPages: 100 }), 1, 90);
  await add(userId, { title: "C không", totalPages: 100 });
  const titles = (await listBooks(userId, { sort: "progress" })).items.map((book) => book.title);
  expect(titles).toEqual(["B chín mươi", "C không", "A không rõ"]);
});

it("handles ids in capitals, inherited names in filters and NUL characters", async () => {
  const userId = await createUser();
  const { id } = await createNote(userId, { title: "T", content: "x\0y", type: "idea", sourceType: "other", tags: ["thẻ"], topicIds: [] } as never);
  const note = await getNote(userId, id.toUpperCase());
  expect(note.content).toBe("xy");
  expect(note.tags.map((tag) => tag.name)).toEqual(["thẻ"]);
  expect((await listNotes(userId, { type: "constructor" })).items).toEqual([]);
  expect(isSearchType("constructor")).toBe(false);
});
