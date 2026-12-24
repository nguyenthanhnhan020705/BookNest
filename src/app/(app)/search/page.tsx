import { Search, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { Pagination } from "@/components/ui/pagination";
import { LinkTabs, RecordList } from "@/features/search/record-list";
import { isSearchType, search, SEARCH_LABELS, SEARCH_TYPES } from "@/features/search/service";
import { first, PAGE_SIZE, parsePage, type SearchParams } from "@/lib/paging";
import { requireUser } from "@/lib/session";
import { normalizeSearch } from "@/lib/text";

export const metadata: Metadata = { title: "Tìm kiếm" };

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const query = (first(params.q) ?? "").trim();
  const typeParam = first(params.type);
  const type = isSearchType(typeParam) ? typeParam : undefined;
  const page = parsePage(params.page);

  if (!normalizeSearch(query)) {
    return (
      <>
        <PageHeader title="Tìm kiếm" />
        <EmptyState
          icon={Search} title="Bạn muốn tìm gì?"
          description="Nhập từ khóa vào ô tìm kiếm phía trên để tìm sách, tác giả, ghi chú, trích dẫn, nhật ký, chủ đề và thẻ. Không cần gõ dấu."
        />
      </>
    );
  }

  const groups = await search(user.id, query, type, page);
  const href = (next?: string) => `/search?${new URLSearchParams({ q: query, ...(next && { type: next }) })}`;

  return (
    <>
      <PageHeader title="Tìm kiếm" description={`Kết quả cho “${query}”`} />
      <LinkTabs
        label="Lọc theo loại nội dung"
        tabs={[
          { href: href(), label: "Tất cả", active: !type },
          ...SEARCH_TYPES.map((each) => ({ href: href(each), label: SEARCH_LABELS[each], active: type === each })),
        ]}
      />
      {groups.length === 0 && (
        <EmptyState
          icon={SearchX} title="Không tìm thấy kết quả"
          description={type ? "Thử từ khóa khác hoặc tìm trong tất cả nội dung." : "Thử từ khóa ngắn hơn hoặc kiểm tra lại chính tả."}
        />
      )}
      <div className="space-y-8">
        {groups.map((group) => (
          <section key={group.type} aria-labelledby={`group-${group.type}`}>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 id={`group-${group.type}`} className="text-lg font-semibold">{SEARCH_LABELS[group.type]} ({group.total})</h2>
              {!type && group.total > group.items.length && (
                <Link className="text-sm font-medium text-accent underline" href={href(group.type)}>
                  Xem tất cả<span className="sr-only"> {SEARCH_LABELS[group.type]}</span>
                </Link>
              )}
            </div>
            {group.items.length > 0 ? <RecordList items={group.items} /> : <p className="text-muted">Trang này không có kết quả.</p>}
            {type && <Pagination page={page} pageCount={Math.ceil(group.total / PAGE_SIZE)} />}
          </section>
        ))}
      </div>
    </>
  );
}
