import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { books, readingSessions } from "@/db/schema";
import type { GoalInput } from "@/features/goals/schema";
import {
  createGoal, deleteGoal, listGoalsWithHistory, listGoalsWithProgress, setGoalStatus, updateGoal,
} from "@/features/goals/service";
import { createUser } from "./helpers";

const TODAY = "2026-03-11"; // Wednesday

async function addBook(userId: string, values: Partial<typeof books.$inferInsert> = {}) {
  const [row] = await db.insert(books).values({ userId, title: "Sách", ...values }).returning();
  return row!.id;
}

async function read(userId: string, bookId: string, readOn: string, startPage: number, endPage: number, minutes?: number) {
  await db.insert(readingSessions).values({ userId, bookId, readOn, startPage, endPage, minutes });
}

const goal = (type: GoalInput["type"], target = 10, startsOn = "2026-01-01", endsOn = ""): GoalInput =>
  ({ type, target, startsOn, endsOn });

async function only(userId: string, today = TODAY) {
  const [first] = await listGoalsWithProgress(userId, today);
  return first!;
}

describe("goal progress", () => {
  it("counts only completed books finished in the year", async () => {
    const userId = await createUser();
    await addBook(userId, { status: "completed", finishedOn: "2025-12-31" });
    await addBook(userId, { status: "completed", finishedOn: "2026-01-01" });
    await addBook(userId, { status: "completed", finishedOn: "2026-12-31" });
    await addBook(userId, { status: "completed" });
    await addBook(userId, { status: "reading", finishedOn: "2026-02-01" });
    await createGoal(userId, goal("books_per_year", 4));
    expect(await only(userId)).toMatchObject({
      current: 2, percent: 50, achieved: false, periodStart: "2026-01-01", periodEnd: "2026-12-31",
    });
  });

  it("respects month boundaries for books and pages", async () => {
    const userId = await createUser();
    const bookId = await addBook(userId, { status: "completed", finishedOn: "2026-03-01" });
    await addBook(userId, { status: "completed", finishedOn: "2026-02-28" });
    await read(userId, bookId, "2026-02-28", 1, 10);
    await read(userId, bookId, "2026-03-01", 5, 30); // 20 new pages
    await read(userId, bookId, "2026-03-31", 31, 35);
    await createGoal(userId, goal("books_per_month", 1));
    await createGoal(userId, goal("pages_per_month", 100));
    const byType = Object.fromEntries((await listGoalsWithProgress(userId, TODAY)).map((g) => [g.type, g]));
    expect(byType.books_per_month).toMatchObject({ current: 1, achieved: true, percent: 100 });
    expect(byType.pages_per_month).toMatchObject({ current: 25, periodStart: "2026-03-01", periodEnd: "2026-03-31" });
  });

  it("does not count reread pages again and caps percent at 100", async () => {
    const userId = await createUser();
    const bookId = await addBook(userId);
    await read(userId, bookId, "2026-03-10", 1, 20);
    await read(userId, bookId, TODAY, 1, 50);
    await createGoal(userId, goal("pages_per_day", 20));
    expect(await only(userId)).toMatchObject({ current: 30, percent: 100, achieved: true });
    expect(await only(userId, "2026-03-12")).toMatchObject({ current: 0, achieved: false });
  });

  it("sums the minutes of the day and tolerates sessions without minutes", async () => {
    const userId = await createUser();
    const bookId = await addBook(userId);
    await read(userId, bookId, TODAY, 1, 5, 12);
    await read(userId, bookId, TODAY, 6, 9);
    await read(userId, bookId, TODAY, 1, 5, 10);
    await createGoal(userId, goal("minutes_per_day", 30));
    expect(await only(userId)).toMatchObject({ current: 22, percent: 73 });
  });

  it("counts distinct reading days from Monday to Sunday", async () => {
    const userId = await createUser();
    const bookId = await addBook(userId);
    for (const day of ["2026-03-08", "2026-03-09", "2026-03-09", "2026-03-15", "2026-03-16"]) await read(userId, bookId, day, 1, 5);
    await createGoal(userId, goal("days_per_week", 2));
    expect(await only(userId)).toMatchObject({
      current: 2, achieved: true, periodStart: "2026-03-09", periodEnd: "2026-03-15",
    });
  });

  it("clamps the period to the goal and keeps the last period after it ends", async () => {
    const userId = await createUser();
    await addBook(userId, { status: "completed", finishedOn: "2026-02-01" });
    await addBook(userId, { status: "completed", finishedOn: "2026-02-20" });
    await addBook(userId, { status: "completed", finishedOn: "2026-03-05" });
    await createGoal(userId, goal("books_per_year", 1, "2026-02-10", "2026-02-28"));
    expect(await only(userId)).toMatchObject({ current: 1, periodStart: "2026-02-10", periodEnd: "2026-02-28" });
  });

  it("lists earlier periods, newest first, within the goal's dates", async () => {
    const userId = await createUser();
    const bookId = await addBook(userId);
    await read(userId, bookId, "2026-03-10", 1, 20);
    await createGoal(userId, goal("pages_per_day", 20, "2026-03-09"));
    const [result] = await listGoalsWithHistory(userId, TODAY);
    expect(result!.history).toEqual([
      { start: "2026-03-10", end: "2026-03-10", current: 20, achieved: true },
      { start: "2026-03-09", end: "2026-03-09", current: 0, achieved: false },
    ]);
  });
});

