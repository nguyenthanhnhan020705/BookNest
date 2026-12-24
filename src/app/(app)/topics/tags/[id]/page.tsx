import { Tag } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { Pagination } from "@/components/ui/pagination";
import { orNotFound } from "@/features/highlights/load";
import { LinkTabs, RecordList } from "@/features/search/record-list";
import { getTag, listTagHighlights, listTagNotes } from "@/features/taxonomy/manage";
import { first, parsePage, type SearchParams } from "@/lib/paging";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Thẻ" };

export default async function TagPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const user = await requireUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const tag = await orNotFound(getTag(user.id, id));
  const show = first(query.show) ?? (tag.notes === 0 && tag.highlights > 0 ? "highlights" : "notes");
  const quotes = show === "highlights";
  const result = await (quotes ? listTagHighlights : listTagNotes)(user.id, id, parsePage(query.page));
  return (
    <>
      <PageHeader title={`#${tag.name}`} actions={<ButtonLink variant="secondary" href="/topics">Tất cả thẻ</ButtonLink>} />
      <LinkTabs
        label="Nội dung của thẻ"
        tabs={[
          { href: `/topics/tags/${id}?show=notes`, label: `Ghi chú (${tag.notes})`, active: !quotes },
          { href: `/topics/tags/${id}?show=highlights`, label: `Trích dẫn (${tag.highlights})`, active: quotes },
        ]}
      />
      {result.items.length > 0 ? (
        <RecordList items={result.items.map((item) => ({ ...item, href: `/${quotes ? "highlights" : "vault"}/${item.id}` }))} />
      ) : (
        <EmptyState
          icon={Tag} title={quotes ? "Chưa có trích dẫn nào gắn thẻ này" : "Chưa có ghi chú nào gắn thẻ này"}
          description={`Nhập tên thẻ khi thêm hoặc sửa ${quotes ? "trích dẫn" : "ghi chú"}.`}
        />
      )}
      <Pagination page={result.page} pageCount={result.pageCount} />
    </>
  );
}
