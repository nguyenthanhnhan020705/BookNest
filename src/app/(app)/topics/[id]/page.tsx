import { Tags } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { Pagination } from "@/components/ui/pagination";
import { orNotFound } from "@/features/highlights/load";
import { LinkTabs, RecordList } from "@/features/search/record-list";
import { getTopic, listTopicBooks, listTopicNotes } from "@/features/taxonomy/manage";
import { first, parsePage, type SearchParams } from "@/lib/paging";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Chủ đề" };

export default async function TopicPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const user = await requireUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const topic = await orNotFound(getTopic(user.id, id));
  const show = first(query.show) ?? (topic.books === 0 && topic.notes > 0 ? "notes" : "books");
  const notes = show === "notes";
  const result = await (notes ? listTopicNotes : listTopicBooks)(user.id, id, parsePage(query.page));
  return (
    <>
      <PageHeader title={topic.name} description={topic.description} actions={<ButtonLink variant="secondary" href="/topics">Tất cả chủ đề</ButtonLink>} />
      <LinkTabs
        label="Nội dung của chủ đề"
        tabs={[
          { href: `/topics/${id}?show=books`, label: `Sách (${topic.books})`, active: !notes },
          { href: `/topics/${id}?show=notes`, label: `Ghi chú (${topic.notes})`, active: notes },
        ]}
      />
      {result.items.length > 0 ? (
        <RecordList items={result.items.map((item) => ({ ...item, href: `/${notes ? "vault" : "library"}/${item.id}` }))} />
      ) : (
        <EmptyState
          icon={Tags} title={notes ? "Chưa có ghi chú nào thuộc chủ đề này" : "Chưa có sách nào thuộc chủ đề này"}
          description={`Chọn chủ đề này khi thêm hoặc sửa ${notes ? "ghi chú" : "sách"}.`}
        />
      )}
      <Pagination page={result.page} pageCount={result.pageCount} />
    </>
  );
}
