import { BookOpen, History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/display";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { BookCover } from "@/features/books/book-cover";
import { listBookOptions } from "@/features/books/options";
import { listReadingBooks } from "@/features/books/service";
import { PdfLink } from "@/features/reader/pdf-link";
import { listBookFiles } from "@/features/reader/service";
import { getLastPages, listSessions } from "@/features/sessions/service";
import { AddSessionButton } from "@/features/sessions/session-dialog";
import { SessionList } from "@/features/sessions/session-list";
import { isValidDate } from "@/lib/dates";
import { bookProgress } from "@/lib/intervals";
import { first, parsePage, type SearchParams } from "@/lib/paging";
import { getToday, requireUser } from "@/lib/session";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Đang đọc" };

const validDate = (value: string | undefined) => (value && isValidDate(value) ? value : undefined);

export default async function ReadingPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const from = validDate(first(params.from));
  const to = validDate(first(params.to));
  const book = first(params.book);
  const bookId = isUuid(book) ? book : undefined;
  const [reading, sessions, bookOptions, today] = await Promise.all([
    listReadingBooks(user.id),
    listSessions(user.id, { from, to, bookId, page: parsePage(params.page) }),
    listBookOptions(user.id),
    getToday(user.id),
  ]);
  const readingIds = reading.map((b) => b.id);
  const [lastPages, files] = await Promise.all([getLastPages(user.id, readingIds), listBookFiles(user.id, readingIds)]);
  const filtered = Boolean(from || to || bookId);

  return (
    <>
      <PageHeader title="Đang đọc" description="Mở PDF để đọc, lưu khi kết thúc là tiến độ được cập nhật. Sách không có PDF thì tự ghi phiên đọc." />
      {reading.length === 0 ? (
        <EmptyState
          icon={BookOpen} title="Bạn chưa đọc cuốn nào"
          description="Chọn một cuốn trong thư viện rồi chuyển sang Đang đọc, hoặc thêm sách mới."
          action={<><ButtonLink href="/library">Mở thư viện</ButtonLink><ButtonLink variant="secondary" href="/library/new">Thêm sách</ButtonLink></>}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {reading.map((item) => (
            <li key={item.id} className="min-w-0">
              <Card className="flex h-full gap-4">
                <Link href={`/library/${item.id}`} tabIndex={-1} aria-hidden className="book-open w-20 shrink-0 self-start sm:w-24"><BookCover book={item} /></Link>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div>
                    <Link href={`/library/${item.id}`} className="font-serif text-lg font-semibold [overflow-wrap:anywhere] hover:underline">{item.title}</Link>
                    {item.author && <p className="text-sm text-muted [overflow-wrap:anywhere]">{item.author}</p>}
                  </div>
                  <ProgressBar value={bookProgress(item)} label={`Tiến độ ${item.title}`} />
                  <p className="text-sm text-muted">{item.pagesRead}{item.totalPages ? `/${item.totalPages}` : ""} trang</p>
                  <div className="mt-auto flex flex-wrap items-center gap-2">
                    <PdfLink book={item} hasFile={files.has(item.id)} />
                    {!files.has(item.id) && (
                      <AddSessionButton variant="secondary" today={today} book={{ id: item.id, totalPages: item.totalPages, lastPage: lastPages.get(item.id) }} />
                    )}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {(sessions.total > 0 || filtered) && (
        <section className="mt-10">
          <h2 className="mb-4 text-2xl font-semibold">Lịch sử đọc</h2>
          <FilterBar
            selects={[{ name: "book", label: "Sách", all: "Tất cả", options: bookOptions.map((b) => ({ value: b.id, label: b.title })) }]}
            dates={[{ name: "from", label: "Từ ngày" }, { name: "to", label: "Đến ngày" }]}
          />
          {sessions.total === 0
            ? <EmptyState icon={History} title="Không có phiên đọc phù hợp" description="Hãy thử khoảng ngày hoặc cuốn sách khác." />
            : <Card><SessionList sessions={sessions.items} books={bookOptions} today={today} showBook /></Card>}
          <Pagination page={sessions.page} pageCount={sessions.pageCount} />
        </section>
      )}
    </>
  );
}
