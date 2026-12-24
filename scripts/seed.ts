/**
 * Development data for one existing account:
 *   SEED_EMAIL=ban@example.com npm run db:seed
 * Stop the dev server first when using the embedded database: only one process may open it.
 */
import { count, eq } from "drizzle-orm";
import { db, getHandle } from "@/db";
import {
  books, bookTopics, highlights, knowledgeNotes, noteLinks, noteTopics, readingGoals, readingJournals,
  readingSessions, topics, user,
} from "@/db/schema";
import { syncTags } from "@/features/taxonomy/service";
import { addDays, DEFAULT_TIMEZONE, startOfYear, todayIn } from "@/lib/dates";
import { countUnionPages } from "@/lib/intervals";
import { buildSearchText, normalizeTagName } from "@/lib/text";

type SeedBook = {
  title: string; author: string; genre: string | null; totalPages: number | null; topic: number;
  status: (typeof books.$inferInsert)["status"]; rating?: number; finishedDaysAgo?: number;
  /** [days ago, first page, last page, minutes] */
  sessions: [number, number, number, number][];
};

const TOPICS = ["Phát triển bản thân", "Tâm lý học", "Lịch sử", "Lập trình"];

const BOOKS: SeedBook[] = [
  { title: "Đắc nhân tâm", author: "Dale Carnegie", genre: "Kỹ năng", totalPages: 320, topic: 0, status: "completed", rating: 5, finishedDaysAgo: 40,
    sessions: [[70, 1, 90, 80], [58, 91, 180, 85], [49, 170, 260, 80], [40, 261, 320, 60]] },
  { title: "Tư duy nhanh và chậm", author: "Daniel Kahneman", genre: "Tâm lý", totalPages: 610, topic: 1, status: "reading",
    sessions: [[21, 1, 45, 60], [14, 46, 88, 55], [6, 80, 130, 65], [1, 131, 165, 45]] },
  { title: "Sapiens: Lược sử loài người", author: "Yuval Noah Harari", genre: "Lịch sử", totalPages: 560, topic: 2, status: "completed", rating: 4, finishedDaysAgo: 100,
    sessions: [[150, 1, 200, 240], [125, 201, 400, 230], [100, 401, 560, 180]] },
  { title: "Code dạo ký sự", author: "Phạm Huy Hoàng", genre: "Công nghệ", totalPages: null, topic: 3, status: "reading",
    sessions: [[9, 1, 30, 35], [3, 31, 52, 25]] },
  { title: "Nhà giả kim", author: "Paulo Coelho", genre: "Văn học", totalPages: 228, topic: 0, status: "paused", sessions: [[33, 1, 60, 50]] },
  { title: "Đất rừng phương Nam", author: "Đoàn Giỏi", genre: "Văn học", totalPages: 304, topic: 2, status: "want_to_read", sessions: [] },
  { title: "Thói quen nguyên tử", author: "James Clear", genre: null, totalPages: 350, topic: 0, status: "want_to_read", sessions: [] },
];