describe("goal rules", () => {
  it("rejects invalid input", async () => {
    const userId = await createUser();
    await expect(createGoal(userId, goal("days_per_week", 8))).rejects.toThrow();
    await expect(createGoal(userId, goal("pages_per_day", 0))).rejects.toThrow();
    await expect(createGoal(userId, goal("pages_per_day", 5, "2026-02-02", "2026-02-01"))).rejects.toThrow();
  });

  it("blocks overlapping active goals of one type, also when resuming or editing", async () => {
    const userId = await createUser();
    const first = await createGoal(userId, goal("pages_per_day", 10, "2026-01-01", "2026-03-31"));
    await expect(createGoal(userId, goal("pages_per_day", 20, "2026-03-31"))).rejects.toThrow("cùng loại");
    await createGoal(userId, goal("minutes_per_day", 20));
    const next = await createGoal(userId, goal("pages_per_day", 20, "2026-04-01"));
    await expect(updateGoal(userId, next, goal("pages_per_day", 20, "2026-03-01"))).rejects.toThrow("cùng loại");
    await updateGoal(userId, first, goal("pages_per_day", 15, "2026-01-01", "2026-03-31"));

    await setGoalStatus(userId, first, "paused", TODAY);
    await updateGoal(userId, next, goal("pages_per_day", 20, "2026-03-01"));
    await expect(setGoalStatus(userId, first, "active", TODAY)).rejects.toThrow("cùng loại");
    await setGoalStatus(userId, next, "paused", TODAY);
    await setGoalStatus(userId, first, "active", TODAY);
  });

  it("fixes the end date when ended and cannot be reopened", async () => {
    const userId = await createUser();
    const id = await createGoal(userId, goal("pages_per_day"));
    await setGoalStatus(userId, id, "ended", TODAY);
    expect(await only(userId, "2026-05-01")).toMatchObject({ status: "ended", endsOn: TODAY, periodEnd: TODAY });
    await expect(setGoalStatus(userId, id, "active", TODAY)).rejects.toThrow("đã kết thúc");
    await expect(updateGoal(userId, id, goal("pages_per_day"))).rejects.toThrow("đã kết thúc");
  });

  it("isolates accounts", async () => {
    const [owner, other] = [await createUser(), await createUser()];
    const id = await createGoal(owner, goal("books_per_year"));
    await addBook(other, { status: "completed", finishedOn: TODAY });
    expect(await listGoalsWithProgress(other, TODAY)).toEqual([]);
    await expect(updateGoal(other, id, goal("books_per_year", 1))).rejects.toThrow("Không tìm thấy");
    await expect(setGoalStatus(other, id, "paused", TODAY)).rejects.toThrow("Không tìm thấy");
    await expect(deleteGoal(other, id)).rejects.toThrow("Không tìm thấy");
    expect(await only(owner)).toMatchObject({ current: 0, target: 10, status: "active" });
    await deleteGoal(owner, id);
    expect(await listGoalsWithProgress(owner, TODAY)).toEqual([]);
  });
});
