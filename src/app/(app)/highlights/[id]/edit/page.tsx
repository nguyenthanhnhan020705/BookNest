import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { listBookOptions } from "@/features/books/options";
import { HighlightForm } from "@/features/highlights/highlight-form";
import { orNotFound } from "@/features/highlights/load";
import { getHighlight } from "@/features/highlights/service";
import { listTags } from "@/features/taxonomy/service";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sửa trích dẫn" };

export default async function EditHighlightPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const highlight = await orNotFound(getHighlight(user.id, (await params).id));
  const [books, tags] = await Promise.all([listBookOptions(user.id), listTags(user.id)]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Sửa trích dẫn" />
      <HighlightForm
        id={highlight.id} version={highlight.updatedAt.toISOString()} draftKey={`draft:${user.id}:highlight:${highlight.id}`} books={books} tags={tags}
        initial={{
          quote: highlight.quote, bookId: highlight.bookId ?? "", source: highlight.source ?? "",
          page: highlight.page?.toString() ?? "", comment: highlight.comment ?? "", savedOn: highlight.savedOn,
          tags: highlight.tags.map((tag) => tag.name), isFavorite: highlight.isFavorite,
        }}
      />
    </div>
  );
}
