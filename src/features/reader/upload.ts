import { setDefaultCover } from "@/features/books/actions";
import { finishUpload, startUpload } from "./actions";
import { CHUNK_BYTES, chunkCount, MAX_PDF_BYTES } from "./limits";
import { openLocalPdf, openStoredPdf, renderPage, withRetry } from "./pdf";
import type { BookFile } from "./service";

/** A message that can be shown as it is. */
export class UploadError extends Error {}

export const uploadMessage = (error: unknown) =>
  error instanceof UploadError ? error.message : "Tải lên bị gián đoạn. Vui lòng thử lại.";

type OpenPdf = Awaited<ReturnType<typeof openLocalPdf>>;
export type LocalPdf = { file: File; pageCount: number; cover: Blob | null };

/** The first page as an image, or null when it cannot be drawn: a book does not need a cover. */
async function drawCover(pdf: OpenPdf): Promise<Blob | null> {
  try {
    const canvas = await renderPage(pdf, 1, 600, 900, { background: true }).canvas;
    return await new Promise((resolve) => { canvas.toBlob(resolve, "image/jpeg", 0.9); });
  } catch {
    return null;
  }
}

/** Kept by the server only if the book has no cover yet. */
async function sendCover(bookId: string, cover: Blob | null) {
  if (!cover) return;
  const form = new FormData();
  form.set("cover", new File([cover], "cover.jpg", { type: cover.type }));
  try {
    await setDefaultCover(bookId, form);
  } catch {
    // The library tries again on the next visit.
  }
}

/** Checks a chosen file before anything is saved. */
export async function readPdf(file: File): Promise<LocalPdf> {
  if (file.size > MAX_PDF_BYTES) throw new UploadError("File PDF tối đa 50 MB.");
  let pdf: OpenPdf;
  try {
    pdf = await openLocalPdf(file);
  } catch (error) {
    throw new UploadError(
      error instanceof Error && error.name === "PasswordException"
        ? "File PDF có mật khẩu. Hãy gỡ mật khẩu rồi thử lại."
        : "Không mở được file PDF này. File có thể bị hỏng.",
    );
  }
  const result = { file, pageCount: pdf.numPages, cover: await drawCover(pdf) };
  void pdf.loadingTask.destroy();
  return result;
}

/** Returns the id of the stored file. Rejects soon after `signal` is aborted. */
export async function sendPdf(
  bookId: string, { file, pageCount, cover }: LocalPdf, onProgress: (percent: number) => void, signal?: AbortSignal,
): Promise<string> {
  const started = await startUpload(bookId, { name: file.name.slice(-255), size: file.size, pageCount });
  if (!started.ok) throw new UploadError(started.error);
  const total = chunkCount(file.size);
  for (let index = 0; index < total; index++) {
    signal?.throwIfAborted();
    await withRetry(async () => {
      const response = await fetch(`/api/book-files/${started.data.id}/chunks/${index}`, {
        method: "PUT", body: file.slice(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES), signal,
      });
      if (!response.ok) throw new Error(`Chunk ${index} failed: ${response.status}`);
    });
    onProgress(Math.round(((index + 1) / total) * 100));
  }
  signal?.throwIfAborted();
  const finished = await finishUpload(started.data.id);
  if (!finished.ok) throw new UploadError(finished.error);
  await sendCover(bookId, cover);
  return started.data.id;
}

/** Makes a cover for a book whose PDF is already stored. */
export async function coverFromStoredPdf(file: BookFile) {
  await new Promise<void>((resolve) => {
    const done = () => resolve();
    // A failed download only calls `done`: pdf.js itself would wait forever.
    openStoredPdf(file, done).then(async (pdf) => {
      await sendCover(file.bookId, await drawCover(pdf));
      void pdf.loadingTask.destroy();
    }).then(done, done);
  });
}
