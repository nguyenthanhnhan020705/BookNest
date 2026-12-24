import { and, count, eq, inArray } from "drizzle-orm";
import type { DbOrTx } from "@/db";
import { db } from "@/db";
import type { books, highlights, knowledgeNotes, topics } from "@/db/schema";
import { NotFoundError } from "./errors";

type OwnedTable = typeof books | typeof topics | typeof knowledgeNotes | typeof highlights;

/** Throws unless every id exists in the table and belongs to the user. */
export async function assertOwned(
  userId: string, table: OwnedTable, ids: (string | null | undefined)[], tx: DbOrTx = db,
): Promise<void> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return;
  const [row] = await tx
    .select({ total: count() })
    .from(table as typeof books)
    .where(and(eq(table.userId, userId), inArray(table.id, unique)));
  if (row?.total !== unique.length) throw new NotFoundError("Nội dung liên quan không tồn tại.");
}
