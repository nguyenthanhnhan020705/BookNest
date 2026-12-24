import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/display";
import { listBookOptions } from "@/features/books/options";
import { JournalForm } from "@/features/journal/components";
import { loadJournal } from "@/features/journal/load";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sửa nhật ký" };

export default async function EditJournalPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const [journal, books] = await Promise.all([loadJournal(user.id, (await params).id), listBookOptions(user.id)]);
  return (
    <>
      <PageHeader title="Sửa nhật ký" />
      <JournalForm
        userId={user.id} id={journal.id} version={journal.updatedAt.toISOString()} books={books}
        initial={{
          title: journal.title, entryDate: journal.entryDate, bookId: journal.bookId ?? "",
          content: journal.content, feelings: journal.feelings ?? "", lessons: journal.lessons ?? "",
        }}
      />
    </>
  );
}
