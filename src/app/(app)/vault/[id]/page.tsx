import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/display";
import { Markdown } from "@/components/ui/markdown";
import { loadNote } from "@/features/notes/load";
import { DeleteNoteButton, NoteToggles } from "@/features/notes/note-actions";
import { formatDateTime } from "@/lib/dates";
import { IMPORTANCE_LABELS, NOTE_TYPE_LABELS, SOURCE_TYPE_LABELS } from "@/lib/labels";
import { getSettings } from "@/lib/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await loadNote((await params).id)).note.title };
}

const linkClass = "text-accent underline [overflow-wrap:anywhere]";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="[overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export default async function NotePage({ params }: Props) {
  const { user, note } = await loadNote((await params).id);
  const { timezone } = await getSettings(user.id);
  return (
    <>
      <PageHeader
        title={note.title}
        actions={
          <>
            <NoteToggles id={note.id} isFavorite={note.isFavorite} isPinned={note.isPinned} />
            <ButtonLink variant="secondary" href={`/vault/${note.id}/edit`}><Pencil aria-hidden className="size-4" />Sửa</ButtonLink>
            <DeleteNoteButton id={note.id} title={note.title} />
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card><Markdown>{note.content}</Markdown></Card>
        <div className="min-w-0">
          <Card>
            <h2 className="mb-3 text-lg font-semibold">Thông tin</h2>
            <dl className="space-y-3 text-sm">
              <Detail label="Loại">{NOTE_TYPE_LABELS[note.type]}</Detail>
              {note.importance && <Detail label="Mức độ quan trọng">{IMPORTANCE_LABELS[note.importance]}</Detail>}
              <Detail label="Nguồn">{SOURCE_TYPE_LABELS[note.sourceType]}</Detail>
              {note.book && <Detail label="Sách"><Link className={linkClass} href={`/library/${note.book.id}`}>{note.book.title}</Link></Detail>}
              {note.sourceTitle && <Detail label="Tài liệu">{note.sourceTitle}</Detail>}
              {note.sourceAuthor && <Detail label="Tác giả hoặc đơn vị phát hành">{note.sourceAuthor}</Detail>}
              {note.sourceUrl && (
                <Detail label="Đường dẫn">
                  <a className={linkClass} href={note.sourceUrl} target="_blank" rel="noopener noreferrer">{note.sourceUrl}</a>
                </Detail>
              )}
              <Detail label="Ngày tạo">{formatDateTime(note.createdAt, timezone)}</Detail>
              <Detail label="Sửa lần cuối">{formatDateTime(note.updatedAt, timezone)}</Detail>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
