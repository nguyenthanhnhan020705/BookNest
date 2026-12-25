import { Library, Plus, SearchX } from "lucide-react";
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
import { ViewSwitch } from "@/features/books/view-switch";
import { MissingCovers } from "@/features/reader/missing-covers";
import { PdfLink } from "@/features/reader/pdf-link";
import { listBookFiles, type BookFile } from "@/features/reader/service";
import { bookProgress } from "@/lib/intervals";
import { BOOK_STATUS_LABELS, toOptions } from "@/lib/labels";
import { first, parsePage, type SearchParams } from "@/lib/paging";
import { getSettings, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Thư viện sách" };

export default async function LibraryPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const params = await searchParams;
  const q = first(params.q);
  const genre = first(params.genre);
  const status = statusSchema.safeParse(first(params.status)).data;
  const sortParam = first(params.sort) ?? "";
  const sort: BookSort = Object.hasOwn(BOOK_SORTS, sortParam) ? (sortParam as BookSort) : "created";

  const [settings, books, genres] = await Promise.all([
    getSettings(user.id),
    listBooks(user.id, { q, genre, status, sort, page: parsePage(params.page) }),
    listGenres(user.id),
  ]);
  const files = await listBookFiles(user.id, books.items.map((book) => book.id));
  const withoutCover = books.items.flatMap((book) => (book.coverUpdatedAt ? [] : files.get(book.id) ?? []));
  const requestedView = first(params.view);
  const view = requestedView === "grid" || requestedView === "list" ? requestedView : settings.libraryView;
  const filtered = Boolean(q || genre || status);

  const viewHref = (next: string) => {
    const query = new URLSearchParams();
    for (const key of ["q", "genre", "status", "sort", "page"]) {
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
              { name: "sort", label: "Sắp xếp theo", defaultValue: "created", options: toOptions(BOOK_SORTS) },
            ]}
          />
          <ViewSwitch current={view} hrefs={{ grid: viewHref("grid"), list: viewHref("list") }} />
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
            <Link href={`/library/${book.id}`} className="book-open group flex flex-col gap-3 rounded-md">
              <BookCover book={book} />
              <span className="block">
                <span className="line-clamp-2 font-serif text-base font-semibold leading-snug transition-colors [overflow-wrap:anywhere] group-hover:text-accent">{book.title}</span>
                {byline && <span className="mt-0.5 block truncate text-sm text-muted">{byline}</span>}
              </span>
            </Link>
            <div className="mt-auto space-y-2">
              <StatusBadge status={book.status} />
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
        <li key={book.id} className="flex items-center gap-4 p-4 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-sunken/50">
          <div className="w-12 shrink-0">
            <BookCover book={book} compact />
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
