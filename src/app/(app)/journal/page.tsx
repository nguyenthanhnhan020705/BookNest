import { NotebookPen, Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/display";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { listBookOptions } from "@/features/books/options";
import { listJournals, type JournalListItem } from "@/features/journal/service";
import { formatDate } from "@/lib/dates";
import { first, parsePage, type SearchParams } from "@/lib/paging";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Nhật ký đọc" };

function groupByMonth(items: JournalListItem[]): [string, JournalListItem[]][] {
  const months = new Map<string, JournalListItem[]>();
  for (const item of items) {
    const month = item.entryDate.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), item]);
  }
  return [...months];
}

export default async function JournalPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const filters = { q: first(params.q), bookId: first(params.bookId), from: first(params.from), to: first(params.to) };
  const [result, books] = await Promise.all([
    listJournals(user.id, { ...filters, page: parsePage(params.page) }),
    listBookOptions(user.id),
  ]);
  const filtered = Object.values(filters).some(Boolean);
  const create = <ButtonLink href="/journal/new"><Plus aria-hidden className="size-4" />Viết nhật ký</ButtonLink>;

  return (
    <>
      <PageHeader title="Nhật ký đọc" description="Suy nghĩ, cảm nhận và bài học trong quá trình đọc." actions={create} />
      {(filtered || result.total > 0) && (
        <FilterBar
          searchPlaceholder="Tìm trong nhật ký"
          selects={[{ name: "bookId", label: "Sách", all: "Tất cả sách", options: books.map((b) => ({ value: b.id, label: b.title })) }]}
          dates={[{ name: "from", label: "Từ ngày" }, { name: "to", label: "Đến ngày" }]}
        />
      )}
      {result.total === 0 && (filtered ? (
        <EmptyState icon={SearchX} title="Không có mục nhật ký phù hợp" description="Thử từ khóa khác hoặc xóa bộ lọc." />
      ) : (
        <EmptyState
          icon={NotebookPen} title="Chưa có mục nhật ký nào"
          description="Ghi lại một suy nghĩ hôm nay, có thể gắn với sách hoặc không." action={create}
        />
      ))}
      <div className="space-y-8">
        {groupByMonth(result.items).map(([month, items]) => (
          <section key={month}>
            <h2 className="mb-3 text-xl font-semibold">Tháng {Number(month.slice(5))}/{month.slice(0, 4)}</h2>
            <ol className="space-y-3 border-l-2 border-line pl-4">
              {items.map((item) => (
                <li key={item.id}>
                  <Card>
                    <time dateTime={item.entryDate} className="text-sm text-muted">{formatDate(item.entryDate)}</time>
                    <h3 className="text-lg font-semibold [overflow-wrap:anywhere]">
                      <Link className="hover:underline" href={`/journal/${item.id}`}>{item.title}</Link>
                    </h3>
                    <p className="mt-1 text-muted [overflow-wrap:anywhere]">{item.excerpt}</p>
                    {item.bookId && (
                      <Link href={`/library/${item.bookId}`} className="mt-2 inline-block max-w-full hover:underline">
                        <Badge tone="accent">Sách: {item.bookTitle}</Badge>
                      </Link>
                    )}
                  </Card>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <Pagination page={result.page} pageCount={result.pageCount} />
    </>
  );
}
