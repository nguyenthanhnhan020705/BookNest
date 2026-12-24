import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/display";
import { Markdown } from "@/components/ui/markdown";
import { DeleteJournalButton } from "@/features/journal/components";
import { loadJournal } from "@/features/journal/load";
import { formatDate, formatDateTime } from "@/lib/dates";
import { getSettings, requireUser } from "@/lib/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await requireUser();
  return { title: (await loadJournal(user.id, (await params).id)).title };
}

export default async function JournalDetailPage({ params }: Props) {
  const user = await requireUser();
  const [journal, { timezone }] = await Promise.all([loadJournal(user.id, (await params).id), getSettings(user.id)]);
  return (
    <article className="max-w-3xl">
      <Link href="/journal" className="mb-3 inline-block text-sm text-accent underline">Nhật ký đọc</Link>
      <PageHeader
        title={journal.title}
        description={(
          <>
            {formatDate(journal.entryDate)}
            {journal.bookId && <> · Sách: <Link className="text-accent underline" href={`/library/${journal.bookId}`}>{journal.bookTitle}</Link></>}
          </>
        )}
        actions={(
          <>
            <ButtonLink variant="secondary" href={`/journal/${journal.id}/edit`}><Pencil aria-hidden className="size-4" />Sửa</ButtonLink>
            <DeleteJournalButton id={journal.id} title={journal.title} />
          </>
        )}
      />
      <div className="space-y-4">
        <Card><Markdown>{journal.content}</Markdown></Card>
        {journal.feelings && <Card><h2 className="mb-2 text-lg font-semibold">Cảm nhận cá nhân</h2><Markdown>{journal.feelings}</Markdown></Card>}
        {journal.lessons && <Card><h2 className="mb-2 text-lg font-semibold">Bài học rút ra</h2><Markdown>{journal.lessons}</Markdown></Card>}
      </div>
      <p className="mt-4 text-sm text-muted">
        Tạo lúc {formatDateTime(journal.createdAt, timezone)} · Cập nhật lúc {formatDateTime(journal.updatedAt, timezone)}
      </p>
    </article>
  );
}
