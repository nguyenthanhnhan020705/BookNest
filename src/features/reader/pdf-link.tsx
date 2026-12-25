import { BookOpen, FileUp } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

/** Opens the reader, or the page where a PDF can be added. */
export function PdfLink({ book, hasFile }: { book: { id: string; title: string }; hasFile: boolean }) {
  return hasFile ? (
    <ButtonLink size="sm" href={`/library/${book.id}/read`} aria-label={`Đọc PDF ${book.title}`}><BookOpen aria-hidden className="size-4" />Đọc PDF</ButtonLink>
  ) : (
    <ButtonLink size="sm" variant="secondary" href={`/library/${book.id}`} aria-label={`Thêm PDF cho ${book.title}`}><FileUp aria-hidden className="size-4" />Thêm PDF</ButtonLink>
  );
}
