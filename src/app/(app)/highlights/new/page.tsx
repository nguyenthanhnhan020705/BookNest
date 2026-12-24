import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { listBookOptions } from "@/features/books/options";
import { HighlightForm } from "@/features/highlights/highlight-form";
import { listTags } from "@/features/taxonomy/service";
import { first, type SearchParams } from "@/lib/paging";
import { getToday, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Thêm trích dẫn" };

export default async function NewHighlightPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const [params, books, tags, today] = await Promise.all([
    searchParams, listBookOptions(user.id), listTags(user.id), getToday(user.id),
  ]);
  const bookId = books.find((book) => book.id === first(params.bookId))?.id ?? "";
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Thêm trích dẫn" />
      <HighlightForm
        draftKey={`draft:${user.id}:highlight:new:${bookId}`} books={books} tags={tags}
        initial={{ quote: "", bookId, source: "", page: "", comment: "", savedOn: today, tags: [], isFavorite: false }}
      />
    </div>
  );
}
