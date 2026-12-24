import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { listBookOptions } from "@/features/books/options";
import { JournalForm } from "@/features/journal/components";
import { first, type SearchParams } from "@/lib/paging";
import { getToday, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Viết nhật ký" };

export default async function NewJournalPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const [params, books, today] = await Promise.all([searchParams, listBookOptions(user.id), getToday(user.id)]);
  const bookId = books.find((book) => book.id === first(params.bookId))?.id ?? "";
  return (
    <>
      <PageHeader title="Viết nhật ký" />
      <JournalForm
        userId={user.id} books={books}
        initial={{ title: "", entryDate: today, bookId, content: "", feelings: "", lessons: "" }}
      />
    </>
  );
}
