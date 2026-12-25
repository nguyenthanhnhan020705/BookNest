import { LayoutGrid, Library, List, Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader, ProgressBar } from "@/components/ui/display";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { Rating, StatusBadge } from "@/features/books/book-bits";
import { BookCover } from "@/features/books/book-cover";
import { BOOK_SORTS, statusSchema, type BookSort } from "@/features/books/schema";
import { listBooks, listGenres, type Book } from "@/features/books/service";
import { MissingCovers } from "@/features/reader/missing-covers";
import { PdfLink } from "@/features/reader/pdf-link";
import { listBookFiles, type BookFile } from "@/features/reader/service";
import { listTopics } from "@/features/taxonomy/service";
import { bookProgress } from "@/lib/intervals";
import { BOOK_STATUS_LABELS, toOptions } from "@/lib/labels";
import { first, parsePage, type SearchParams } from "@/lib/paging";
import { getSettings, requireUser } from "@/lib/session";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Thư viện sách" };

export default async function LibraryPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const q = first(params.q);
  const genre = first(params.genre);
  const status = statusSchema.safeParse(first(params.status)).data;
  const topic = first(params.topic);
  const topicId = isUuid(topic) ? topic : undefined;
  const sortParam = first(params.sort) ?? "";
  const sort: BookSort = Object.hasOwn(BOOK_SORTS, sortParam) ? (sortParam as BookSort) : "created";

  const [settings, books, genres, topics] = await Promise.all([
    getSettings(user.id),
    listBooks(user.id, { q, genre, status, topicId, sort, page: parsePage(params.page) }),
    listGenres(user.id),
    listTopics(user.id),
  ]);
  const files = await listBookFiles(user.id, books.items.map((book) => book.id));
  const withoutCover = books.items.flatMap((book) => (book.coverUpdatedAt ? [] : files.get(book.id) ?? []));
  const requestedView = first(params.view);
  const view = requestedView === "grid" || requestedView === "list" ? requestedView : settings.libraryView;
  const filtered = Boolean(q || genre || status || topicId);

  const viewHref = (next: string) => {
    const query = new URLSearchParams();
    for (const key of ["q", "genre", "status", "topic", "sort", "page"]) {
      const value = first(params[key]);
      if (value) query.set(key, value);
    }
    query.set("view", next);
    return `/library?${query}`;
  };

  return (
    <>
      <PageHeader
        title="Thư viện sách" description={books.total > 0 ? `${books.total} cuốn sách` : undefined}
        actions={<ButtonLink href="/library/new"><Plus aria-hidden className="size-4" />Thêm sách</ButtonLink>}
      />
      {(books.total > 0 || filtered) && (
        <>
          <FilterBar
            searchPlaceholder="Tìm theo tên sách hoặc tác giả"
            selects={[
              { name: "status", label: "Trạng thái", all: "Tất cả", options: toOptions(BOOK_STATUS_LABELS) },
              { name: "genre", label: "Thể loại", all: "Tất cả", options: genres.map((g) => ({ value: g, label: g })) },
              ...(topics.length > 0
                ? [{ name: "topic", label: "Chủ đề", all: "Tất cả", options: topics.map((t) => ({ value: t.id, label: t.name })) }]
                : []),
              { name: "sort", label: "Sắp xếp theo", defaultValue: "created", options: toOptions(BOOK_SORTS) },
            ]}
          />
          <nav aria-label="Kiểu hiển thị" className="mb-4 flex justify-end gap-1">
            <ButtonLink size="sm" variant={view === "grid" ? "secondary" : "ghost"} aria-current={view === "grid" || undefined} href={viewHref("grid")} scroll={false}>
              <LayoutGrid aria-hidden className="size-4" />Lưới
            </ButtonLink>
            <ButtonLink size="sm" variant={view === "list" ? "secondary" : "ghost"} aria-current={view === "list" || undefined} href={viewHref("list")} scroll={false}>
              <List aria-hidden className="size-4" />Danh sách
            </ButtonLink>
          </nav>
        </>
      )}
      {books.items.length > 0 && (view === "grid" ? <BookGrid books={books.items} files={files} /> : <BookList books={books.items} files={files} />)}
      {books.total === 0 && (filtered ? (
        <EmptyState
          icon={SearchX} title="Không có sách phù hợp" description="Hãy thử từ khóa khác hoặc bỏ bớt bộ lọc."
          action={<ButtonLink variant="secondary" href="/library">Xóa bộ lọc</ButtonLink>}
        />
      ) : (
        <EmptyState
          icon={Library} title="Thư viện của bạn đang trống"
          description="Thêm cuốn sách đầu tiên, rồi tải file PDF lên để đọc ngay tại đây, theo dõi tiến độ và lưu trích dẫn."
          action={<ButtonLink href="/library/new">Thêm cuốn sách đầu tiên</ButtonLink>}
        />
      ))}
      {withoutCover.length > 0 && <MissingCovers files={withoutCover} />}
      <Pagination page={books.page} pageCount={books.pageCount} />
    </>
  );
}

type ListProps = { books: Book[]; files: Map<string, BookFile> };

function BookGrid({ books, files }: ListProps) {
  return (
    <ul className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 sm:gap-x-7 md:grid-cols-4 xl:grid-cols-5">
      {books.map((book) => {
        const byline = book.author ?? book.genre;
        return (
          <li key={book.id} className="flex min-w-0 flex-col gap-3">
            <Link href={`/library/${book.id}`} className="group flex flex-col gap-3 rounded-md">
              <span className="relative block transition-transform duration-200 group-hover:-translate-y-1.5">
                <BookCover book={book} />
                <span className="absolute right-2 top-2 flex rounded-full shadow-md"><StatusBadge status={book.status} /></span>
              </span>
              <span className="block">
                <span className="line-clamp-2 font-serif text-base font-semibold leading-snug [overflow-wrap:anywhere] group-hover:text-accent">{book.title}</span>
                {byline && <span className="mt-0.5 block truncate text-sm text-muted">{byline}</span>}
              </span>
            </Link>
            <div className="mt-auto space-y-2">
              {book.status === "reading" && book.totalPages && <ProgressBar value={bookProgress(book)} label={`Tiến độ ${book.title}`} />}
              <PdfLink book={book} hasFile={files.has(book.id)} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function BookList({ books, files }: ListProps) {
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
      {books.map((book) => (
        <li key={book.id} className="flex items-center gap-4 p-4">
          <div className="w-12 shrink-0">
            {book.coverUpdatedAt ? <BookCover book={book} /> : <div aria-hidden className="grid aspect-[2/3] place-items-center rounded-md bg-accent-soft"><Library className="size-5 text-accent" /></div>}
          </div>
          <div className="min-w-0 flex-1">
            <Link href={`/library/${book.id}`} className="font-serif font-semibold [overflow-wrap:anywhere] hover:underline">{book.title}</Link>
            <p className="text-sm text-muted [overflow-wrap:anywhere]">{[book.author, book.genre].filter(Boolean).join(" · ")}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2"><StatusBadge status={book.status} /><Rating value={book.rating} /></div>
          </div>
          <div className="hidden w-52 shrink-0 md:block"><ProgressBar value={bookProgress(book)} label={`Tiến độ ${book.title}`} /></div>
          <PdfLink book={book} hasFile={files.has(book.id)} />
        </li>
      ))}
    </ul>
  );
}
