import { and, eq, ne, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { bookFiles } from "@/db/schema";
import { UserError } from "@/lib/errors";

const DEFAULT_QUOTA_MB = 1024;

/** How many bytes of PDF one account may store. */
export function pdfQuotaBytes(): number {
  const value = process.env.PDF_QUOTA_MB;
  if (!value) return DEFAULT_QUOTA_MB * 1024 * 1024;
  const bytes = Number(value) * 1024 * 1024;
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(bytes)) {
    throw new Error(`PDF_QUOTA_MB must be a positive whole number, not "${value}".`);
  }
  return bytes;
}

/** Until the transaction ends, no other upload of this user can start. Call it after locking the book. */
export async function lockQuota(userId: string, tx: DbOrTx): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`pdf-quota:${userId}`}, 0))`);
}

/** Needs `lockQuota`. Files of this book do not count: the new one takes their place. */
export async function checkQuota(userId: string, bookId: string, size: number, tx: DbOrTx): Promise<void> {
  const [used] = await tx.select({ bytes: sql<string>`coalesce(sum(${bookFiles.size}), 0)` }).from(bookFiles)
    .where(and(eq(bookFiles.userId, userId), ne(bookFiles.bookId, bookId)));
  if (Number(used!.bytes) + size > pdfQuotaBytes()) {
    throw new UserError("Bạn đã dùng hết dung lượng PDF. Hãy xóa bớt file rồi thử lại.");
  }
}
