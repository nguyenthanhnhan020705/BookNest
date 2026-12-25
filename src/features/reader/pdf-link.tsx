"use client";

import { BookOpen, FileUp } from "lucide-react";
import { useRef } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { usePdfUpload } from "./use-pdf-upload";

/** Opens the reader, or adds the missing PDF right here. */
export function PdfLink({ book, hasFile }: { book: { id: string; title: string }; hasFile: boolean }) {
  return hasFile ? (
    <ButtonLink size="sm" href={`/library/${book.id}/read`} aria-label={`Đọc PDF ${book.title}`}><BookOpen aria-hidden className="size-4" />Đọc PDF</ButtonLink>
  ) : <AddPdf book={book} />;
}

function AddPdf({ book }: { book: { id: string; title: string } }) {
  const input = useRef<HTMLInputElement>(null);
  const { upload, percent, error } = usePdfUpload(book.id, `Đã thêm PDF cho “${book.title}”`);
  return (
    <div className="min-w-0">
      <input
        ref={input} type="file" accept="application/pdf,.pdf" aria-label={`Chọn file PDF cho ${book.title}`} hidden
        onChange={(event) => {
          const picked = event.target.files?.[0];
          // Cleared first, so that picking the same file again after an error works.
          event.target.value = "";
          if (picked) void upload(picked);
        }}
      />
      <Button size="sm" variant="secondary" aria-label={`Thêm PDF cho ${book.title}`} pending={percent !== null} onClick={() => input.current?.click()}>
        <FileUp aria-hidden className="size-4" />{percent === null ? "Thêm PDF" : <span className="tabular-nums">Đang tải {percent}%</span>}
      </Button>
      {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}
