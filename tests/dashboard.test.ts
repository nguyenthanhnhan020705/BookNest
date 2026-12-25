import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { books, highlights, knowledgeNotes, readingGoals, readingJournals, readingSessions } from "@/db/schema";
import { genreDistribution, getDashboard, lastDays, lastMonths } from "@/features/dashboard/service";
import { countUnionPages } from "@/lib/intervals";
import { seedUser } from "../scripts/seed";
import { createUser } from "./helpers";

const TODAY = "2026-03-10";
const value = (points: { key: string; value: number }[], key: string) => points.find((p) => p.key === key)?.value;

describe("dashboard", () => {
  it("is empty for a new account, even when others have data", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    await db.insert(books).values({ userId: other, title: "Của người khác" });
    // Entries of the former reading journal are kept but no longer shown.
    await db.insert(readingJournals).values({ userId, title: "J", content: "x", entryDate: TODAY });
    const data = await getDashboard(userId, TODAY);
    expect(data.isEmpty).toBe(true);
    expect(data.reading).toEqual({ books: 0, completed: 0, reading: 0, wantToRead: 0, pages: 0, days: 0 });
    expect(data.genres).toEqual([]);
  });

  it("computes every metric from the account's own records", async () => {
    const [userId, other] = [await createUser(), await createUser()];
    const [a] = await db.insert(books).values([
      { userId, title: "A", status: "reading", totalPages: 100, pagesRead: 25, genre: "Văn học" },
      { userId, title: "B", status: "completed", finishedOn: "2026-02-28", genre: "văn  học" },
      { userId, title: "C", status: "completed" },
      { userId, title: "D", status: "want_to_read" },
      { userId, title: "E", status: "paused" },
    ]).returning();
    const [theirs] = await db.insert(books).values({ userId: other, title: "X", status: "reading", pagesRead: 50 }).returning();
    await db.insert(readingSessions).values([
      { userId, bookId: a!.id, readOn: "2026-02-28", startPage: 1, endPage: 10 },
      { userId, bookId: a!.id, readOn: "2026-03-10", startPage: 5, endPage: 20 },
      { userId, bookId: a!.id, readOn: "2026-03-10", startPage: 21, endPage: 25 },
      { userId: other, bookId: theirs!.id, readOn: "2026-03-10", startPage: 1, endPage: 50 },
    ]);
    await db.insert(knowledgeNotes).values([
      { userId, title: "1", content: "x", isFavorite: true, isPinned: true },
      { userId, title: "2", content: "x", isPinned: true },
      { userId, title: "3", content: "x" },
      { userId: other, title: "4", content: "x", isFavorite: true },
    ]);
    await db.insert(highlights).values({ userId, quote: "q", savedOn: TODAY });
    await db.insert(readingGoals).values([
      { userId, type: "pages_per_day", target: 30, startsOn: "2026-01-01" },
      { userId, type: "books_per_year", target: 3, startsOn: "2026-01-01", status: "paused" },
    ]);

    const data = await getDashboard(userId, TODAY);
    expect(data.isEmpty).toBe(false);
    expect(data.reading).toEqual({ books: 5, completed: 2, reading: 1, wantToRead: 1, pages: 25, days: 2 });
    expect(data.knowledge).toEqual({ notes: 3, highlights: 1, marked: 2 });
    expect(value(data.pagesByDay, "2026-02-28")).toBe(10);
    expect(value(data.pagesByDay, "2026-03-10")).toBe(15);
    expect(value(data.pagesByMonth, "2026-03")).toBe(15);
    expect(value(data.finishedByMonth, "2026-02")).toBe(1);
    expect(data.completedWithoutDate).toBe(1);
    expect(data.genres).toEqual([{ key: "Văn học", value: 2 }, { key: "Chưa phân loại", value: 3 }]);
    expect(data.currentBooks.map((b) => b.title)).toEqual(["A"]);
    expect(data.recentNotes).toHaveLength(3);
    expect(data.goals.map((g) => [g.type, g.current])).toEqual([["pages_per_day", 15]]);
  });

  it("shows an active goal through its last day, and not after", async () => {
    const userId = await createUser();
    await db.insert(readingGoals).values([
      { userId, type: "pages_per_day", target: 30, startsOn: "2026-01-01", endsOn: "2026-03-09" },
      { userId, type: "minutes_per_day", target: 20, startsOn: "2026-01-01", endsOn: TODAY },
      { userId, type: "days_per_week", target: 3, startsOn: "2026-01-01" },
    ]);
    const { goals } = await getDashboard(userId, TODAY);
    expect(goals.map((g) => g.type).sort()).toEqual(["days_per_week", "minutes_per_day"]);
  });

  it("builds calendar ranges across a year end", () => {
    expect(lastMonths("2026-03-31")).toEqual([
      "2025-04", "2025-05", "2025-06", "2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02", "2026-03",
    ]);
    const days = lastDays("2026-01-05");
    expect([days.length, days[0], days.at(-1)]).toEqual([30, "2025-12-07", "2026-01-05"]);
  });

  it("names a genre the same way in any order", () => {
    const expected = [{ key: "Văn học", value: 2 }];
    expect(genreDistribution(["Văn học", "văn  học"])).toEqual(expected);
    expect(genreDistribution(["văn  học", "Văn học"])).toEqual(expected);
  });

  it("folds small genres so the chart still counts every book", () => {
    const genres = ["a", "a", "b", "c", "d", "e", "f", "g", "h", null, " "];
    const result = genreDistribution(genres);
    expect(result.map((g) => g.key)).toEqual(["a", "b", "c", "d", "e", "f", "Thể loại khác", "Chưa phân loại"]);
    expect(result.reduce((sum, g) => sum + g.value, 0)).toBe(genres.length);
  });
});

describe("development seed", () => {
  it("writes consistent data once", async () => {
    const userId = await createUser();
    await seedUser(userId, TODAY);
    const data = await getDashboard(userId, TODAY);
    expect(data.reading.pages).toBeGreaterThan(0);
    for (const book of await db.select().from(books).where(eq(books.userId, userId))) {
      const sessions = await db.select().from(readingSessions).where(eq(readingSessions.bookId, book.id));
      expect(book.pagesRead).toBe(countUnionPages(sessions));
      expect(book.searchText).not.toBe("");
    }
    await expect(seedUser(userId, TODAY)).rejects.toThrow("already has books");
  });
});
