import { BookOpen, BookPlus, NotebookPen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/display";
import { BookCover } from "@/features/books/book-cover";
import { GenreChart, TimeChart } from "@/features/dashboard/charts";
import { getDashboard } from "@/features/dashboard/service";
import { PdfLink } from "@/features/reader/pdf-link";
import { listBookFiles, type BookFile } from "@/features/reader/service";
import { formatDate, formatDateTime } from "@/lib/dates";
import { bookProgress } from "@/lib/intervals";
import { GOAL_TYPE_LABELS, GOAL_UNITS, NOTE_TYPE_LABELS } from "@/lib/labels";
import { getSettings, getToday, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Tổng quan" };

/** Books listed below the one to continue. */
const OTHER_BOOKS = 3;

const number = new Intl.NumberFormat("vi-VN");

/** One quiet strip: the numbers are for looking back, so they stay below what to do next. */
function Stats({ items }: { items: { label: string; value: number; href?: string; note?: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="relative flex min-w-0 flex-col bg-surface p-4 transition-colors has-[a:hover]:bg-sunken">
          <dt className="text-sm text-muted">
            {item.href ? <Link href={item.href} className="after:absolute after:inset-0">{item.label}</Link> : item.label}
          </dt>
          <dd className="order-first font-serif text-2xl font-semibold tabular-nums">{number.format(item.value)}</dd>
          {item.note && <dd className="mt-1 text-xs text-muted">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

type CurrentBook = Awaited<ReturnType<typeof getDashboard>>["currentBooks"][number];

const pagesText = (book: CurrentBook) =>
  `${number.format(book.pagesRead)}${book.totalPages ? `/${number.format(book.totalPages)}` : ""} trang`;

/** The book to go on with, one press away from the page where reading stopped. */
function ContinueReading({ book, file }: { book: CurrentBook; file?: BookFile }) {
  return (
    <section aria-labelledby="continue" className="flex min-w-0 gap-5 rounded-2xl border border-line bg-linear-to-br from-accent-soft to-surface p-5 sm:gap-7 sm:p-7">
      <Link href={`/library/${book.id}`} tabIndex={-1} aria-hidden className="book-open w-24 shrink-0 self-start sm:w-36"><BookCover book={book} /></Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <h2 id="continue" className="font-sans text-sm font-medium text-accent">Đọc tiếp</h2>
        <Link href={`/library/${book.id}`} className="mt-1 line-clamp-3 font-serif text-xl font-semibold leading-snug [overflow-wrap:anywhere] hover:underline sm:text-2xl">{book.title}</Link>
        {book.author && <p className="mt-1 truncate text-muted">{book.author}</p>}
        <div className="mt-auto space-y-3 pt-4">
          <div className="space-y-1">
            <ProgressBar value={bookProgress(book)} label={`Tiến độ đọc ${book.title}`} />
            <p className="text-sm text-muted">{pagesText(book)}</p>
          </div>
          {file
            ? <ButtonLink href={`/library/${book.id}/read`}><BookOpen aria-hidden className="size-4" />{file.lastPage > 1 ? `Đọc từ trang ${file.lastPage}` : book.pagesRead > 0 ? "Đọc tiếp" : "Bắt đầu đọc"}</ButtonLink>
            : <PdfLink book={book} hasFile={false} />}
        </div>
      </div>
    </section>
  );
}

function Panel({ title, href, linkLabel, children }: { title: string; href: string; linkLabel: string; children: ReactNode }) {
  return (
    <Card>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Link href={href} className="shrink-0 text-sm text-accent underline">{linkLabel}</Link>
      </div>
      {children}
    </Card>
  );
}

export default async function DashboardPage() {
  const user = await requireUser();
  const [today, { timezone }] = await Promise.all([getToday(user.id), getSettings(user.id)]);
  const data = await getDashboard(user.id, today);

  const files = await listBookFiles(user.id, data.currentBooks.map((book) => book.id));
  // A book that can be opened right away comes before one that still needs its PDF.
  const current = data.currentBooks.find((book) => files.has(book.id)) ?? data.currentBooks[0];
  const others = data.currentBooks.filter((book) => book !== current).slice(0, OTHER_BOOKS);

  if (data.isEmpty) {
    return (
      <>
        <PageHeader title={`Chào ${user.name}`} description="Tủ sách của bạn đang chờ cuốn đầu tiên." />
        <EmptyState
          icon={BookOpen} title="Bắt đầu hành trình đọc"
          description="Thêm một cuốn sách để theo dõi tiến độ, hoặc viết lại điều bạn vừa học được. Thống kê sẽ xuất hiện ở đây từ chính dữ liệu của bạn."
          action={
            <>
              <ButtonLink href="/library/new"><BookPlus aria-hidden className="size-4" />Thêm cuốn sách đầu tiên</ButtonLink>
              <ButtonLink href="/vault/new" variant="secondary"><NotebookPen aria-hidden className="size-4" />Tạo ghi chú đầu tiên</ButtonLink>
            </>
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={`Chào ${user.name}`} description={`Hôm nay là ${formatDate(today)}.`}
        actions={
          <>
            <ButtonLink href="/library/new"><BookPlus aria-hidden className="size-4" />Thêm sách</ButtonLink>
            <ButtonLink href="/vault/new" variant="secondary"><NotebookPen aria-hidden className="size-4" />Tạo ghi chú</ButtonLink>
          </>
        }
      />
      <div className="space-y-8">
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4">
            {current ? <ContinueReading book={current} file={files.get(current.id)} /> : (
              <EmptyState
                icon={BookOpen} title="Chưa có cuốn nào đang đọc" description="Chọn một cuốn trong thư viện, mở ra và đọc."
                action={<ButtonLink href="/library">Chọn sách để đọc</ButtonLink>}
              />
            )}
            {others.length > 0 && (
              <Panel title="Cũng đang đọc" href="/reading" linkLabel="Xem tất cả">
                <ul className="divide-y divide-line">
                  {others.map((book) => (
                    <li key={book.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                      <div className="w-10 shrink-0"><BookCover book={book} compact /></div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <Link href={`/library/${book.id}`} className="line-clamp-2 font-medium hover:underline [overflow-wrap:anywhere]">{book.title}</Link>
                        <p className="text-sm text-muted">{pagesText(book)}</p>
                      </div>
                      <PdfLink book={book} hasFile={files.has(book.id)} />
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>

          <Panel title="Mục tiêu đang thực hiện" href="/goals" linkLabel="Quản lý">
            {data.goals.length === 0 ? (
              <p className="text-muted">Chưa có mục tiêu nào. <Link href="/goals" className="text-accent underline">Đặt một mục tiêu vừa sức</Link></p>
            ) : (
              <ul className="space-y-4">
                {data.goals.map((goal) => (
                  <li key={goal.id} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{GOAL_TYPE_LABELS[goal.type]}</span>
                      {goal.achieved && <Badge tone="accent">Đã đạt</Badge>}
                    </div>
                    <p className="text-sm text-muted">
                      {number.format(goal.current)}/{number.format(goal.target)} {GOAL_UNITS[goal.type]} · {goal.periodStart === goal.periodEnd
                        ? formatDate(goal.periodStart)
                        : `${formatDate(goal.periodStart)} – ${formatDate(goal.periodEnd)}`}
                    </p>
                    <ProgressBar value={goal.percent} label={GOAL_TYPE_LABELS[goal.type]} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <section>
          <h2 className="mb-3 text-xl font-semibold">Hành trình của bạn</h2>
          <Stats
            items={[
              { label: "Sách trong thư viện", value: data.reading.books, href: "/library" },
              { label: "Muốn đọc", value: data.reading.wantToRead, href: "/library?status=want_to_read" },
              { label: "Đang đọc", value: data.reading.reading, href: "/reading" },
              { label: "Đã hoàn thành", value: data.reading.completed, href: "/library?status=completed" },
              { label: "Trang đã đọc", value: data.reading.pages, href: "/reading", note: "Đọc lại chỉ tính một lần" },
              { label: "Ngày có đọc", value: data.reading.days, href: "/reading", note: "Có ít nhất một phiên đọc" },
              { label: "Ghi chú", value: data.knowledge.notes, href: "/vault", note: `${number.format(data.knowledge.marked)} mục yêu thích hoặc ghim` },
              { label: "Trích dẫn", value: data.knowledge.highlights },
            ]}
          />
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <TimeChart
              title="Trang đọc theo ngày" note="30 ngày gần nhất, chỉ tính trang đọc lần đầu" unit="trang"
              points={data.pagesByDay} empty="Chưa có trang mới nào trong 30 ngày qua."
            />
            <TimeChart
              title="Trang đọc theo tháng" note="12 tháng gần nhất, chỉ tính trang đọc lần đầu" unit="trang"
              points={data.pagesByMonth} empty="Chưa có trang mới nào trong 12 tháng qua."
            />
            <TimeChart
              title="Sách hoàn thành theo tháng" unit="cuốn"
              note={`12 tháng gần nhất, theo ngày hoàn thành${data.completedWithoutDate ? `. ${data.completedWithoutDate} cuốn chưa ghi ngày nên không có trong biểu đồ` : ""}`}
              points={data.finishedByMonth} empty="Chưa có cuốn nào hoàn thành trong 12 tháng qua."
            />
            {data.genres.length > 0 && <GenreChart points={data.genres} />}
          </div>
        </section>

        <Panel title="Ghi chú gần đây" href="/vault" linkLabel="Mở kho tri thức">
          {data.recentNotes.length === 0 ? (
            <p className="text-muted">Chưa có ghi chú. <Link href="/vault/new" className="text-accent underline">Viết ghi chú đầu tiên</Link></p>
          ) : (
            <ul className="divide-y divide-line">
              {data.recentNotes.map((note) => (
                <li key={note.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <Link href={`/vault/${note.id}`} className="min-w-0 font-medium hover:underline [overflow-wrap:anywhere]">{note.title}</Link>
                  <span className="flex items-center gap-2 text-sm text-muted">
                    <Badge>{NOTE_TYPE_LABELS[note.type]}</Badge>{formatDateTime(note.updatedAt, timezone)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
