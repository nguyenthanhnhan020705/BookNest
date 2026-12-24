import { and, desc, eq, gte, isNotNull, isNull, lte, ne, or } from "drizzle-orm";
import { db, type DbOrTx } from "@/db";
import { books, readingGoals, readingSessions, user } from "@/db/schema";
import { addDays, endOfMonth, endOfYear, startOfMonth, startOfWeek, startOfYear } from "@/lib/dates";
import { NotFoundError, UserError } from "@/lib/errors";
import { newPagesByDate } from "@/lib/intervals";
import type { GoalStatus, GoalType } from "@/lib/labels";
import { goalSchema, type GoalInput } from "./schema";

export type GoalProgress = {
  id: string; type: GoalType; target: number; startsOn: string; endsOn: string | null; status: GoalStatus;
  current: number; percent: number; achieved: boolean; periodStart: string; periodEnd: string;
};
export type PeriodResult = { start: string; end: string; current: number; achieved: boolean };
export type GoalWithHistory = GoalProgress & { history: PeriodResult[] };

type Goal = typeof readingGoals.$inferSelect;
type Period = { start: string; end: string };
type Activity = { pages: Map<string, number>; minutes: Map<string, number>; finished: string[] };

const HISTORY_LENGTH = 6;

/** The whole calendar period of the goal type that contains the date. */
function calendarPeriod(type: GoalType, date: string): Period {
  switch (type) {
    case "books_per_year":
      return { start: startOfYear(date), end: endOfYear(date) };
    case "books_per_month":
    case "pages_per_month":
      return { start: startOfMonth(date), end: endOfMonth(date) };
    case "days_per_week":
      return { start: startOfWeek(date), end: addDays(startOfWeek(date), 6) };
    case "pages_per_day":
    case "minutes_per_day":
      return { start: date, end: date };
  }
}

function clampToGoal(goal: Goal, period: Period): Period {
  return {
    start: period.start < goal.startsOn ? goal.startsOn : period.start,
    end: goal.endsOn && period.end > goal.endsOn ? goal.endsOn : period.end,
  };
}

async function loadActivity(userId: string): Promise<Activity> {
  const [sessions, completed] = await Promise.all([
    db.select({
      bookId: readingSessions.bookId, readOn: readingSessions.readOn, minutes: readingSessions.minutes,
      startPage: readingSessions.startPage, endPage: readingSessions.endPage,
    }).from(readingSessions).where(eq(readingSessions.userId, userId)),
    db.select({ finishedOn: books.finishedOn }).from(books)
      .where(and(eq(books.userId, userId), eq(books.status, "completed"), isNotNull(books.finishedOn))),
  ]);
  // Every date with a session is a key, even when no minutes were recorded.
  const minutes = new Map<string, number>();
  for (const s of sessions) minutes.set(s.readOn, (minutes.get(s.readOn) ?? 0) + (s.minutes ?? 0));
  return { pages: newPagesByDate(sessions), minutes, finished: completed.map((b) => b.finishedOn!) };
}

function measure(type: GoalType, activity: Activity, { start, end }: Period): number {
  const within = (date: string) => date >= start && date <= end;
  const sum = (byDate: Map<string, number>) =>
    [...byDate].reduce((total, [date, value]) => (within(date) ? total + value : total), 0);
  switch (type) {
    case "books_per_year":
    case "books_per_month":
      return activity.finished.filter(within).length;
    case "pages_per_month":
    case "pages_per_day":
      return sum(activity.pages);
    case "minutes_per_day":
      return sum(activity.minutes);
    case "days_per_week":
      return [...activity.minutes.keys()].filter(within).length;
  }
}

/** Current period, or the first one of a future goal and the last one of a finished goal. */
function currentPeriod(goal: Goal, today: string): Period {
  let date = today < goal.startsOn ? goal.startsOn : today;
  if (goal.endsOn && date > goal.endsOn) date = goal.endsOn;
  return clampToGoal(goal, calendarPeriod(goal.type, date));
}

function toProgress(goal: Goal, activity: Activity, today: string): GoalProgress {
  const { id, type, target, startsOn, endsOn, status } = goal;
  const period = currentPeriod(goal, today);
  const current = measure(type, activity, period);
  return {
    id, type, target, startsOn, endsOn, status, current,
    percent: Math.min(100, Math.floor((current / target) * 100)),
    achieved: current >= target,
    periodStart: period.start,
    periodEnd: period.end,
  };
}

/** Periods before the current one, newest first. */
function toHistory(goal: Goal, activity: Activity, today: string): PeriodResult[] {
  const history: PeriodResult[] = [];
  let cursor = addDays(calendarPeriod(goal.type, currentPeriod(goal, today).start).start, -1);
  while (cursor >= goal.startsOn && history.length < HISTORY_LENGTH) {
    const whole = calendarPeriod(goal.type, cursor);
    const period = clampToGoal(goal, whole);
    const current = measure(goal.type, activity, period);
    history.push({ ...period, current, achieved: current >= goal.target });
    cursor = addDays(whole.start, -1);
  }
  return history;
}

