import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { bookCovers, books } from "@/db/schema";
import { NotFoundError, UserError } from "@/lib/errors";
import { MAX_COVER_BYTES } from "./schema";
import { lockBook } from "./service";

const FORMATS = new Set(["jpeg", "png", "webp", "gif", "heif", "avif"]);
const INVALID = "File này không phải ảnh hợp lệ. Hãy dùng JPG, PNG, WebP, GIF hoặc AVIF.";

/** Re-encoding drops metadata and anything that is not image data. */
async function toWebp(input: Buffer): Promise<Buffer> {
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!FORMATS.has(format)) throw new Error(`Unsupported format: ${format}`);
    return await image.rotate().resize(600, 900, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch {
    throw new UserError(INVALID, { cover: INVALID });
  }
}

/** `onlyIfMissing` is for covers made by the app: they never replace one the user chose. */
export async function saveCover(
  userId: string, bookId: string, input: Buffer, { onlyIfMissing = false } = {},
): Promise<void> {
  if (input.length === 0) throw new UserError(INVALID, { cover: INVALID });
  if (input.length > MAX_COVER_BYTES) throw new UserError("Ảnh bìa tối đa 4 MB.", { cover: "Ảnh bìa tối đa 4 MB." });
  const data = await toWebp(input);
  const contentType = "image/webp";
  await db.transaction(async (tx) => {
    const book = await lockBook(userId, bookId, tx);
    if (onlyIfMissing && book.coverUpdatedAt) return;
    await tx.insert(bookCovers).values({ bookId, userId, contentType, data })
      .onConflictDoUpdate({ target: bookCovers.bookId, set: { contentType, data } });
    await tx.update(books).set({ coverUpdatedAt: new Date() }).where(eq(books.id, bookId));
  });
}

export async function removeCover(userId: string, bookId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await lockBook(userId, bookId, tx);
    await tx.delete(bookCovers).where(eq(bookCovers.bookId, bookId));
    await tx.update(books).set({ coverUpdatedAt: null }).where(eq(books.id, bookId));
  });
}

export async function getCover(userId: string, bookId: string): Promise<{ contentType: string; data: Buffer }> {
  const [cover] = await db.select({ contentType: bookCovers.contentType, data: bookCovers.data }).from(bookCovers)
    .where(and(eq(bookCovers.bookId, bookId), eq(bookCovers.userId, userId)));
  if (!cover) throw new NotFoundError();
  return cover;
}
