import { BookOpen, BookPlus, NotebookPen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/display";
import { GenreChart, TimeChart } from "@/features/dashboard/charts";
import { getDashboard } from "@/features/dashboard/service";
import { formatDate, formatDateTime } from "@/lib/dates";
import { bookProgress } from "@/lib/intervals";
import { GOAL_TYPE_LABELS, GOAL_UNITS, NOTE_TYPE_LABELS } from "@/lib/labels";
import { getSettings, getToday, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Tổng quan" };

const number = new Intl.NumberFormat("vi-VN");

function Stats({ title, items }: { title: string; items: { label: string; value: number; note?: string }[] }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
        {items.map((item) => (
          <div key={item.label} className="flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4">
            <dt className="text-sm text-muted">{item.label}</dt>
            <dd className="mt-1 text-2xl font-semibold">{number.format(item.value)}</dd>
            {item.note && <dd className="mt-1 text-xs text-muted">{item.note}</dd>}
          </div>
        ))}
      </dl>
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
        <Stats
          title="Đọc sách"
          items={[
            { label: "Sách trong thư viện", value: data.reading.books, note: "Mọi trạng thái" },
            { label: "Đang đọc", value: data.reading.reading },
            { label: "Đã hoàn thành", value: data.reading.completed },
            { label: "Muốn đọc", value: data.reading.wantToRead },
            { label: "Trang đã đọc", value: data.reading.pages, note: "Theo phiên đọc, trang đọc lại chỉ tính một lần" },
            { label: "Ngày có đọc", value: data.reading.days, note: "Số ngày có ít nhất một phiên đọc" },
          ]}
        />
        <Stats
          title="Tri thức"
          items={[
            { label: "Ghi chú", value: data.knowledge.notes },
            { label: "Trích dẫn", value: data.knowledge.highlights },
            { label: "Chủ đề", value: data.knowledge.topics },
            { label: "Ghi chú nổi bật", value: data.knowledge.marked, note: "Được yêu thích hoặc ghim" },
          ]}
        />

        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Sách đang đọc" href="/reading" linkLabel="Xem tất cả">
            {data.currentBooks.length === 0 ? (
              <p className="text-muted">Chưa có cuốn nào đang đọc. Chọn một cuốn trong <Link href="/library" className="text-accent underline">thư viện</Link> để bắt đầu.</p>
            ) : (
              <ul className="space-y-4">
                {data.currentBooks.map((book) => (
                  <li key={book.id} className="space-y-1.5">
                    <Link href={`/library/${book.id}`} className="font-medium hover:underline [overflow-wrap:anywhere]">{book.title}</Link>
                    <p className="text-sm text-muted">
                      {book.author && `${book.author} · `}
                      {number.format(book.pagesRead)}{book.totalPages ? `/${number.format(book.totalPages)}` : ""} trang
                    </p>
                    <ProgressBar value={bookProgress(book)} label={`Tiến độ đọc ${book.title}`} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Mục tiêu đang thực hiện" href="/goals" linkLabel="Quản lý">
            {data.goals.length === 0 ? (
              <p className="text-muted">Bạn chưa đặt mục tiêu nào đang thực hiện.</p>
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
          <h2 className="mb-3 text-xl font-semibold">Thống kê</h2>
          <div className="grid gap-4 lg:grid-cols-2">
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
