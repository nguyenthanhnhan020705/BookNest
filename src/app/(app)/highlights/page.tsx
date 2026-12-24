import { Plus, Quote } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { listBookOptions } from "@/features/books/options";
import { HighlightCard } from "@/features/highlights/highlight-parts";
import { listHighlights } from "@/features/highlights/service";
import { listTags } from "@/features/taxonomy/service";
import { first, parsePage, type SearchParams } from "@/lib/paging";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Trích dẫn" };

export default async function HighlightsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const filters = {
    q: first(params.q), book: first(params.book), tag: first(params.tag), favorite: first(params.favorite) === "1",
  };
  const filtered = Boolean(filters.q || filters.book || filters.tag || filters.favorite);
  const [result, books, tags] = await Promise.all([
    listHighlights(user.id, { ...filters, page: parsePage(params.page) }),
    listBookOptions(user.id),
    listTags(user.id),
  ]);
  const add = <ButtonLink href="/highlights/new"><Plus aria-hidden className="size-4" />Thêm trích dẫn</ButtonLink>;

  return (
    <>
      <PageHeader title="Trích dẫn" description="Những câu và đoạn văn bạn muốn ghi nhớ." actions={add} />
      {(filtered || result.total > 0) && (
        <FilterBar
          searchPlaceholder="Tìm trong trích dẫn"
          selects={[
            { name: "book", label: "Sách", all: "Tất cả sách", options: books.map((b) => ({ value: b.id, label: b.title })) },
            { name: "tag", label: "Thẻ", all: "Tất cả thẻ", options: tags.map((t) => ({ value: t.id, label: t.name })) },
            { name: "favorite", label: "Yêu thích", all: "Tất cả", options: [{ value: "1", label: "Chỉ mục yêu thích" }] },
          ]}
        />
      )}
      {result.items.length > 0 ? (
        <>
          <p className="mb-3 text-sm text-muted">{result.total} trích dẫn</p>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {result.items.map((highlight) => <HighlightCard key={highlight.id} highlight={highlight} />)}
          </div>
        </>
      ) : filtered || result.total > 0 ? (
        <EmptyState icon={Quote} title="Không có trích dẫn phù hợp" description="Thử từ khóa khác hoặc xóa bớt bộ lọc." />
      ) : (
        <EmptyState
          icon={Quote} title="Chưa có trích dẫn nào" action={add}
          description="Lưu lại một câu bạn tâm đắc, kèm suy nghĩ của riêng bạn. Trích dẫn không cần gắn với sách."
        />
      )}
      <Pagination page={result.page} pageCount={result.pageCount} />
    </>
  );
}
