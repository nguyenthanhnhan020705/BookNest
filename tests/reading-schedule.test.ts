import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { books, readingSchedules, readingSessions } from "@/db/schema";
import { reminderFor, reminderText, withoutHidden, type Schedule } from "@/features/goals/schedule-reminder";
import type { ScheduleInput } from "@/features/goals/schedule-schema";
import { getReminderData, getSchedule, saveSchedule } from "@/features/goals/schedule-service";
import { timeIn, weekdayOf } from "@/lib/dates";
import { createUser } from "./helpers";

const TODAY = "2026-03-11"; // Wednesday
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

function remind({ today = TODAY, now = "21:00", readDates = [], ...schedule }: Partial<Schedule> & {
  today?: string; now?: string; readDates?: string[];
} = {}) {
  return reminderFor({
    schedule: { readAt: "20:00", weekdays: EVERY_DAY, enabled: true, startsOn: "2026-01-01", ...schedule }, today, now, readDates,
  });
}

describe("dates", () => {
  it("gives the wall clock time of the zone", () => {
    const now = new Date("2026-03-10T17:05:59Z");
    expect(timeIn("Asia/Ho_Chi_Minh", now)).toBe("00:05");
    expect(timeIn("UTC", now)).toBe("17:05");
  });

  it("numbers weekdays from Monday to Sunday", () => {
    expect(["2026-03-09", TODAY, "2026-03-15"].map(weekdayOf)).toEqual([1, 3, 7]);
  });
});

describe("reminderFor", () => {
  it("is due from the chosen minute on", () => {
    const readDates = ["2026-03-10"];
    expect(remind({ now: "19:59", readDates })).toBeNull();
    expect(remind({ now: "20:00", readDates })).toEqual({ due: true, missedOn: null, todayAt: "20:00" });
    expect(remind({ now: "23:59", readDates })).toMatchObject({ due: true });
  });

  it("says nothing after reading today, also when earlier days were missed", () => {
    expect(remind({ readDates: [TODAY] })).toBeNull();
  });

  it("does not reuse yesterday's reading on a new day", () => {
    expect(remind({ today: "2026-03-12", readDates: [TODAY] })).toMatchObject({ due: true, missedOn: null });
  });

  it("reports yesterday as missed, before and after today's time", () => {
    expect(remind({ now: "08:00", readDates: ["2026-03-09"] })).toEqual({ due: false, missedOn: "2026-03-10", todayAt: "20:00" });
    expect(remind({ readDates: ["2026-03-09"] })).toEqual({ due: true, missedOn: "2026-03-10", todayAt: "20:00" });
  });

  it("looks back to the latest planned day", () => {
    expect(remind({ weekdays: [1] })).toEqual({ due: false, missedOn: "2026-03-09", todayAt: null });
    // The same weekday, one week ago.
    expect(remind({ weekdays: [3], now: "08:00" })).toEqual({ due: false, missedOn: "2026-03-04", todayAt: "20:00" });
    // Read on the planned day, or made up for it on a day that was not planned.
    expect(remind({ weekdays: [1], readDates: ["2026-03-09"] })).toBeNull();
    expect(remind({ weekdays: [1], readDates: ["2026-03-10"] })).toBeNull();
    expect(remind({ weekdays: [1], readDates: ["2026-03-08"] })).toMatchObject({ missedOn: "2026-03-09" });
  });

  it("never reports days before the schedule started", () => {
    expect(remind({ startsOn: TODAY, now: "08:00" })).toBeNull();
    expect(remind({ startsOn: TODAY })).toEqual({ due: true, missedOn: null, todayAt: "20:00" });
    expect(remind({ startsOn: "2026-03-10", now: "08:00" })).toMatchObject({ missedOn: "2026-03-10" });
  });

  it("is silent when switched off", () => {
    expect(remind({ enabled: false })).toBeNull();
  });

  it("crosses week, month and year boundaries", () => {
    expect(remind({ today: "2026-03-09", now: "08:00", weekdays: [7] })).toMatchObject({ missedOn: "2026-03-08" });
    expect(remind({ today: "2026-03-01", now: "08:00" })).toMatchObject({ missedOn: "2026-02-28" });
    expect(remind({ today: "2026-01-01", now: "08:00", startsOn: "2025-12-01" })).toMatchObject({ missedOn: "2025-12-31" });
  });
});

describe("reminder text and hiding", () => {
  it("names the missed day and today's time", () => {
    const missed = reminderText({ due: false, missedOn: "2026-03-10", todayAt: "20:00" }, TODAY);
    expect(missed.title).toBe("Hôm qua bạn lỡ buổi đọc");
    expect(missed.body).toContain("Giờ hẹn hôm nay là 20:00.");
    const older = reminderText({ due: false, missedOn: "2026-03-09", todayAt: null }, TODAY);
    expect(older.title).toBe("Ngày 09/03/2026 bạn lỡ buổi đọc");
    expect(older.body).not.toContain("Giờ hẹn");
  });

  it("joins both kinds into one message", () => {
    const { title, body } = reminderText({ due: true, missedOn: "2026-03-10", todayAt: "20:00" }, TODAY);
    expect(title).toBe("Đến giờ đọc sách rồi");
    expect(body).toContain("20:00");
    expect(body).toContain("Hôm qua");
  });

  it("keeps the other kind when one is hidden", () => {
    const both = { due: true, missedOn: "2026-03-10", todayAt: "20:00" };
    expect(withoutHidden(both, { due: false, missed: true })).toEqual({ ...both, missedOn: null });
    expect(withoutHidden(both, { due: true, missed: false })).toEqual({ ...both, due: false });
    expect(withoutHidden(both, { due: true, missed: true })).toBeNull();
    expect(withoutHidden(null, { due: false, missed: false })).toBeNull();
  });
});

