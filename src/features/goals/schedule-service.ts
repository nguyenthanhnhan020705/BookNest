import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { readingSchedules, readingSessions } from "@/db/schema";
import { addDays } from "@/lib/dates";
import { LOOKBACK_DAYS, type Schedule } from "./schedule-reminder";
import { scheduleSchema, type ScheduleInput } from "./schedule-schema";

export async function getSchedule(userId: string): Promise<Schedule | null> {
  const [row] = await db.select({
    readAt: readingSchedules.readAt, weekdays: readingSchedules.weekdays,
    enabled: readingSchedules.enabled, startsOn: readingSchedules.startsOn,
  }).from(readingSchedules).where(eq(readingSchedules.userId, userId));
  return row ?? null;
}

/**
 * Creates or replaces the schedule. A new time, new days or switching it back on starts it
 * again today, so days that were not planned at the time are never reported as missed.
 */
export async function saveSchedule(userId: string, input: ScheduleInput, today: string): Promise<void> {
  const values = scheduleSchema.parse(input);
  const t = readingSchedules;
  await db.insert(t).values({ ...values, userId, startsOn: today }).onConflictDoUpdate({
    target: t.userId,
    set: {
      ...values,
      startsOn: sql`case when ${t.readAt} <> excluded.read_at or ${t.weekdays} <> excluded.weekdays
        or (excluded.enabled and not ${t.enabled}) then excluded.starts_on else ${t.startsOn} end`,
      updatedAt: new Date(),
    },
  });
}

/** What the browser needs to remind the user, or null when there is nothing to remind about. */
export async function getReminderData(userId: string, today: string): Promise<{ schedule: Schedule; readDates: string[] } | null> {
  const schedule = await getSchedule(userId);
  if (!schedule?.enabled) return null;
  const rows = await db.selectDistinct({ readOn: readingSessions.readOn }).from(readingSessions)
    .where(and(eq(readingSessions.userId, userId), gte(readingSessions.readOn, addDays(today, -LOOKBACK_DAYS))));
  return { schedule, readDates: rows.map((row) => row.readOn) };
}