async function loadGoals(userId: string) {
  return Promise.all([
    db.select().from(readingGoals).where(eq(readingGoals.userId, userId)).orderBy(desc(readingGoals.createdAt)),
    loadActivity(userId),
  ]);
}

export async function listGoalsWithProgress(userId: string, today: string): Promise<GoalProgress[]> {
  const [goals, activity] = await loadGoals(userId);
  return goals.map((goal) => toProgress(goal, activity, today));
}

export async function listGoalsWithHistory(userId: string, today: string): Promise<GoalWithHistory[]> {
  const [goals, activity] = await loadGoals(userId);
  return goals.map((goal) => ({ ...toProgress(goal, activity, today), history: toHistory(goal, activity, today) }));
}

/** Serializes goal changes of one account, so two requests cannot both pass the overlap check. */
async function lockGoals(userId: string, tx: DbOrTx) {
  await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
}

async function assertNoOverlap(
  userId: string, goal: { type: GoalType; startsOn: string; endsOn: string | null }, exceptId: string | null, tx: DbOrTx,
) {
  const [clash] = await tx.select({ id: readingGoals.id }).from(readingGoals).where(and(
    eq(readingGoals.userId, userId),
    eq(readingGoals.type, goal.type),
    eq(readingGoals.status, "active"),
    exceptId ? ne(readingGoals.id, exceptId) : undefined,
    goal.endsOn ? lte(readingGoals.startsOn, goal.endsOn) : undefined,
    or(isNull(readingGoals.endsOn), gte(readingGoals.endsOn, goal.startsOn)),
  )).limit(1);
  if (clash) {
    throw new UserError("Bạn đang có một mục tiêu cùng loại trong khoảng thời gian này. Hãy sửa, tạm dừng hoặc kết thúc mục tiêu đó trước.");
  }
}

async function getGoal(userId: string, id: string, tx: DbOrTx): Promise<Goal> {
  const [goal] = await tx.select().from(readingGoals)
    .where(and(eq(readingGoals.id, id), eq(readingGoals.userId, userId)));
  if (!goal) throw new NotFoundError("Không tìm thấy mục tiêu này.");
  return goal;
}

const owned = (userId: string, id: string) => and(eq(readingGoals.id, id), eq(readingGoals.userId, userId));

export async function createGoal(userId: string, input: GoalInput): Promise<string> {
  const values = goalSchema.parse(input);
  return db.transaction(async (tx) => {
    await lockGoals(userId, tx);
    await assertNoOverlap(userId, values, null, tx);
    const [row] = await tx.insert(readingGoals).values({ ...values, userId }).returning({ id: readingGoals.id });
    return row!.id;
  });
}

export async function updateGoal(userId: string, id: string, input: GoalInput): Promise<void> {
  const values = goalSchema.parse(input);
  await db.transaction(async (tx) => {
    await lockGoals(userId, tx);
    const goal = await getGoal(userId, id, tx);
    if (goal.status === "ended") throw new UserError("Mục tiêu đã kết thúc nên không thể sửa.");
    if (goal.status === "active") await assertNoOverlap(userId, values, id, tx);
    await tx.update(readingGoals).set(values).where(owned(userId, id));
  });
}

export async function setGoalStatus(userId: string, id: string, status: GoalStatus, today: string): Promise<void> {
  await db.transaction(async (tx) => {
    await lockGoals(userId, tx);
    const goal = await getGoal(userId, id, tx);
    if (goal.status === status) return;
    if (goal.status === "ended") throw new UserError("Mục tiêu đã kết thúc. Hãy tạo một mục tiêu mới.");
    let endsOn = goal.endsOn;
    if (status === "active") {
      if (endsOn && endsOn < today) throw new UserError("Mục tiêu đã quá ngày kết thúc. Hãy sửa ngày kết thúc trước khi tiếp tục.");
      await assertNoOverlap(userId, goal, id, tx);
    }
    // Ending early fixes the last period, so later reading does not change the result.
    if (status === "ended" && (!endsOn || endsOn > today)) endsOn = today < goal.startsOn ? goal.startsOn : today;
    await tx.update(readingGoals).set({ status, endsOn }).where(owned(userId, id));
  });
}

export async function deleteGoal(userId: string, id: string): Promise<void> {
  const deleted = await db.delete(readingGoals).where(owned(userId, id)).returning({ id: readingGoals.id });
  if (deleted.length === 0) throw new NotFoundError("Không tìm thấy mục tiêu này.");
}