const input = (values: Partial<ScheduleInput> = {}): ScheduleInput => ({ readAt: "20:00", weekdays: [1, 3], enabled: true, ...values });

describe("schedule service", () => {
  it("saves one schedule per account, with sorted distinct days", async () => {
    const userId = await createUser();
    expect(await getSchedule(userId)).toBeNull();
    await saveSchedule(userId, input({ weekdays: [7, 1, 7] }), TODAY);
    expect(await getSchedule(userId)).toEqual({ readAt: "20:00", weekdays: [1, 7], enabled: true, startsOn: TODAY });
    await saveSchedule(userId, input({ readAt: "06:15" }), TODAY);
    expect(await db.select().from(readingSchedules).where(eq(readingSchedules.userId, userId))).toHaveLength(1);
    expect(await getSchedule(userId)).toMatchObject({ readAt: "06:15", weekdays: [1, 3] });
  });

  it("starts again only when the plan changes or is switched back on", async () => {
    const userId = await createUser();
    const save = async (values: Partial<ScheduleInput>, today: string) => {
      await saveSchedule(userId, input(values), today);
      return (await getSchedule(userId))!.startsOn;
    };
    expect(await save({}, "2026-03-01")).toBe("2026-03-01");
    expect(await save({ weekdays: [3, 1] }, "2026-03-02")).toBe("2026-03-01");
    expect(await save({ enabled: false }, "2026-03-03")).toBe("2026-03-01");
    expect(await save({}, "2026-03-04")).toBe("2026-03-04");
    expect(await save({ readAt: "21:00" }, "2026-03-05")).toBe("2026-03-05");
    expect(await save({ readAt: "21:00", weekdays: [1] }, "2026-03-06")).toBe("2026-03-06");
  });

  it("rejects invalid input", async () => {
    const userId = await createUser();
    for (const values of [
      { readAt: "" }, { readAt: "24:00" }, { readAt: "7:00" }, { readAt: "20:60" }, { weekdays: [] }, { weekdays: [0] }, { weekdays: [8] },
      { weekdays: [1.5] },
    ]) {
      await expect(saveSchedule(userId, input(values), TODAY), JSON.stringify(values)).rejects.toThrow();
    }
    expect(await getSchedule(userId)).toBeNull();
    // The database refuses them too.
    const row = { userId, readAt: "20:00", weekdays: [1], startsOn: TODAY };
    await expect(db.insert(readingSchedules).values({ ...row, readAt: "25:00" })).rejects.toThrow();
    await expect(db.insert(readingSchedules).values({ ...row, weekdays: [] })).rejects.toThrow();
    await expect(db.insert(readingSchedules).values({ ...row, weekdays: [8] })).rejects.toThrow();
  });

  it("gives the recent reading days of an enabled schedule", async () => {
    const userId = await createUser();
    expect(await getReminderData(userId, TODAY)).toBeNull();
    await saveSchedule(userId, input(), TODAY);
    const [book] = await db.insert(books).values({ userId, title: "Sách" }).returning();
    for (const readOn of ["2026-03-03", "2026-03-04", TODAY, TODAY]) {
      await db.insert(readingSessions).values({ userId, bookId: book!.id, readOn, startPage: 1, endPage: 2 });
    }
    const data = await getReminderData(userId, TODAY);
    expect(data!.schedule).toMatchObject({ readAt: "20:00" });
    expect(data!.readDates.sort()).toEqual(["2026-03-04", TODAY]);
    await saveSchedule(userId, input({ enabled: false }), TODAY);
    expect(await getReminderData(userId, TODAY)).toBeNull();
  });

  it("isolates accounts", async () => {
    const [owner, other] = [await createUser(), await createUser()];
    await saveSchedule(owner, input(), TODAY);
    expect(await getSchedule(other)).toBeNull();
    await saveSchedule(other, input({ readAt: "05:00", weekdays: [7] }), "2026-03-12");
    const [book] = await db.insert(books).values({ userId: other, title: "Sách" }).returning();
    await db.insert(readingSessions).values({ userId: other, bookId: book!.id, readOn: TODAY, startPage: 1, endPage: 2 });
    expect(await getSchedule(owner)).toEqual({ readAt: "20:00", weekdays: [1, 3], enabled: true, startsOn: TODAY });
    expect((await getReminderData(owner, TODAY))!.readDates).toEqual([]);
  });
});
