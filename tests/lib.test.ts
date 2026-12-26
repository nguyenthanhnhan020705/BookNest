import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { books, topics } from "@/db/schema";
import { ensureTags, listTags } from "@/features/taxonomy/service";
import { addDays, endOfMonth, isValidDate, startOfWeek, todayIn } from "@/lib/dates";
import { bookProgress, countUnionPages, newPagesByDate } from "@/lib/intervals";
import { assertOwned } from "@/lib/owned";
import { buildSearchText, cutText, excerpt, matchesSearch } from "@/lib/text";
import { optionalInt, optionalUrl, requiredInt } from "@/lib/validation";
import { createUser } from "./helpers";

describe("intervals", () => {
  it("counts overlapping pages once", () => {
    expect(countUnionPages([{ startPage: 5, endPage: 15 }, { startPage: 1, endPage: 10 }])).toBe(15);
    expect(countUnionPages([{ startPage: 1, endPage: 10 }, { startPage: 2, endPage: 3 }])).toBe(10);
    expect(countUnionPages([{ startPage: 1, endPage: 1 }, { startPage: 5, endPage: 6 }])).toBe(3);
    expect(countUnionPages([])).toBe(0);
  });

  it("credits a page to the day it was first read, per book", () => {
    const days = newPagesByDate([
      { bookId: "a", readOn: "2026-01-02", startPage: 1, endPage: 15 },
      { bookId: "a", readOn: "2026-01-01", startPage: 1, endPage: 10 },
      { bookId: "b", readOn: "2026-01-02", startPage: 1, endPage: 10 },
    ]);
    expect(Object.fromEntries(days)).toEqual({ "2026-01-01": 10, "2026-01-02": 15 });
  });

  it("keeps progress within 0-100 and unknown without a page count", () => {
    expect(bookProgress({ status: "reading", pagesRead: 0, totalPages: 200 })).toBe(0);
    expect(bookProgress({ status: "reading", pagesRead: 199, totalPages: 200 })).toBe(99);
    expect(bookProgress({ status: "reading", pagesRead: 200, totalPages: 200 })).toBe(100);
    expect(bookProgress({ status: "reading", pagesRead: 20, totalPages: null })).toBeNull();
  });
});

describe("dates", () => {
  it("uses the user's calendar day", () => {
    const instant = new Date("2026-01-01T17:30:00Z");
    expect(todayIn("Asia/Ho_Chi_Minh", instant)).toBe("2026-01-02");
    expect(todayIn("UTC", instant)).toBe("2026-01-01");
  });

  it("starts weeks on Monday and handles month ends", () => {
    expect(startOfWeek("2026-01-04")).toBe("2025-12-29");
    expect(startOfWeek("2026-01-05")).toBe("2026-01-05");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("0000-01-01")).toBe(false);
  });
});

describe("validation", () => {
  it("treats blank numbers as missing, not zero", () => {
    expect(optionalInt(1, 10, "x").parse("")).toBeNull();
    expect(optionalInt(1, 10, "x").parse("7")).toBe(7);
    expect(requiredInt(0, 10, "x").safeParse("").success).toBe(false);
    expect(requiredInt(0, 10, "x").parse("0")).toBe(0);
    expect(requiredInt(0, 10, "x").safeParse("1.5").success).toBe(false);
  });

  it("accepts only http links", () => {
    expect(optionalUrl.parse("https://example.com/a")).toBe("https://example.com/a");
    expect(optionalUrl.safeParse("javascript:alert(1)").success).toBe(false);
  });
});

describe("search", () => {
  it("ignores diacritics and treats wildcards literally", async () => {
    const userId = await createUser();
    const titles = ["Đắc nhân tâm", "Tăng 100% năng suất", "1000 ngày", "snake_case", "snakeXcase"];
    await db.insert(books).values(titles.map((title) => ({ userId, title, searchText: buildSearchText(title) })));
    const find = async (q: string) =>
      (await db.select().from(books).where(and(eq(books.userId, userId), matchesSearch(books.searchText, q)))).map((b) => b.title);
    expect(await find("dac nhan")).toEqual(["Đắc nhân tâm"]);
    expect(await find("TÂM đắc")).toEqual(["Đắc nhân tâm"]);
    expect(await find("100%")).toEqual(["Tăng 100% năng suất"]);
    expect(await find("snake_case")).toEqual(["snake_case"]);
    expect(await find("a\\")).toEqual([]);
    expect(await find("dac\0")).toEqual(["Đắc nhân tâm"]);
  });
});

describe("taxonomy", () => {
  it("reuses a tag that differs only in case or spacing", async () => {
    const userId = await createUser();
    const [a] = await ensureTags(userId, [" Tâm  Lý "]);
    expect(await ensureTags(userId, ["tâm lý", "TÂM LÝ"])).toEqual([a]);
    expect((await listTags(userId)).map((t) => t.name)).toEqual(["Tâm Lý"]);
  });

  it("rejects ids of another account", async () => {
    const [owner, other] = [await createUser(), await createUser()];
    const [topic] = await db.insert(topics).values({ userId: owner, name: "A", normalizedName: "a" }).returning();
    await expect(assertOwned(other, topics, [topic!.id])).rejects.toThrow("không tồn tại");
    await expect(assertOwned(owner, topics, [topic!.id, topic!.id, null])).resolves.toBeUndefined();
    expect(await db.select().from(topics).where(eq(topics.userId, other))).toEqual([]);
  });
});

it("never cuts an emoji in half", () => {
  expect(cutText("ab😀", 3)).toBe("ab");
  expect(cutText("ab😀", 4)).toBe("ab😀");
  expect(excerpt("a😀b", 2)).toBe("a…");
});
