"use client";

import { BookOpen, FileUp, Trash2 } from "lucide-react";
import { useRef } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Card, ProgressBar } from "@/components/ui/display";
import { FormError } from "@/components/ui/form";
import { deleteBookFile } from "./actions";
import type { BookFile } from "./service";
import { usePdfUpload } from "./use-pdf-upload";

export function FileCard({ bookId, file }: { bookId: string; file: BookFile | null }) {
  const { upload, percent, error } = usePdfUpload(bookId, file ? "Đã thay file PDF" : "Đã tải PDF lên", file?.id);
  const input = useRef<HTMLInputElement>(null);
  const uploading = percent !== null;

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
