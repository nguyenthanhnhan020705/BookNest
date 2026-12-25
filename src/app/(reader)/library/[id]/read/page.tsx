import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loadBook } from "@/features/books/load";
import { listBookHighlights } from "@/features/highlights/service";
import { Reader } from "@/features/reader/reader";
import { getBookFile } from "@/features/reader/service";
import { listGoalsWithProgress } from "@/features/goals/service";
import { getSettings, getToday } from "@/lib/session";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Đọc ${(await loadBook((await params).id)).book.title}` };
}

export default async function ReadPage({ params }: Props) {
  const { user, book } = await loadBook((await params).id);
  const file = await getBookFile(user.id, book.id);
  if (!file) redirect(`/library/${book.id}`);
  const [{ timezone }, today, quotes] = await Promise.all([
    getSettings(user.id), getToday(user.id), listBookHighlights(user.id, book.id),
  ]);
  const goal = (await listGoalsWithProgress(user.id, today)).find((g) => (
    g.type === "minutes_per_day" && g.status === "active" && g.startsOn <= today && (!g.endsOn || g.endsOn >= today)
  ));
  return (
    <Reader
      key={file.id} userId={user.id} book={{ id: book.id, title: book.title, totalPages: book.totalPages, status: book.status }} file={file} timezone={timezone}
      minutesGoal={goal ? { target: goal.target, saved: goal.current, date: today } : null} quotes={quotes}
    />
  );
}
