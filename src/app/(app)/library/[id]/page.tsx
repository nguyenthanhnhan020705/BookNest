import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, PageHeader, ProgressBar } from "@/components/ui/display";
import { Pagination } from "@/components/ui/pagination";
import { Rating } from "@/features/books/book-bits";
import { DeleteBookButton, StatusSelect } from "@/features/books/book-controls";
import { BookCover } from "@/features/books/book-cover";
import { loadBook } from "@/features/books/load";
import { listBookOptions } from "@/features/books/options";
import { getRelatedContent } from "@/features/books/service";
import { FileCard } from "@/features/reader/file-card";
import { getBookFile } from "@/features/reader/service";
import { getLastPages, listSessions } from "@/features/sessions/service";
import { AddSessionButton } from "@/features/sessions/session-dialog";
import { SessionList } from "@/features/sessions/session-list";
import { formatDate } from "@/lib/dates";
import { bookProgress } from "@/lib/intervals";
import { NOTE_TYPE_LABELS } from "@/lib/labels";
import { parsePage, type SearchParams } from "@/lib/paging";
import { getToday } from "@/lib/session";
import { excerpt } from "@/lib/text";

type Props = { params: Promise<{ id: string }>; searchParams: SearchParams };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await loadBook((await params).id)).book.title };
}

export default async function BookPage({ params, searchParams }: Props) {
  const { user, book } = await loadBook((await params).id);
  const [sessions, lastPages, related, bookOptions, today, file] = await Promise.all([
    listSessions(user.id, { bookId: book.id, page: parsePage((await searchParams).page) }),
    getLastPages(user.id, [book.id]),
    getRelatedContent(user.id, book.id),
    listBookOptions(user.id),
    getToday(user.id),
    getBookFile(user.id, book.id),
  ]);
  const { counts } = related;
  const facts: [string, ReactNode][] = [
    ["Thể loại", book.genre],
    ["Nhà xuất bản", book.publisher],
    ["Năm xuất bản", book.publishedYear],
    ["Ngôn ngữ", book.language],
    ["ISBN", book.isbn],
    ["Bắt đầu đọc", formatDate(book.startedOn)],
    ["Hoàn thành", formatDate(book.finishedOn)],
  ];

  return (
    <>
      <PageHeader
        title={book.title} description={book.author}
        actions={(
          <>
            <ButtonLink variant="secondary" href={`/library/${book.id}/edit`}><Pencil aria-hidden className="size-4" />Sửa</ButtonLink>
            <DeleteBookButton id={book.id} title={book.title} counts={counts} />
          </>
        )}
      />
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="mx-auto max-w-44 lg:max-w-none"><BookCover book={book} /></div>
          <StatusSelect id={book.id} status={book.status} />
          <Rating value={book.rating} />
          <dl className="space-y-2 text-sm">
            {facts.filter(([, value]) => value).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="shrink-0 text-muted">{label}</dt><dd className="text-right [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
          {book.topics.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {book.topics.map((topic) => <Link key={topic.id} href={`/library?topic=${topic.id}`}><Badge tone="accent">{topic.name}</Badge></Link>)}
            </div>
          )}
        </div>
        <div className="min-w-0 space-y-6">
          <FileCard bookId={book.id} file={file} />
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Tiến độ</h2>
              <AddSessionButton today={today} book={{ id: book.id, totalPages: book.totalPages, lastPage: lastPages.get(book.id) }} />
            </div>
            <ProgressBar value={bookProgress(book)} label="Tiến độ đọc" />
            <p className="text-sm text-muted">
              Đã ghi nhận {book.pagesRead}{book.totalPages ? `/${book.totalPages}` : ""} trang. Trang đọc lại chỉ tính một lần.
              {!book.totalPages && <> <Link className="text-accent underline" href={`/library/${book.id}/edit`}>Thêm tổng số trang</Link></>}
            </p>
          </Card>
          {book.description && (
            <Card><h2 className="mb-2 text-xl font-semibold">Mô tả</h2><p className="whitespace-pre-line [overflow-wrap:anywhere]">{book.description}</p></Card>
          )}
          <Card>
            <h2 className="mb-1 text-xl font-semibold">Lịch sử đọc ({counts.sessions})</h2>
            {sessions.total === 0
              ? <p className="text-muted">Chưa có phiên đọc nào. Ghi lại lần đọc đầu tiên để bắt đầu theo dõi tiến độ.</p>
              : <SessionList sessions={sessions.items} books={bookOptions} today={today} />}
            <Pagination page={sessions.page} pageCount={sessions.pageCount} />
          </Card>
          <Related title="Nhật ký" total={counts.journals} newHref={`/journal/new?bookId=${book.id}`} newLabel="Viết nhật ký"
            items={related.journals.map((j) => ({ href: `/journal/${j.id}`, text: j.title, meta: formatDate(j.entryDate) }))} />
          <Related title="Ghi chú" total={counts.notes} newHref={`/vault/new?bookId=${book.id}`} newLabel="Tạo ghi chú"
            items={related.notes.map((n) => ({ href: `/vault/${n.id}`, text: n.title, meta: NOTE_TYPE_LABELS[n.type] }))} />
          <Related title="Trích dẫn" total={counts.highlights} newHref={`/highlights/new?bookId=${book.id}`} newLabel="Lưu trích dẫn"
            items={related.highlights.map((h) => ({ href: `/highlights/${h.id}`, text: `“${excerpt(h.quote, 140)}”`, meta: h.page ? `Trang ${h.page}` : "" }))} />
        </div>
      </div>
    </>
  );
}

function Related({ title, total, items, newHref, newLabel }: {
  title: string; total: number; items: { href: string; text: string; meta: string }[]; newHref: string; newLabel: string;
}) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{title} ({total})</h2>
        <ButtonLink size="sm" variant="secondary" href={newHref}>{newLabel}</ButtonLink>
      </div>
      {total === 0 && <p className="mt-2 text-muted">Chưa có nội dung nào gắn với sách này.</p>}
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.href} className="py-2">
            <Link href={item.href} className="[overflow-wrap:anywhere] hover:underline">{item.text}</Link>
            {item.meta && <p className="text-sm text-muted">{item.meta}</p>}
          </li>
        ))}
      </ul>
      {total > items.length && <p className="mt-2 text-sm text-muted">Đang hiện {items.length} mục gần nhất trong tổng số {total}.</p>}
    </Card>
  );
}
