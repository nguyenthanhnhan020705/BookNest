import { and, asc, count, desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { books, highlights, knowledgeNotes, readingJournals, readingSessions, topics } from "@/db/schema";
import { listGoalsWithProgress } from "@/features/goals/service";
import { addDays, startOfMonth } from "@/lib/dates";
import { newPagesByDate } from "@/lib/intervals";
import { cleanName, normalizeTagName } from "@/lib/names";

export type Point = { key: string; value: number };

const DAYS = 30;
const MONTHS = 12;
const TOP_GENRES = 6;

export function lastDays(today: string): string[] {
  return Array.from({ length: DAYS }, (_, i) => addDays(today, i - DAYS + 1));
}

/** The last 12 months including the current one, as "YYYY-MM". */
export function lastMonths(today: string): string[] {
  const months: string[] = [];
  for (let day = startOfMonth(today); months.length < MONTHS; day = startOfMonth(addDays(day, -1))) {
    months.unshift(day.slice(0, 7));
  }
  return months;
}

/** Largest genres first, the rest folded into "Khác" and books without a genre always last. */
export function genreDistribution(genres: (string | null)[]): Point[] {
  const groups = new Map<string, Point>();
  let unlabelled = 0;
  for (const genre of genres) {
    const key = normalizeTagName(genre ?? "");
    if (!key) {
      unlabelled++;
      continue;
    }
    const name = cleanName(genre!);
    const group = groups.get(key) ?? { key: name, value: 0 };
    group.value++;
    // One stable spelling whatever the order of the books; capitals sort first.
    if (name < group.key) group.key = name;
    groups.set(key, group);
  }
  const sorted = [...groups.values()].sort((a, b) => b.value - a.value || a.key.localeCompare(b.key, "vi"));
  const result = sorted.slice(0, TOP_GENRES);
  const rest = sorted.slice(TOP_GENRES).reduce((sum, g) => sum + g.value, 0);
  if (rest) result.push({ key: "Thể loại khác", value: rest });
  if (unlabelled) result.push({ key: "Chưa phân loại", value: unlabelled });
  return result;
}

export async function getDashboard(userId: string, today: string) {
  const [allBooks, sessions, [notes], [marked], [quotes], [journals], [topicCount], recentNotes, goals] = await Promise.all([
    db.select({
      id: books.id, title: books.title, author: books.author, status: books.status, genre: books.genre,
      pagesRead: books.pagesRead, totalPages: books.totalPages, finishedOn: books.finishedOn,
    }).from(books).where(eq(books.userId, userId)).orderBy(desc(books.updatedAt), asc(books.id)),
    db.select({
      bookId: readingSessions.bookId, readOn: readingSessions.readOn,
      startPage: readingSessions.startPage, endPage: readingSessions.endPage,
    }).from(readingSessions).where(eq(readingSessions.userId, userId)),
    db.select({ total: count() }).from(knowledgeNotes).where(eq(knowledgeNotes.userId, userId)),
    db.select({ total: count() }).from(knowledgeNotes)
      .where(and(eq(knowledgeNotes.userId, userId), or(knowledgeNotes.isFavorite, knowledgeNotes.isPinned))),
    db.select({ total: count() }).from(highlights).where(eq(highlights.userId, userId)),
    db.select({ total: count() }).from(readingJournals).where(eq(readingJournals.userId, userId)),
    db.select({ total: count() }).from(topics).where(eq(topics.userId, userId)),
    db.select({
      id: knowledgeNotes.id, title: knowledgeNotes.title, type: knowledgeNotes.type, updatedAt: knowledgeNotes.updatedAt,
    }).from(knowledgeNotes).where(eq(knowledgeNotes.userId, userId))
      .orderBy(desc(knowledgeNotes.updatedAt), asc(knowledgeNotes.id)).limit(5),
    listGoalsWithProgress(userId, today),
  ]);

  const withStatus = (status: (typeof allBooks)[number]["status"]) => allBooks.filter((b) => b.status === status);
  const completed = withStatus("completed");
  const pagesOnDay = newPagesByDate(sessions);
  const pagesInMonth = new Map<string, number>();
  for (const [day, pages] of pagesOnDay) {
    pagesInMonth.set(day.slice(0, 7), (pagesInMonth.get(day.slice(0, 7)) ?? 0) + pages);
  }
  const series = (keys: string[], values: Map<string, number>): Point[] =>
    keys.map((key) => ({ key, value: values.get(key) ?? 0 }));
  const finishedInMonth = new Map<string, number>();
  for (const { finishedOn } of completed) {
    if (finishedOn) finishedInMonth.set(finishedOn.slice(0, 7), (finishedInMonth.get(finishedOn.slice(0, 7)) ?? 0) + 1);
  }

  const totalNotes = notes?.total ?? 0;
  const totalHighlights = quotes?.total ?? 0;
  return {
    isEmpty: allBooks.length + totalNotes + totalHighlights + (journals?.total ?? 0) === 0,
    reading: {
      books: allBooks.length,
      completed: completed.length,
      reading: withStatus("reading").length,
      wantToRead: withStatus("want_to_read").length,
      pages: allBooks.reduce((sum, b) => sum + b.pagesRead, 0),
      days: new Set(sessions.map((s) => s.readOn)).size,
    },
    knowledge: {
      notes: totalNotes, highlights: totalHighlights, topics: topicCount?.total ?? 0, marked: marked?.total ?? 0,
    },
    currentBooks: withStatus("reading").slice(0, 4),
    recentNotes,
    goals: goals.filter((goal) => goal.status === "active" && (!goal.endsOn || goal.endsOn >= today)),
    pagesByDay: series(lastDays(today), pagesOnDay),
    pagesByMonth: series(lastMonths(today), pagesInMonth),
    finishedByMonth: series(lastMonths(today), finishedInMonth),
    completedWithoutDate: completed.filter((b) => !b.finishedOn).length,
    genres: genreDistribution(allBooks.map((b) => b.genre)),
  };
}
