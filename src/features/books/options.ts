import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { books } from "@/db/schema";

export type BookOption = { id: string; title: string; author: string | null; totalPages: number | null };

/** For the "related book" selects of other features. */
export function listBookOptions(userId: string): Promise<BookOption[]> {
  return db
    .select({ id: books.id, title: books.title, author: books.author, totalPages: books.totalPages })
    .from(books).where(eq(books.userId, userId)).orderBy(asc(books.searchText));
}