export async function seedUser(userId: string, today: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [existing] = await tx.select({ total: count() }).from(books).where(eq(books.userId, userId));
    if (existing?.total) throw new Error("This account already has books. Nothing was written.");

    // Topics the account already has are reused.
    await tx.insert(topics)
      .values(TOPICS.map((name) => ({ userId, name, normalizedName: normalizeTagName(name), searchText: buildSearchText(name) })))
      .onConflictDoNothing();
    const owned = await tx.select({ id: topics.id, key: topics.normalizedName }).from(topics).where(eq(topics.userId, userId));
    const topicId = (index: number) => owned.find((t) => t.key === normalizeTagName(TOPICS[index]!))!.id;

    const bookIds: string[] = [];
    for (const { sessions, topic, finishedDaysAgo, ...book } of BOOKS) {
      const [row] = await tx.insert(books).values({
        ...book, userId, language: "Tiếng Việt",
        pagesRead: countUnionPages(sessions.map(([, startPage, endPage]) => ({ startPage, endPage }))),
        startedOn: sessions[0] ? addDays(today, -sessions[0][0]) : null,
        finishedOn: finishedDaysAgo === undefined ? null : addDays(today, -finishedDaysAgo),
        searchText: buildSearchText(book.title, book.author),
      }).returning({ id: books.id });
      const bookId = row!.id;
      bookIds.push(bookId);
      await tx.insert(bookTopics).values({ bookId, topicId: topicId(topic) });
      if (sessions.length) {
        await tx.insert(readingSessions).values(sessions.map(([daysAgo, startPage, endPage, minutes]) => ({
          userId, bookId, readOn: addDays(today, -daysAgo), startPage, endPage, minutes,
        })));
      }
    }

    await tx.insert(readingGoals).values([
      { userId, type: "books_per_year", target: 12, startsOn: startOfYear(today) },
      { userId, type: "pages_per_day", target: 20, startsOn: addDays(today, -30) },
    ]);

    const journal = {
      title: "Hai hệ thống trong đầu", content: "Hôm nay đọc về **Hệ thống 1** và **Hệ thống 2**.",
      feelings: "Bất ngờ vì mình hay quyết định vội.", lessons: "Chậm lại khi quyết định việc quan trọng.",
    };
    await tx.insert(readingJournals).values({
      userId, bookId: bookIds[1]!, entryDate: addDays(today, -6), ...journal,
      searchText: buildSearchText(journal.title, journal.content, journal.feelings, journal.lessons),
    });

    const notes = [
      { title: "Lắng nghe trước khi thuyết phục", content: "Người khác cởi mở hơn khi họ thấy mình **được hiểu**.", type: "lesson", book: 0, topic: 0, tags: ["giao tiếp"], isFavorite: true },
      { title: "Hiệu ứng mỏ neo", content: "Con số đầu tiên ta thấy kéo lệch mọi ước lượng sau đó.", type: "knowledge", book: 1, topic: 1, tags: ["thiên kiến", "ra quyết định"], isPinned: true },
      { title: "Viết nhật ký quyết định", content: "Ghi lại lý do trước khi biết kết quả, để học từ quá trình thay vì may rủi.", type: "idea", book: null, topic: 0, tags: ["ra quyết định"] },
    ] as const;
    const noteIds: string[] = [];
    for (const { book, topic, tags, ...note } of notes) {
      const [row] = await tx.insert(knowledgeNotes).values({
        ...note, userId, bookId: book === null ? null : bookIds[book]!, sourceType: book === null ? "experience" : "book",
        searchText: buildSearchText(note.title, note.content),
      }).returning({ id: knowledgeNotes.id });
      noteIds.push(row!.id);
      await tx.insert(noteTopics).values({ noteId: row!.id, topicId: topicId(topic) });
      await syncTags(userId, { noteId: row!.id }, [...tags], tx);
    }
    const [noteAId, noteBId] = [noteIds[1]!, noteIds[2]!].sort() as [string, string];
    await tx.insert(noteLinks).values({ userId, noteAId, noteBId, reason: "Nhật ký giúp nhận ra lúc mình bị mỏ neo." });

    // Placeholder text rather than an invented quotation from a real author.
    const quote = "Đoạn trích mẫu dùng khi phát triển, không phải trích dẫn thật từ sách.";
    const comment = "Phần bình luận cá nhân được hiển thị tách khỏi trích dẫn.";
    const [highlight] = await tx.insert(highlights).values({
      userId, bookId: bookIds[0]!, quote, comment, page: 42, savedOn: addDays(today, -49), searchText: buildSearchText(quote, comment),
    }).returning({ id: highlights.id });
    await syncTags(userId, { highlightId: highlight!.id }, ["giao tiếp"], tx);
  });
}

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed: NODE_ENV is production.");
  const email = process.env.SEED_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("Set SEED_EMAIL to the email of an account you have already registered.");
  // Next.js reads .env by itself; a plain script has to ask for it.
  try { process.loadEnvFile(); } catch { /* no .env file */ }
  const handle = getHandle();
  try {
    const [account] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
    if (!account) throw new Error(`No account found for ${email}. Register it in the app first.`);
    await seedUser(account.id, todayIn(DEFAULT_TIMEZONE));
    console.log(`Development data added for ${email}.`);
  } finally {
    await handle.close();
  }
}

if (process.argv[1]?.replaceAll("\\", "/").endsWith("scripts/seed.ts")) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
