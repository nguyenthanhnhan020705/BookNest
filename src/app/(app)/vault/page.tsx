import { Plus, Vault } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/display";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { NoteCard } from "@/features/notes/note-card";
import { listNotes } from "@/features/notes/service";
import { listTags, listTopics } from "@/features/taxonomy/service";
import { NOTE_TYPE_LABELS, SOURCE_TYPE_LABELS, toOptions } from "@/lib/labels";
import { first, parsePage, type SearchParams } from "@/lib/paging";
import { getSettings, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Kho tri thức" };

export default async function VaultPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const filters = {
    q: first(params.q), type: first(params.type), source: first(params.source),
    topic: first(params.topic), tag: first(params.tag), favorite: first(params.favorite) === "1",
  };
  const [notes, topics, tags, { timezone }] = await Promise.all([
    listNotes(user.id, { ...filters, page: parsePage(params.page) }),
    listTopics(user.id), listTags(user.id), getSettings(user.id),
  ]);
  const filtered = Object.values(filters).some(Boolean);
  const create = <ButtonLink href="/vault/new"><Plus aria-hidden className="size-4" />Viết ghi chú</ButtonLink>;
  const named = (items: { id: string; name: string }[]) => items.map(({ id, name }) => ({ value: id, label: name }));

  return (
    <>
      <PageHeader title="Kho tri thức" description="Những điều bạn học được từ sách và mọi nguồn khác." actions={create} />
      {(notes.total > 0 || filtered) && (
        <FilterBar
          searchPlaceholder="Tìm trong ghi chú"
          selects={[
            { name: "type", label: "Loại", all: "Tất cả", options: toOptions(NOTE_TYPE_LABELS) },
            { name: "source", label: "Nguồn", all: "Tất cả", options: toOptions(SOURCE_TYPE_LABELS) },
            { name: "topic", label: "Chủ đề", all: "Tất cả", options: named(topics) },
            { name: "tag", label: "Thẻ", all: "Tất cả", options: named(tags) },
            { name: "favorite", label: "Yêu thích", all: "Tất cả", options: [{ value: "1", label: "Chỉ mục yêu thích" }] },
          ]}
        />
      )}
      {notes.total === 0 && !filtered && (
        <EmptyState
          icon={Vault} title="Chưa có ghi chú nào" action={create}
          description="Bắt đầu bằng một ý tưởng, bài học hoặc tóm tắt bạn không muốn quên."
        />
      )}
      {notes.items.length === 0 && (notes.total > 0 || filtered) && (
        <EmptyState
          icon={Vault} title="Không có ghi chú phù hợp" description="Hãy thử từ khóa khác hoặc bỏ bớt bộ lọc."
          action={<ButtonLink variant="secondary" href="/vault">Xem tất cả ghi chú</ButtonLink>}
        />
      )}
      {notes.items.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {notes.items.map((note) => <NoteCard key={note.id} note={note} timezone={timezone} />)}
        </div>
      )}
      <Pagination page={notes.page} pageCount={notes.pageCount} />
    </>
  );
}
