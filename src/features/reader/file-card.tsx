"use client";

import { BookOpen, FileUp, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Card, ProgressBar } from "@/components/ui/display";
import { FormError } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { deleteBookFile, finishUpload, startUpload } from "./actions";
import { CHUNK_BYTES, chunkCount, MAX_PDF_BYTES } from "./limits";
import { openLocalPdf, withRetry } from "./pdf";
import type { BookFile } from "./service";

/** A message that can be shown as it is. */
class UploadError extends Error {}

async function readPageCount(file: File): Promise<number> {
  try {
    const pdf = await openLocalPdf(file);
    const { numPages } = pdf;
    void pdf.loadingTask.destroy();
    return numPages;
  } catch (error) {
    throw new UploadError(
      error instanceof Error && error.name === "PasswordException"
        ? "File PDF có mật khẩu. Hãy gỡ mật khẩu rồi thử lại."
        : "Không mở được file PDF này. File có thể bị hỏng.",
    );
  }
}

async function sendFile(bookId: string, file: File, onProgress: (percent: number) => void) {
  if (file.size > MAX_PDF_BYTES) throw new UploadError("File PDF tối đa 50 MB.");
  const pageCount = await readPageCount(file);
  const started = await startUpload(bookId, { name: file.name.slice(-255), size: file.size, pageCount });
  if (!started.ok) throw new UploadError(started.error);
  const total = chunkCount(file.size);
  for (let index = 0; index < total; index++) {
    await withRetry(async () => {
      const response = await fetch(`/api/book-files/${started.data.id}/chunks/${index}`, {
        method: "PUT", body: file.slice(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES),
      });
      if (!response.ok) throw new Error(`Chunk ${index} failed: ${response.status}`);
    });
    onProgress(Math.round(((index + 1) / total) * 100));
  }
  const finished = await finishUpload(started.data.id);
  if (!finished.ok) throw new UploadError(finished.error);
}

export function FileCard({ bookId, file }: { bookId: string; file: BookFile | null }) {
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const uploading = percent !== null;

  async function upload(picked: File) {
    setError(undefined);
    setPercent(0);
    try {
      await sendFile(bookId, picked, setPercent);
      toast(file ? "Đã thay file PDF" : "Đã tải PDF lên");
    } catch (failure) {
      setError(failure instanceof UploadError ? failure.message : "Tải lên bị gián đoạn. Vui lòng thử lại.");
    } finally {
      setPercent(null);
    }
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">File PDF</h2>
        <div className="flex flex-wrap gap-2">
          {file && <ButtonLink href={`/library/${bookId}/read`}><BookOpen aria-hidden className="size-4" />Đọc sách</ButtonLink>}
          <input
            ref={input} type="file" accept="application/pdf,.pdf" aria-label="Chọn file PDF" hidden
            onChange={(event) => {
              const picked = event.target.files?.[0];
              // Cleared first, so that picking the same file again after an error works.
              event.target.value = "";
              if (picked) void upload(picked);
            }}
          />
          <Button variant="secondary" pending={uploading} onClick={() => input.current?.click()}>
            <FileUp aria-hidden className="size-4" />{file ? "Thay file" : "Tải PDF lên"}
          </Button>
          {file && (
            <ConfirmDialog
              trigger={(open) => <Button variant="secondary" disabled={uploading} onClick={open}><Trash2 aria-hidden className="size-4" />Xóa file</Button>}
              title="Xóa file PDF?" confirmLabel="Xóa file" successMessage="Đã xóa file PDF"
              description={`“${file.name}” sẽ bị xóa vĩnh viễn. Thông tin sách, phiên đọc và ghi chú được giữ nguyên.`}
              onConfirm={() => deleteBookFile(bookId)}
            />
          )}
        </div>
      </div>
      {uploading && <ProgressBar value={percent} label="Đang tải PDF lên" />}
      <FormError>{error}</FormError>
      {file
        ? <p className="text-sm text-muted [overflow-wrap:anywhere]"><span className="text-ink">{file.name}</span> · {file.pageCount} trang · đang ở trang {file.lastPage}</p>
        : <p className="text-sm text-muted">Tải file PDF của sách lên (tối đa 50 MB) để đọc ngay trong BookNest.</p>}
    </Card>
  );
}
