import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, PageHeader } from "@/components/ui/display";
import { Markdown } from "@/components/ui/markdown";
import { AddLinkButton, LinkActions } from "@/features/links/link-controls";
import { listRelated } from "@/features/links/service";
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
  const [related, { timezone }] = await Promise.all([listRelated(user.id, note.id), getSettings(user.id)]);
  return (
    <>
      <PageHeader
        title={note.title}
        actions={
          <>
            <NoteToggles id={note.id} isFavorite={note.isFavorite} isPinned={note.isPinned} />
            <ButtonLink variant="secondary" href={`/vault/${note.id}/edit`}><Pencil aria-hidden className="size-4" />Sửa</ButtonLink>
            <DeleteNoteButton id={note.id} title={note.title} linkCount={related.length} />
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card><Markdown>{note.content}</Markdown></Card>
        <div className="min-w-0 space-y-6">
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
              {note.topics.length > 0 && (
                <Detail label="Chủ đề">
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {note.topics.map((topic) => <Link key={topic.id} href={`/vault?topic=${topic.id}`}><Badge tone="accent">{topic.name}</Badge></Link>)}
                  </span>
                </Detail>
              )}
              {note.tags.length > 0 && (
                <Detail label="Thẻ">
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {note.tags.map((tag) => <Link key={tag.id} href={`/vault?tag=${tag.id}`}><Badge>#{tag.name}</Badge></Link>)}
                  </span>
                </Detail>
              )}
              <Detail label="Ngày tạo">{formatDateTime(note.createdAt, timezone)}</Detail>
              <Detail label="Sửa lần cuối">{formatDateTime(note.updatedAt, timezone)}</Detail>
            </dl>
          </Card>
          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Ghi chú liên quan</h2>
              <AddLinkButton noteId={note.id} />
            </div>
            {related.length === 0 && <p className="text-sm text-muted">Chưa có liên kết. Nối ghi chú này với một ý tưởng khác để dễ tìm lại cả hai.</p>}
            <ul className="divide-y divide-line">
              {related.map(({ linkId, reason, note: other }) => (
                <li key={linkId} className="flex items-start justify-between gap-2 py-3">
                  <div className="min-w-0 text-sm">
                    <Link className={linkClass} href={`/vault/${other.id}`}>{other.title}</Link>
                    <p className="text-xs text-muted">{NOTE_TYPE_LABELS[other.type]}</p>
                    {reason && <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{reason}</p>}
                  </div>
                  <LinkActions linkId={linkId} reason={reason} title={other.title} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
